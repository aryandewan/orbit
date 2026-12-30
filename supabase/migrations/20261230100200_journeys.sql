-- Orbit: journeys, their episodes, and the engine's suggestions.
--
-- Two rules are enforced here, not just in the app:
--   1. A row the creator decided (decided_by = 'creator') is never changed by
--      the engine.
--   2. A Reel is an episode of at most one journey.

create table public.journeys (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  connected_account_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  visibility text not null default 'private'
    check (visibility in ('private', 'link', 'public')),
  auto_add boolean not null default true,
  -- What the engine learned about the series: its name, numbering, hashtags.
  series_key text not null check (char_length(series_key) between 1 and 200),
  signature jsonb not null check (jsonb_typeof(signature) = 'object'),
  confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, profile_id),
  unique (profile_id, slug),
  foreign key (connected_account_id, profile_id)
    references public.connected_accounts (id, profile_id) on delete cascade
);
create index journeys_account on public.journeys (connected_account_id);

create table public.journey_media (
  journey_id uuid not null,
  media_id uuid not null,
  profile_id uuid not null,
  -- included: an episode. suggested: waiting for the creator. rejected: never again.
  status text not null check (status in ('included', 'suggested', 'rejected')),
  decided_by text not null check (decided_by in ('engine', 'creator')),
  confidence numeric(4, 3) check (confidence between 0 and 1),
  reasons jsonb not null default '[]'::jsonb check (jsonb_typeof(reasons) = 'array'),
  episode_label text check (char_length(episode_label) <= 20),
  episode_number integer check (episode_number between 0 and 100000),
  number_source text not null default 'caption' check (number_source in ('caption', 'creator')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (journey_id, media_id),
  foreign key (journey_id, profile_id)
    references public.journeys (id, profile_id) on delete cascade,
  foreign key (media_id, profile_id)
    references public.media_items (id, profile_id) on delete cascade
);
create unique index journey_media_one_journey
  on public.journey_media (media_id) where status = 'included';
create index journey_media_by_media on public.journey_media (media_id);
create index journey_media_by_profile on public.journey_media (profile_id, status);

create table public.journey_candidates (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null,
  connected_account_id uuid not null,
  series_key text not null check (char_length(series_key) between 1 and 200),
  title text not null check (char_length(title) between 1 and 80),
  signature jsonb not null check (jsonb_typeof(signature) = 'object'),
  confidence numeric(4, 3) not null check (confidence between 0 and 1),
  reasons jsonb not null default '[]'::jsonb check (jsonb_typeof(reasons) = 'array'),
  status text not null default 'open' check (status in ('open', 'dismissed', 'confirmed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A dismissed series keeps its key, so it is never suggested twice.
  unique (connected_account_id, series_key),
  unique (id, profile_id),
  foreign key (connected_account_id, profile_id)
    references public.connected_accounts (id, profile_id) on delete cascade
);
create index journey_candidates_open
  on public.journey_candidates (profile_id) where status = 'open';

create table public.journey_candidate_media (
  candidate_id uuid not null,
  media_id uuid not null,
  profile_id uuid not null,
  bucket text not null check (bucket in ('strong', 'unsure')),
  confidence numeric(4, 3) not null check (confidence between 0 and 1),
  reasons jsonb not null default '[]'::jsonb check (jsonb_typeof(reasons) = 'array'),
  episode_label text check (char_length(episode_label) <= 20),
  episode_number integer check (episode_number between 0 and 100000),
  primary key (candidate_id, media_id),
  foreign key (candidate_id, profile_id)
    references public.journey_candidates (id, profile_id) on delete cascade,
  foreign key (media_id, profile_id)
    references public.media_items (id, profile_id) on delete cascade
);
create index journey_candidate_media_by_media on public.journey_candidate_media (media_id);

create trigger journeys_touch before update on public.journeys
  for each row execute function private.touch_updated_at();
create trigger journey_media_touch before update on public.journey_media
  for each row execute function private.touch_updated_at();
create trigger journey_candidates_touch before update on public.journey_candidates
  for each row execute function private.touch_updated_at();

alter table public.journeys enable row level security;
alter table public.journey_media enable row level security;
alter table public.journey_candidates enable row level security;
alter table public.journey_candidate_media enable row level security;

create policy "Owners read their journeys" on public.journeys
  for select to authenticated using (profile_id = (select auth.uid()));
create policy "Owners read their episodes" on public.journey_media
  for select to authenticated using (profile_id = (select auth.uid()));
create policy "Owners read their suggestions" on public.journey_candidates
  for select to authenticated using (profile_id = (select auth.uid()));
create policy "Owners read their suggested Reels" on public.journey_candidate_media
  for select to authenticated using (profile_id = (select auth.uid()));

revoke all on public.journeys, public.journey_media, public.journey_candidates,
  public.journey_candidate_media from anon, authenticated;
grant select on public.journeys, public.journey_media, public.journey_candidates,
  public.journey_candidate_media to authenticated;
grant all on public.journeys, public.journey_media, public.journey_candidates,
  public.journey_candidate_media to service_role;

create function private.free_journey_slug(p_profile_id uuid, p_title text, p_self uuid)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_base text;
  v_slug text;
  v_n integer := 1;
begin
  v_base := btrim(left(btrim(regexp_replace(lower(p_title), '[^a-z0-9]+', '-', 'g'), '-'), 60), '-');
  if v_base = '' then
    v_base := 'journey';
  end if;
  v_slug := v_base;
  while exists (
    select 1 from public.journeys
    where profile_id = p_profile_id and slug = v_slug and id is distinct from p_self
  ) loop
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;
  return v_slug;
end;
$$;

-- Turns a suggestion into a journey. p_included become episodes and
-- p_excluded are remembered as "no". Unsure Reels in neither list wait.
create function public.confirm_journey_candidate(
  p_candidate_id uuid,
  p_title text,
  p_visibility text,
  p_included uuid[],
  p_excluded uuid[]
)
returns table (journey_id uuid, journey_slug text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := private.require_user();
  v_candidate public.journey_candidates;
  v_journey uuid;
  v_slug text;
  v_added integer;
begin
  -- Serialises journey changes for one owner, which keeps slugs unique.
  perform 1 from public.profiles where id = v_user for update;

  select * into v_candidate from public.journey_candidates
  where id = p_candidate_id and profile_id = v_user and status = 'open'
  for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  v_slug := private.free_journey_slug(v_user, p_title, null);
  insert into public.journeys (
    profile_id, connected_account_id, title, slug, visibility, series_key, signature
  )
  values (
    v_user, v_candidate.connected_account_id, btrim(p_title), v_slug, p_visibility,
    v_candidate.series_key, v_candidate.signature
  )
  returning id into v_journey;

  insert into public.journey_media (
    journey_id, media_id, profile_id, status, decided_by,
    confidence, reasons, episode_label, episode_number
  )
  select
    v_journey, c.media_id, v_user,
    case
      when c.media_id = any (p_excluded) then 'rejected'
      when c.media_id = any (p_included) then 'included'
      else 'suggested'
    end,
    case
      when c.media_id = any (p_excluded) or c.media_id = any (p_included) then 'creator'
      else 'engine'
    end,
    c.confidence, c.reasons, c.episode_label, c.episode_number
  from public.journey_candidate_media c
  where c.candidate_id = p_candidate_id
    and not exists (
      select 1 from public.journey_media taken
      where taken.media_id = c.media_id and taken.status = 'included'
    );

  select count(*) into v_added from public.journey_media m
  where m.journey_id = v_journey and m.status = 'included';
  if v_added = 0 then
    raise exception 'journey_empty' using errcode = 'P0001';
  end if;

  update public.journey_candidates set status = 'confirmed' where id = p_candidate_id;
  return query select v_journey, v_slug;
end;
$$;

create function public.set_candidate_dismissed(p_candidate_id uuid, p_dismissed boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.journey_candidates
  set status = case when p_dismissed then 'dismissed' else 'open' end
  where id = p_candidate_id
    and profile_id = private.require_user()
    and status <> 'confirmed';
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;

-- Null means "leave as it is". The address follows the title only while the
-- journey is private, so a shared link never breaks.
create function public.update_journey(
  p_journey_id uuid,
  p_title text default null,
  p_visibility text default null,
  p_auto_add boolean default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := private.require_user();
  v_journey public.journeys;
begin
  perform 1 from public.profiles where id = v_user for update;
  select * into v_journey from public.journeys
  where id = p_journey_id and profile_id = v_user for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  update public.journeys
  set title = coalesce(btrim(p_title), title),
      visibility = coalesce(p_visibility, visibility),
      auto_add = coalesce(p_auto_add, auto_add),
      slug = case
        when p_title is not null and v_journey.visibility = 'private'
          then private.free_journey_slug(v_user, p_title, p_journey_id)
        else slug
      end
  where id = p_journey_id
  returning slug into v_journey.slug;
  return v_journey.slug;
end;
$$;

-- Deleting a journey leaves the Reels in the library and stops the same
-- series from being suggested again.
create function public.delete_journey(p_journey_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_journey public.journeys;
begin
  delete from public.journeys
  where id = p_journey_id and profile_id = private.require_user()
  returning * into v_journey;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  update public.journey_candidates set status = 'dismissed'
  where connected_account_id = v_journey.connected_account_id
    and series_key = v_journey.series_key;
end;
$$;

-- Every creator decision about one Reel in one journey.
create function public.decide_journey_media(
  p_journey_id uuid,
  p_media_id uuid,
  p_status text,
  p_episode_label text default null,
  p_episode_number integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := private.require_user();
begin
  if p_status not in ('included', 'suggested', 'rejected') then
    raise exception 'invalid_status' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.journeys where id = p_journey_id and profile_id = v_user
  ) or not exists (
    select 1 from public.media_items where id = p_media_id and profile_id = v_user
  ) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if p_status = 'included' and exists (
    select 1 from public.journey_media
    where media_id = p_media_id and status = 'included' and journey_id <> p_journey_id
  ) then
    raise exception 'in_another_journey' using errcode = 'P0001';
  end if;

  insert into public.journey_media as jm (
    journey_id, media_id, profile_id, status, decided_by, episode_label, episode_number
  )
  values (
    p_journey_id, p_media_id, v_user, p_status, 'creator', p_episode_label, p_episode_number
  )
  on conflict (journey_id, media_id) do update
  set status = excluded.status, decided_by = 'creator';
exception when unique_violation then
  raise exception 'in_another_journey' using errcode = 'P0001';
end;
$$;

-- Fixes a number Orbit misread. Later syncs leave a corrected number alone.
create function public.correct_episode_number(
  p_journey_id uuid,
  p_media_id uuid,
  p_episode_number integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.journey_media
  set episode_number = p_episode_number, number_source = 'creator'
  where journey_id = p_journey_id
    and media_id = p_media_id
    and profile_id = private.require_user();
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;

-- Applies one run of the detection engine in a single transaction.
--   p_additions:  [{journey_id, media_id, status, confidence, reasons, episode_label, episode_number}]
--   p_numbers:    [{journey_id, media_id, episode_label, episode_number}]
--   p_candidates: [{series_key, title, signature, confidence, reasons, media: [...]}]
create function public.apply_detection(
  p_account_id uuid,
  p_additions jsonb,
  p_numbers jsonb,
  p_candidates jsonb
)
returns table (episodes_added integer, suggestions_added integer, candidates_open integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile uuid;
  v_candidate jsonb;
  v_candidate_id uuid;
  v_keys text[] := '{}';
begin
  select a.profile_id into v_profile from public.connected_accounts a
  where a.id = p_account_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  with proposed as (
    select x.* from jsonb_to_recordset(p_additions) as x (
      journey_id uuid, media_id uuid, status text, confidence numeric,
      reasons jsonb, episode_label text, episode_number integer
    )
    join public.journeys j on j.id = x.journey_id and j.profile_id = v_profile
    join public.media_items m on m.id = x.media_id and m.profile_id = v_profile
    where x.status in ('included', 'suggested')
      -- Never take a Reel from the journey it is already in.
      and not exists (
        select 1 from public.journey_media t
        where t.media_id = x.media_id and t.status = 'included'
      )
  ), written as (
    insert into public.journey_media as jm (
      journey_id, media_id, profile_id, status, decided_by,
      confidence, reasons, episode_label, episode_number
    )
    select journey_id, media_id, v_profile, status, 'engine',
      confidence, coalesce(reasons, '[]'::jsonb), episode_label, episode_number
    from proposed
    on conflict (journey_id, media_id) do update
    set status = excluded.status,
        confidence = excluded.confidence,
        reasons = excluded.reasons,
        episode_label = excluded.episode_label,
        episode_number = excluded.episode_number
    where jm.decided_by = 'engine' and jm.status = 'suggested'
      and excluded.status = 'included'
    returning jm.status
  )
  select
    count(*) filter (where w.status = 'included')::integer,
    count(*) filter (where w.status = 'suggested')::integer
  into episodes_added, suggestions_added
  from written w;

  update public.journey_media jm
  set episode_label = n.episode_label, episode_number = n.episode_number
  from jsonb_to_recordset(p_numbers) as n (
    journey_id uuid, media_id uuid, episode_label text, episode_number integer
  )
  where jm.journey_id = n.journey_id and jm.media_id = n.media_id
    and jm.profile_id = v_profile
    and jm.number_source = 'caption';

  for v_candidate in select value from jsonb_array_elements(p_candidates)
  loop
    v_keys := v_keys || (v_candidate ->> 'series_key');
    insert into public.journey_candidates as jc (
      profile_id, connected_account_id, series_key, title, signature, confidence, reasons
    )
    values (
      v_profile, p_account_id, v_candidate ->> 'series_key', v_candidate ->> 'title',
      v_candidate -> 'signature', (v_candidate ->> 'confidence')::numeric,
      coalesce(v_candidate -> 'reasons', '[]'::jsonb)
    )
    on conflict (connected_account_id, series_key) do update
    set title = excluded.title,
        signature = excluded.signature,
        confidence = excluded.confidence,
        reasons = excluded.reasons
    where jc.status = 'open'
    returning jc.id into v_candidate_id;

    -- Dismissed or already confirmed: leave it exactly as the creator left it.
    if not found then
      continue;
    end if;

    delete from public.journey_candidate_media where candidate_id = v_candidate_id;
    insert into public.journey_candidate_media (
      candidate_id, media_id, profile_id, bucket, confidence, reasons,
      episode_label, episode_number
    )
    select v_candidate_id, m.id, v_profile, x.bucket, x.confidence,
      coalesce(x.reasons, '[]'::jsonb), x.episode_label, x.episode_number
    from jsonb_to_recordset(v_candidate -> 'media') as x (
      media_id uuid, bucket text, confidence numeric, reasons jsonb,
      episode_label text, episode_number integer
    )
    join public.media_items m on m.id = x.media_id and m.profile_id = v_profile;
  end loop;

  -- An open suggestion the evidence no longer supports goes away quietly.
  delete from public.journey_candidates
  where connected_account_id = p_account_id
    and status = 'open' and series_key <> all (v_keys);

  select count(*)::integer into candidates_open from public.journey_candidates
  where connected_account_id = p_account_id and status = 'open';
  return next;
end;
$$;

revoke execute on function
  public.confirm_journey_candidate(uuid, text, text, uuid[], uuid[]),
  public.set_candidate_dismissed(uuid, boolean),
  public.update_journey(uuid, text, text, boolean),
  public.delete_journey(uuid),
  public.decide_journey_media(uuid, uuid, text, text, integer),
  public.correct_episode_number(uuid, uuid, integer),
  public.apply_detection(uuid, jsonb, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function
  public.confirm_journey_candidate(uuid, text, text, uuid[], uuid[]),
  public.set_candidate_dismissed(uuid, boolean),
  public.update_journey(uuid, text, text, boolean),
  public.delete_journey(uuid),
  public.decide_journey_media(uuid, uuid, text, text, integer),
  public.correct_episode_number(uuid, uuid, integer)
  to authenticated;
grant execute on function public.apply_detection(uuid, jsonb, jsonb, jsonb) to service_role;
