-- Orbit: connected Instagram accounts, credentials, imported Reels, sync jobs.

create table public.connected_accounts (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  provider text not null default 'instagram' check (provider = 'instagram'),
  provider_account_id text not null check (char_length(provider_account_id) between 1 and 64),
  -- Ids Meta may use when it tells us an authorization was removed.
  provider_subject_id text,
  provider_business_id text,
  username text not null check (char_length(username) between 1 and 64),
  status text not null default 'active'
    check (status in ('active', 'needs_reauth', 'disconnected')),
  last_error_code text,
  sync_enabled boolean not null default true,
  auto_add_episodes boolean not null default true,
  suggest_journeys boolean not null default true,
  connected_at timestamptz not null default now(),
  disconnected_at timestamptz,
  last_checked_at timestamptz,
  last_synced_at timestamptz,
  last_full_sync_at timestamptz,
  next_sync_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, profile_id),
  unique (profile_id, provider, provider_account_id)
);

-- One live Instagram account per page, and one page per live Instagram account.
create unique index connected_accounts_one_live_per_profile
  on public.connected_accounts (profile_id, provider) where status <> 'disconnected';
create unique index connected_accounts_one_live_owner
  on public.connected_accounts (provider, provider_account_id) where status <> 'disconnected';
create index connected_accounts_due
  on public.connected_accounts (next_sync_at)
  where status = 'active' and sync_enabled;
create index connected_accounts_subject on public.connected_accounts (provider_subject_id);

-- Encrypted by the app (AES-256-GCM) before it gets here. No policy and no
-- grant for signed-in users, so only the server can read this table.
create table public.instagram_credentials (
  connected_account_id uuid primary key
    references public.connected_accounts (id) on delete cascade,
  token_ciphertext text not null,
  token_expires_at timestamptz,
  login_config_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Someone can share several accounts with Orbit at once. The encrypted token
-- waits here, on the server, for the few minutes it takes to pick one.
create table public.instagram_pending_connections (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  token_ciphertext text not null,
  token_expires_at timestamptz,
  provider_subject_id text,
  provider_business_id text,
  accounts jsonb not null check (jsonb_typeof(accounts) = 'array'),
  expires_at timestamptz not null default now() + interval '15 minutes',
  created_at timestamptz not null default now()
);

create table public.media_items (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null,
  connected_account_id uuid not null,
  provider text not null default 'instagram' check (provider = 'instagram'),
  provider_media_id text not null,
  media_type text not null,
  -- Orbit imports Reels and nothing else.
  media_product_type text not null check (media_product_type = 'REELS'),
  caption text,
  hashtags text[] not null default '{}',
  permalink text not null check (permalink like 'https://%'),
  thumbnail_url text check (thumbnail_url is null or thumbnail_url like 'https://%'),
  published_at timestamptz not null,
  import_status text not null default 'imported'
    check (import_status in ('imported', 'unavailable')),
  unavailable_since timestamptz,
  is_hidden boolean not null default false,
  last_synced_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, profile_id),
  unique (connected_account_id, provider, provider_media_id),
  foreign key (connected_account_id, profile_id)
    references public.connected_accounts (id, profile_id) on delete cascade,
  check ((import_status = 'unavailable') = (unavailable_since is not null))
);

create index media_items_library
  on public.media_items (profile_id, published_at desc, id desc);

create table public.sync_jobs (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null,
  connected_account_id uuid not null,
  kind text not null check (kind in ('full', 'incremental')),
  trigger text not null check (trigger in ('connect', 'schedule', 'manual')),
  status text not null default 'queued'
    check (status in ('queued', 'running', 'paused', 'succeeded', 'failed', 'cancelled')),
  page_cursor text,
  pages_fetched integer not null default 0,
  items_seen integer not null default 0,
  reels_seen integer not null default 0,
  reels_new integer not null default 0,
  reels_updated integer not null default 0,
  reels_removed integer not null default 0,
  episodes_added integer not null default 0,
  -- attempts counts claims and fences off workers that lost their lease.
  -- failures counts consecutive errors and decides when to give up.
  attempts integer not null default 0,
  failures integer not null default 0,
  error_code text,
  run_after timestamptz not null default now(),
  lease_expires_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (connected_account_id, profile_id)
    references public.connected_accounts (id, profile_id) on delete cascade
);

-- The database, not the app, guarantees one sync at a time per account.
create unique index sync_jobs_one_active
  on public.sync_jobs (connected_account_id)
  where status in ('queued', 'running', 'paused');
create index sync_jobs_claimable
  on public.sync_jobs (run_after) where status in ('queued', 'running', 'paused');
create index sync_jobs_history
  on public.sync_jobs (connected_account_id, created_at desc);

create trigger connected_accounts_touch before update on public.connected_accounts
  for each row execute function private.touch_updated_at();
create trigger instagram_credentials_touch before update on public.instagram_credentials
  for each row execute function private.touch_updated_at();
create trigger media_items_touch before update on public.media_items
  for each row execute function private.touch_updated_at();
create trigger sync_jobs_touch before update on public.sync_jobs
  for each row execute function private.touch_updated_at();

alter table public.connected_accounts enable row level security;
alter table public.instagram_credentials enable row level security;
alter table public.instagram_pending_connections enable row level security;
alter table public.media_items enable row level security;
alter table public.sync_jobs enable row level security;

create policy "Owners read their accounts" on public.connected_accounts
  for select to authenticated using (profile_id = (select auth.uid()));
create policy "Owners read their Reels" on public.media_items
  for select to authenticated using (profile_id = (select auth.uid()));
create policy "Owners read their sync jobs" on public.sync_jobs
  for select to authenticated using (profile_id = (select auth.uid()));

revoke all on public.connected_accounts, public.instagram_credentials,
  public.instagram_pending_connections, public.media_items, public.sync_jobs from anon, authenticated;
grant select on public.connected_accounts, public.media_items, public.sync_jobs
  to authenticated;
grant all on public.connected_accounts, public.instagram_credentials,
  public.instagram_pending_connections, public.media_items, public.sync_jobs to service_role;

-- Saves an account and its encrypted token together.
-- Raises 'account_in_use' when another page already has this account.
create function public.connect_instagram_account(
  p_profile_id uuid,
  p_provider_account_id text,
  p_username text,
  p_subject_id text,
  p_business_id text,
  p_token_ciphertext text,
  p_token_expires_at timestamptz,
  p_login_config_id text,
  p_account_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  -- Swapping accounts retires the old one but keeps its Reels and journeys.
  update public.connected_accounts
  set status = 'disconnected', disconnected_at = now(), next_sync_at = null
  where profile_id = p_profile_id
    and provider_account_id <> p_provider_account_id
    and status <> 'disconnected'
  returning id into v_id;

  if v_id is not null then
    delete from public.instagram_credentials where connected_account_id = v_id;
    update public.sync_jobs set status = 'cancelled', finished_at = now()
    where connected_account_id = v_id and status in ('queued', 'running', 'paused');
  end if;

  begin
    insert into public.connected_accounts as a (
      id, profile_id, provider_account_id, username,
      provider_subject_id, provider_business_id, next_sync_at
    )
    values (
      p_account_id, p_profile_id, p_provider_account_id, p_username,
      p_subject_id, p_business_id, now()
    )
    on conflict (profile_id, provider, provider_account_id) do update
    set username = excluded.username,
        provider_subject_id = excluded.provider_subject_id,
        provider_business_id = excluded.provider_business_id,
        status = 'active',
        last_error_code = null,
        disconnected_at = null,
        connected_at = now(),
        next_sync_at = now()
    returning a.id into v_id;
  exception when unique_violation then
    raise exception 'account_in_use' using errcode = 'P0001';
  end;

  -- The ciphertext is bound to the account id, so the caller has to know it.
  if v_id <> p_account_id then
    raise exception 'account_id_mismatch' using errcode = 'P0001';
  end if;

  insert into public.instagram_credentials (
    connected_account_id, token_ciphertext, token_expires_at, login_config_id
  )
  values (v_id, p_token_ciphertext, p_token_expires_at, p_login_config_id)
  on conflict (connected_account_id) do update
  set token_ciphertext = excluded.token_ciphertext,
      token_expires_at = excluded.token_expires_at,
      login_config_id = excluded.login_config_id;

  return v_id;
end;
$$;

-- Stops syncing and destroys the token. With p_delete_content the imported
-- Reels go too, along with every journey made only from them.
create function public.disconnect_instagram_account(
  p_account_id uuid,
  p_profile_id uuid,
  p_delete_content boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.connected_accounts
  where id = p_account_id and profile_id = p_profile_id for update;
  if not found then
    return false;
  end if;

  delete from public.instagram_credentials where connected_account_id = p_account_id;
  delete from public.instagram_pending_connections where profile_id = p_profile_id;
  update public.sync_jobs set status = 'cancelled', finished_at = now()
  where connected_account_id = p_account_id and status in ('queued', 'running', 'paused');

  if p_delete_content then
    delete from public.journeys where connected_account_id = p_account_id;
    delete from public.connected_accounts where id = p_account_id;
  else
    update public.connected_accounts
    set status = 'disconnected', disconnected_at = now(), next_sync_at = null
    where id = p_account_id;
  end if;
  return true;
end;
$$;

create function public.update_sync_preferences(
  p_sync_enabled boolean,
  p_auto_add_episodes boolean,
  p_suggest_journeys boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.connected_accounts
  set sync_enabled = p_sync_enabled,
      auto_add_episodes = p_auto_add_episodes,
      suggest_journeys = p_suggest_journeys,
      next_sync_at = case
        when p_sync_enabled and not sync_enabled then now() else next_sync_at
      end
  where profile_id = private.require_user() and status <> 'disconnected';
end;
$$;

create function public.set_media_hidden(p_media_id uuid, p_hidden boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.media_items set is_hidden = p_hidden
  where id = p_media_id and profile_id = private.require_user();
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;

-- Queues a sync, or returns the one already in progress.
create function public.enqueue_sync_job(
  p_account_id uuid,
  p_kind text,
  p_trigger text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.sync_jobs (profile_id, connected_account_id, kind, trigger)
  select a.profile_id, a.id, p_kind, p_trigger
  from public.connected_accounts a
  where a.id = p_account_id and a.status = 'active'
  on conflict (connected_account_id)
    where status in ('queued', 'running', 'paused') do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.sync_jobs
    where connected_account_id = p_account_id
      and status in ('queued', 'running', 'paused');
  end if;
  return v_id;
end;
$$;

-- Queues every account whose next check is due. A full pass runs when the
-- last one is older than p_full_after, otherwise only new posts are read.
create function public.enqueue_due_syncs(p_full_after interval, p_limit integer)
returns integer
language sql
security definer
set search_path = ''
as $$
  with due as (
    select a.id, a.profile_id,
      case
        when a.last_full_sync_at is null
          or a.last_full_sync_at < now() - p_full_after then 'full'
        else 'incremental'
      end as kind
    from public.connected_accounts a
    where a.status = 'active' and a.sync_enabled and a.next_sync_at <= now()
    order by a.next_sync_at
    limit p_limit
  ), queued as (
    insert into public.sync_jobs (profile_id, connected_account_id, kind, trigger)
    select profile_id, id, kind, 'schedule' from due
    on conflict (connected_account_id)
      where status in ('queued', 'running', 'paused') do nothing
    returning 1
  )
  select count(*)::integer from queued;
$$;

-- Hands one runnable job to one worker. A crashed worker's job becomes
-- claimable again when its lease runs out.
create function public.claim_sync_job(p_lease_seconds integer, p_job_id uuid default null)
returns setof public.sync_jobs
language sql
security definer
set search_path = ''
as $$
  update public.sync_jobs j
  set status = 'running',
      attempts = j.attempts + 1,
      started_at = coalesce(j.started_at, now()),
      lease_expires_at = now() + make_interval(secs => p_lease_seconds)
  where j.id = (
    select c.id from public.sync_jobs c
    where (p_job_id is null or c.id = p_job_id)
      and c.run_after <= now()
      and (
        c.status in ('queued', 'paused')
        or (c.status = 'running' and c.lease_expires_at < now())
      )
    order by c.run_after
    limit 1
    for update skip locked
  )
  returning j.*;
$$;

-- Inserts or refreshes one page of Reels.
create function public.upsert_media_batch(
  p_account_id uuid,
  p_profile_id uuid,
  p_items jsonb
)
returns table (inserted integer, updated integer)
language sql
security definer
set search_path = ''
as $$
  with incoming as (
    select distinct on (i.provider_media_id) i.*
    from jsonb_to_recordset(p_items) as i (
      provider_media_id text, media_type text, media_product_type text,
      caption text, hashtags text[], permalink text, thumbnail_url text,
      published_at timestamptz
    )
  ), before as (
    select m.provider_media_id, m.caption
    from public.media_items m
    join incoming i using (provider_media_id)
    where m.connected_account_id = p_account_id
  ), written as (
    insert into public.media_items as m (
      profile_id, connected_account_id, provider_media_id, media_type,
      media_product_type, caption, hashtags, permalink, thumbnail_url, published_at
    )
    select p_profile_id, p_account_id, provider_media_id, media_type,
      media_product_type, caption, coalesce(hashtags, '{}'), permalink,
      thumbnail_url, published_at
    from incoming
    on conflict (connected_account_id, provider, provider_media_id) do update
    set caption = excluded.caption,
        hashtags = excluded.hashtags,
        permalink = excluded.permalink,
        -- Meta leaves the cover out now and then. Keep the one we have.
        thumbnail_url = coalesce(excluded.thumbnail_url, m.thumbnail_url),
        published_at = excluded.published_at,
        import_status = 'imported',
        unavailable_since = null,
        last_synced_at = now()
    returning m.provider_media_id, m.caption
  )
  select
    count(*) filter (where b.provider_media_id is null)::integer,
    count(*) filter (
      where b.provider_media_id is not null and b.caption is distinct from w.caption
    )::integer
  from written w
  left join before b using (provider_media_id);
$$;

-- After a complete pass, anything not seen has gone from Instagram. It leaves
-- every page now, and its stored copy is erased a week later.
create function public.finish_full_pass(p_account_id uuid, p_started_at timestamptz)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_removed integer;
begin
  update public.media_items
  set import_status = 'unavailable', unavailable_since = now()
  where connected_account_id = p_account_id
    and import_status = 'imported'
    and last_synced_at < p_started_at;
  get diagnostics v_removed = row_count;

  delete from public.media_items
  where connected_account_id = p_account_id
    and unavailable_since < now() - interval '7 days';
  return v_removed;
end;
$$;

revoke execute on function
  public.connect_instagram_account(uuid, text, text, text, text, text, timestamptz, text, uuid),
  public.disconnect_instagram_account(uuid, uuid, boolean),
  public.update_sync_preferences(boolean, boolean, boolean),
  public.set_media_hidden(uuid, boolean),
  public.enqueue_sync_job(uuid, text, text),
  public.enqueue_due_syncs(interval, integer),
  public.claim_sync_job(integer, uuid),
  public.upsert_media_batch(uuid, uuid, jsonb),
  public.finish_full_pass(uuid, timestamptz)
  from public, anon, authenticated;
grant execute on function
  public.update_sync_preferences(boolean, boolean, boolean),
  public.set_media_hidden(uuid, boolean)
  to authenticated;
grant execute on function
  public.connect_instagram_account(uuid, text, text, text, text, text, timestamptz, text, uuid),
  public.disconnect_instagram_account(uuid, uuid, boolean),
  public.enqueue_sync_job(uuid, text, text),
  public.enqueue_due_syncs(interval, integer),
  public.claim_sync_job(integer, uuid),
  public.upsert_media_batch(uuid, uuid, jsonb),
  public.finish_full_pass(uuid, timestamptz)
  to service_role;
