-- Orbit: from visitor to new creator.
--
-- Two things are kept, and no creator can read either table:
--   invite_events  how often Orbit's own invitation was seen and tapped
--   acquisitions   which page or journey a new creator came from
--
-- What happens after signing up already has a date somewhere else: a confirmed
-- email, a finished setup, a connected Instagram, a page's first day live.
-- growth_report() reads those dates, so nothing is counted twice and there is
-- no second copy that could disagree.

create table public.invite_events (
  id bigint generated always as identity primary key,
  -- The page the invitation was on.
  profile_id uuid not null references public.profiles (id) on delete cascade,
  journey_id uuid references public.journeys (id) on delete set null,
  kind text not null check (kind in ('invite_seen', 'invite_tapped')),
  via text not null check (via in ('page', 'journey', 'episode')),
  look text check (char_length(look) <= 40),
  dedupe_key text not null unique check (char_length(dedupe_key) = 64),
  occurred_at timestamptz not null default now()
);
create index invite_events_time on public.invite_events (occurred_at);
create index invite_events_profile on public.invite_events (profile_id);
create index invite_events_journey on public.invite_events (journey_id) where journey_id is not null;

create table public.acquisitions (
  -- The new creator. One row each, so nobody can be counted twice.
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  -- Whose page they came from. Empty once that creator is gone.
  referrer_id uuid references public.profiles (id) on delete set null,
  -- Not a foreign key on purpose. Two of them would change this row twice when
  -- the referrer leaves, and Postgres then checks profile_id again: if the new
  -- creator is leaving at that moment too, both deletions wait for each other.
  journey_id uuid,
  via text not null check (via in ('page', 'journey', 'episode')),
  look text check (char_length(look) <= 40),
  created_at timestamptz not null default now(),
  constraint acquisitions_not_self check (referrer_id is distinct from profile_id)
);
create index acquisitions_time on public.acquisitions (created_at);
create index acquisitions_referrer on public.acquisitions (referrer_id) where referrer_id is not null;

alter table public.invite_events enable row level security;
alter table public.acquisitions enable row level security;
revoke all on public.invite_events, public.acquisitions from anon, authenticated;
grant all on public.invite_events, public.acquisitions to service_role;

-- Counts the invitation only where a visitor could really have seen it: on a
-- live page, or on a journey of that page that is open.
create function public.record_invite_event(
  p_username text,
  p_kind text,
  p_via text,
  p_journey_id uuid,
  p_dedupe_key text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile uuid;
  v_look text;
  v_rows integer;
begin
  select p.id, left(pub.document -> 'appearance' ->> 'look', 40) into v_profile, v_look
  from public.profiles p
  join public.published_profiles pub on pub.profile_id = p.id and pub.is_live
  where p.username = p_username;
  if v_profile is null or (p_via = 'page') <> (p_journey_id is null) then
    return false;
  end if;
  if p_journey_id is not null and not exists (
    select 1 from public.journeys j
    where j.id = p_journey_id and j.profile_id = v_profile
      and j.visibility in ('public', 'link')
  ) then
    return false;
  end if;

  insert into public.invite_events (profile_id, journey_id, kind, via, look, dedupe_key)
  values (v_profile, p_journey_id, p_kind, p_via, v_look, p_dedupe_key)
  on conflict (dedupe_key) do nothing;
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$$;

-- "Name+tag@gmail.com" and "na.me@googlemail.com" arrive in one inbox.
create function private.mailbox(p_email text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when e.host in ('gmail.com', 'googlemail.com') then replace(e.name, '.', '') || '@gmail.com'
    else e.name || '@' || e.host
  end
  from (
    select split_part(split_part(lower(p_email), '@', 1), '+', 1) as name,
      split_part(lower(p_email), '@', 2) as host
  ) e;
$$;

-- Notes where a brand new account came from. The names arrive in a link anyone
-- can edit, so everything is looked up again here, and anything that doesn't
-- fit is left out quietly. It gives nobody access to anything.
create function public.record_acquisition(
  p_profile_id uuid,
  p_from text,
  p_via text,
  p_journey text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows integer;
begin
  insert into public.acquisitions (profile_id, referrer_id, journey_id, via, look)
  select fresh.id, page.id, j.id, p_via, left(pub.document -> 'appearance' ->> 'look', 40)
  from public.profiles fresh
  join auth.users fresh_user on fresh_user.id = fresh.id
  join public.profiles page on page.username = p_from
  join public.published_profiles pub on pub.profile_id = page.id and pub.is_live
  join auth.users page_user on page_user.id = page.id
  left join public.journeys j
    on j.profile_id = page.id and j.slug = p_journey and p_via <> 'page'
    and j.visibility in ('public', 'link')
  where fresh.id = p_profile_id
    -- Someone who already had an account found Orbit another way.
    and fresh.created_at > now() - interval '10 minutes'
    and fresh.onboarding_completed_at is null
    -- Inviting yourself doesn't count.
    and page.id <> fresh.id
    and private.mailbox(page_user.email) is distinct from private.mailbox(fresh_user.email)
  on conflict (profile_id) do nothing;
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$$;

-- Where the signed-in person came from, for their own setup and their own
-- export. Null for anyone who found Orbit by themselves.
create function public.my_source()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('via', a.via, 'page', open.username, 'at', a.created_at)
  from public.acquisitions a
  left join (
    select p.id, p.username
    from public.profiles p
    join public.published_profiles pub on pub.profile_id = p.id and pub.is_live
  ) open on open.id = a.referrer_id
  where a.profile_id = private.require_user();
$$;

-- For whoever runs Orbit, never for creators. Counts invitations and the
-- people who came through them between two UTC days, both included.
-- p_by: 'total', 'day', 'via', 'look', 'page' or 'journey'. See docs/growth.md.
create function public.growth_report(p_from date, p_to date, p_by text default 'total')
returns table (
  name text,
  seen bigint,
  tapped bigint,
  signed_up bigint,
  registered bigint,
  set_up bigint,
  connected bigint,
  went_live bigint,
  tapped_pct numeric,
  registered_pct numeric,
  set_up_pct numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_start timestamptz := p_from::timestamp at time zone 'utc';
  v_end timestamptz := (p_to + 1)::timestamp at time zone 'utc';
begin
  if p_by not in ('total', 'day', 'via', 'look', 'page', 'journey') then
    raise exception 'invalid_group' using errcode = '22023';
  end if;

  return query
  with facts as (
    select e.profile_id as page_id, e.journey_id, e.via, e.look, e.occurred_at as at,
      (e.kind = 'invite_seen')::integer as seen, (e.kind = 'invite_tapped')::integer as tapped,
      0 as signed_up, 0 as registered, 0 as set_up, 0 as connected, 0 as went_live
    from public.invite_events e
    where e.occurred_at >= v_start and e.occurred_at < v_end
    union all
    select a.referrer_id, a.journey_id, a.via, a.look, a.created_at, 0, 0, 1,
      (u.email_confirmed_at is not null)::integer,
      (p.onboarding_completed_at is not null)::integer,
      exists (select 1 from public.connected_accounts c where c.profile_id = a.profile_id)::integer,
      exists (select 1 from public.published_profiles pub where pub.profile_id = a.profile_id)::integer
    from public.acquisitions a
    join public.profiles p on p.id = a.profile_id
    join auth.users u on u.id = a.profile_id
    where a.created_at >= v_start and a.created_at < v_end
  ), named as (
    select f.*, case p_by
      when 'total' then 'all'
      when 'day' then to_char(f.at at time zone 'utc', 'YYYY-MM-DD')
      when 'via' then f.via
      when 'look' then coalesce(f.look, 'unknown')
      when 'page' then coalesce(page.username, 'a page that is gone')
      -- Taps at the foot of a page belong to no journey, so they drop out.
      when 'journey' then case when f.via <> 'page'
        then coalesce(page.username || '/journey/' || j.slug, 'a journey that is gone') end
    end as label
    from facts f
    left join public.profiles page on page.id = f.page_id
    left join public.journeys j on j.id = f.journey_id
  ), sums as (
    select n.label, sum(n.seen)::bigint as seen, sum(n.tapped)::bigint as tapped,
      sum(n.signed_up)::bigint as signed_up, sum(n.registered)::bigint as registered,
      sum(n.set_up)::bigint as set_up, sum(n.connected)::bigint as connected,
      sum(n.went_live)::bigint as went_live
    from named n where n.label is not null group by n.label
  )
  select s.label, s.seen, s.tapped, s.signed_up, s.registered, s.set_up, s.connected, s.went_live,
    round(100.0 * s.tapped / nullif(s.seen, 0), 1),
    round(100.0 * s.registered / nullif(s.tapped, 0), 1),
    round(100.0 * s.set_up / nullif(s.registered, 0), 1)
  from sums s
  order by case when p_by = 'day' then s.label end, s.registered desc, s.tapped desc, s.seen desc, s.label;
end;
$$;

-- The same housekeeping as before, and the new counts go after 400 days too.
create or replace function public.run_maintenance()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.rate_limits where window_start < now() - interval '2 days';
  delete from public.analytics_events where occurred_at < now() - interval '400 days';
  delete from public.invite_events where occurred_at < now() - interval '400 days';
  delete from public.sync_jobs
  where status in ('succeeded', 'failed', 'cancelled')
    and finished_at < now() - interval '30 days';
  delete from public.instagram_pending_connections where expires_at < now();
  delete from public.data_deletion_requests where created_at < now() - interval '1 year';
$$;

revoke execute on function
  public.record_invite_event(text, text, text, uuid, text),
  public.record_acquisition(uuid, text, text, text),
  public.my_source(),
  public.growth_report(date, date, text)
  from public, anon, authenticated;
grant execute on function public.my_source() to authenticated;
grant execute on function
  public.record_invite_event(text, text, text, uuid, text),
  public.record_acquisition(uuid, text, text, text),
  public.growth_report(date, date, text)
  to service_role;
