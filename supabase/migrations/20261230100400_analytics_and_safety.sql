-- Orbit: first-party analytics, rate limits, reports and deletion requests.

-- One append-only table covers profile views, widget taps, journey views and
-- episode interactions. It holds no IP address, user agent or lasting visitor id.
create table public.analytics_events (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in (
    'profile_view', 'widget_click', 'journey_view', 'journey_widget_click',
    'episode_open', 'episode_outbound'
  )),
  -- No foreign key: totals should survive removing the block they came from.
  widget_id uuid,
  target text check (char_length(target) <= 64),
  journey_id uuid references public.journeys (id) on delete cascade,
  media_id uuid references public.media_items (id) on delete set null,
  referrer_host text check (char_length(referrer_host) <= 120),
  dedupe_key text not null unique check (char_length(dedupe_key) = 64),
  occurred_at timestamptz not null default now(),
  check (kind not in ('widget_click', 'journey_widget_click') or widget_id is not null),
  check (
    kind not in ('journey_view', 'journey_widget_click', 'episode_open', 'episode_outbound')
    or journey_id is not null
  )
);
create index analytics_events_range on public.analytics_events (profile_id, occurred_at, kind);
create index analytics_events_journey on public.analytics_events (journey_id, occurred_at)
  where journey_id is not null;
create index analytics_events_media on public.analytics_events (media_id)
  where media_id is not null;

create table public.rate_limits (
  key text primary key check (char_length(key) <= 200),
  window_start timestamptz not null default now(),
  hits integer not null default 1
);

create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles (id) on delete cascade,
  page_path text not null check (char_length(page_path) <= 200),
  reason text not null check (reason in (
    'impersonation', 'harassment', 'sexual', 'violence', 'scam', 'copyright', 'other'
  )),
  details text not null default '' check (char_length(details) <= 2000),
  reporter_email text check (char_length(reporter_email) <= 254),
  status text not null default 'open' check (status in ('open', 'reviewed')),
  created_at timestamptz not null default now()
);
create index content_reports_open on public.content_reports (created_at) where status = 'open';
create index content_reports_profile on public.content_reports (profile_id);

-- Proof that a Meta deletion request was handled. Holds no Meta user id.
create table public.data_deletion_requests (
  confirmation_code text primary key check (char_length(confirmation_code) between 16 and 64),
  status text not null check (status in ('completed', 'nothing_found')),
  created_at timestamptz not null default now()
);

alter table public.analytics_events enable row level security;
alter table public.rate_limits enable row level security;
alter table public.content_reports enable row level security;
alter table public.data_deletion_requests enable row level security;
revoke all on public.analytics_events, public.rate_limits, public.content_reports,
  public.data_deletion_requests from anon, authenticated;
grant all on public.analytics_events, public.rate_limits, public.content_reports,
  public.data_deletion_requests to service_role;

-- Fixed-window limiter. True means "go ahead".
create function public.consume_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language sql
security definer
set search_path = ''
as $$
  insert into public.rate_limits as r (key) values (p_key)
  on conflict (key) do update
  set hits = case
        when r.window_start < now() - make_interval(secs => p_window_seconds) then 1
        else r.hits + 1
      end,
      window_start = case
        when r.window_start < now() - make_interval(secs => p_window_seconds) then now()
        else r.window_start
      end
  returning hits <= p_limit;
$$;

-- Records a visit only if what it names is really public right now, so the
-- endpoint can't be used to probe for private things or invent numbers.
create function public.record_public_event(
  p_username text,
  p_kind text,
  p_widget_id uuid,
  p_target text,
  p_journey_id uuid,
  p_media_id uuid,
  p_referrer_host text,
  p_dedupe_key text,
  p_viewer uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile uuid;
  v_document jsonb;
  v_rows integer;
begin
  select p.id, pub.document into v_profile, v_document
  from public.profiles p
  join public.published_profiles pub on pub.profile_id = p.id and pub.is_live
  where p.username = p_username;
  -- Creators looking at their own page are not visitors.
  if v_profile is null or v_profile = p_viewer then
    return false;
  end if;

  if p_widget_id is not null and not exists (
    select 1 from jsonb_array_elements(v_document -> 'widgets') w
    where w ->> 'id' = p_widget_id::text
  ) then
    return false;
  end if;
  if p_journey_id is not null and not exists (
    select 1 from public.journeys j
    where j.id = p_journey_id and j.profile_id = v_profile
      and j.visibility in ('public', 'link')
  ) then
    return false;
  end if;
  if p_media_id is not null and not exists (
    select 1 from public.journey_media jm
    where jm.media_id = p_media_id and jm.journey_id = p_journey_id
      and jm.status = 'included'
  ) then
    return false;
  end if;

  insert into public.analytics_events (
    profile_id, kind, widget_id, target, journey_id, media_id, referrer_host, dedupe_key
  )
  values (
    v_profile, p_kind, p_widget_id, p_target, p_journey_id, p_media_id,
    p_referrer_host, p_dedupe_key
  )
  on conflict (dedupe_key) do nothing;
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$$;

-- Everything the analytics screen needs for a range of whole UTC days.
create function public.get_analytics(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := private.require_user();
  v_start timestamptz := p_from::timestamp at time zone 'utc';
  v_end timestamptz := (p_to + 1)::timestamp at time zone 'utc';
begin
  if p_to < p_from or p_to - p_from > 366 then
    raise exception 'invalid_range' using errcode = '22023';
  end if;

  return (
    with events as materialized (
      select e.kind, e.widget_id, e.target, e.journey_id, e.media_id, e.referrer_host,
        (e.occurred_at at time zone 'utc')::date as day
      from public.analytics_events e
      where e.profile_id = v_user and e.occurred_at >= v_start and e.occurred_at < v_end
    )
    select jsonb_build_object(
      'totals', (
        select jsonb_build_object(
          'profileViews', count(*) filter (where kind = 'profile_view'),
          'linkClicks', count(*) filter (where kind = 'widget_click'),
          'journeyWidgetClicks', count(*) filter (where kind = 'journey_widget_click'),
          'journeyViews', count(*) filter (where kind = 'journey_view'),
          'episodeOpens', count(*) filter (where kind = 'episode_open'),
          'episodeOutbound', count(*) filter (where kind = 'episode_outbound')
        ) from events
      ),
      'daily', (
        select jsonb_agg(jsonb_build_object(
          'day', d.day,
          'profileViews', coalesce(c.pv, 0), 'taps', coalesce(c.taps, 0),
          'journeyViews', coalesce(c.jv, 0), 'episodeOpens', coalesce(c.opens, 0),
          'episodeOutbound', coalesce(c.outbound, 0)
        ) order by d.day)
        from (
          select generate_series(p_from::timestamp, p_to::timestamp, interval '1 day')::date as day
        ) d
        left join (
          select day,
            count(*) filter (where kind = 'profile_view') as pv,
            count(*) filter (where kind in ('widget_click', 'journey_widget_click')) as taps,
            count(*) filter (where kind = 'journey_view') as jv,
            count(*) filter (where kind = 'episode_open') as opens,
            count(*) filter (where kind = 'episode_outbound') as outbound
          from events group by day
        ) c using (day)
      ),
      'widgets', coalesce((
        select jsonb_agg(jsonb_build_object(
          'widgetId', widget_id, 'target', target, 'clicks', n
        ) order by n desc)
        from (
          select widget_id, target, count(*) as n from events
          where kind in ('widget_click', 'journey_widget_click')
          group by widget_id, target order by n desc limit 50
        ) w
      ), '[]'::jsonb),
      'journeys', coalesce((
        select jsonb_agg(jsonb_build_object(
          'journeyId', j.id, 'title', j.title, 'views', g.views,
          'opens', g.opens, 'outbound', g.outbound
        ) order by g.views desc)
        from (
          select journey_id,
            count(*) filter (where kind = 'journey_view') as views,
            count(*) filter (where kind = 'episode_open') as opens,
            count(*) filter (where kind = 'episode_outbound') as outbound
          from events where journey_id is not null group by journey_id
        ) g
        join public.journeys j on j.id = g.journey_id
      ), '[]'::jsonb),
      'episodes', coalesce((
        select jsonb_agg(jsonb_build_object(
          'mediaId', m.id, 'caption', left(m.caption, 120), 'coverUrl', m.thumbnail_url,
          'opens', g.opens, 'outbound', g.outbound
        ) order by g.opens desc, g.outbound desc)
        from (
          select media_id,
            count(*) filter (where kind = 'episode_open') as opens,
            count(*) filter (where kind = 'episode_outbound') as outbound
          from events where media_id is not null
          group by media_id order by 2 desc, 3 desc limit 10
        ) g
        join public.media_items m on m.id = g.media_id
      ), '[]'::jsonb),
      'referrers', coalesce((
        select jsonb_agg(jsonb_build_object('host', host, 'views', n) order by n desc)
        from (
          select referrer_host as host, count(*) as n from events
          where kind in ('profile_view', 'journey_view')
          group by referrer_host order by n desc limit 12
        ) r
      ), '[]'::jsonb)
    )
  );
end;
$$;

-- Housekeeping, run by the scheduled job.
create function public.run_maintenance()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.rate_limits where window_start < now() - interval '2 days';
  delete from public.analytics_events where occurred_at < now() - interval '400 days';
  delete from public.sync_jobs
  where status in ('succeeded', 'failed', 'cancelled')
    and finished_at < now() - interval '30 days';
  delete from public.instagram_pending_connections where expires_at < now();
  delete from public.data_deletion_requests where created_at < now() - interval '1 year';
$$;

-- Meta says an authorization was removed, or asks for deletion. The id in its
-- request may be any of the three we stored, so all three are checked.
create function public.find_accounts_for_meta_user(p_meta_id text)
returns table (account_id uuid, profile_id uuid, username text)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.profile_id, p.username
  from public.connected_accounts a
  join public.profiles p on p.id = a.profile_id
  where p_meta_id in (a.provider_subject_id, a.provider_business_id, a.provider_account_id);
$$;

-- The same for a login that never got as far as choosing an account.
create function public.forget_pending_for_meta_user(p_meta_id text)
returns integer
language sql
security definer
set search_path = ''
as $$
  with gone as (
    delete from public.instagram_pending_connections
    where p_meta_id in (provider_subject_id, provider_business_id)
      or accounts @> jsonb_build_array(jsonb_build_object('id', p_meta_id))
    returning 1
  )
  select count(*)::integer from gone;
$$;

revoke execute on function
  public.consume_rate_limit(text, integer, integer),
  public.record_public_event(text, text, uuid, text, uuid, uuid, text, text, uuid),
  public.get_analytics(date, date),
  public.run_maintenance(),
  public.find_accounts_for_meta_user(text),
  public.forget_pending_for_meta_user(text)
  from public, anon, authenticated;
grant execute on function public.get_analytics(date, date) to authenticated;
grant execute on function
  public.consume_rate_limit(text, integer, integer),
  public.record_public_event(text, text, uuid, text, uuid, uuid, text, text, uuid),
  public.run_maintenance(),
  public.find_accounts_for_meta_user(text),
  public.forget_pending_for_meta_user(text)
  to service_role;
