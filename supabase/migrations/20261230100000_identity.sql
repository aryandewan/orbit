-- Orbit: identity, usernames, page settings and drafts.
--
-- Access model used by every table in this project:
--   * RLS is on everywhere and `anon` has no table privileges at all.
--   * `authenticated` may only SELECT its own rows.
--   * Every write goes through a SECURITY DEFINER function that derives the
--     owner from auth.uid(), or through the server using `service_role`.
--   * Visitors read published data through two functions, never through tables.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Functions are executable by PUBLIC unless told otherwise. Turn that off for
-- everything created from here on, then grant each function on purpose.
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;

create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Usernames share the root path with app routes, so route names are reserved.
-- tests/unit/reserved-usernames.test.ts fails when a new top-level route is
-- missing from this list.
create table public.reserved_usernames (
  username text primary key check (username = lower(username))
);

insert into public.reserved_usernames (username) values
  ('about'), ('abuse'), ('accessibility'), ('account'), ('accounts'), ('admin'),
  ('administrator'), ('analytics'), ('api'), ('app'), ('apple-icon'), ('assets'),
  ('auth'), ('billing'), ('blog'), ('careers'), ('contact'), ('cookies'),
  ('dashboard'), ('data-deletion'), ('developers'), ('docs'), ('editor'),
  ('explore'), ('facebook'), ('favicon'), ('forgot-password'), ('help'), ('home'),
  ('icon'), ('images'), ('instagram'), ('jobs'), ('journey'), ('journeys'),
  ('legal'), ('library'), ('login'), ('logout'), ('manifest'), ('meta'), ('mod'),
  ('moderator'), ('news'), ('null'), ('official'), ('onboarding'),
  ('opengraph-image'), ('orbit'), ('page'), ('pages'), ('press'), ('preview'),
  ('pricing'), ('privacy'), ('profile'), ('public'), ('report'),
  ('reset-password'), ('robots'), ('root'), ('samples'), ('search'), ('security'),
  ('settings'), ('sign-in'), ('sign-up'), ('signin'), ('signup'), ('sitemap'),
  ('static'), ('status'), ('support'), ('system'), ('team'), ('terms'),
  ('twitter-image'), ('undefined'), ('user'), ('users'), ('verify'), ('webhooks'),
  ('www');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique,
  onboarding_step text not null default 'address'
    check (onboarding_step in ('address', 'start', 'identity', 'links', 'look', 'done')),
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format
    check (username is null or username ~ '^[a-z0-9][a-z0-9-]{1,22}[a-z0-9]$')
);

create table public.profile_settings (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  search_indexing boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The working copy of a page. Never readable by visitors.
create table public.profile_drafts (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  bio text not null default '' check (char_length(bio) <= 240),
  avatar_path text,
  appearance jsonb not null default '{"look": "plain"}'::jsonb
    check (jsonb_typeof(appearance) = 'object' and pg_column_size(appearance) <= 4096),
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Files live in a folder named after their owner.
  constraint profile_drafts_avatar_owner
    check (avatar_path is null or avatar_path like profile_id::text || '/%')
);

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();
create trigger profile_settings_touch before update on public.profile_settings
  for each row execute function private.touch_updated_at();
create trigger profile_drafts_touch before update on public.profile_drafts
  for each row execute function private.touch_updated_at();

alter table public.reserved_usernames enable row level security;
alter table public.profiles enable row level security;
alter table public.profile_settings enable row level security;
alter table public.profile_drafts enable row level security;

create policy "Owners read their profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Owners read their settings" on public.profile_settings
  for select to authenticated using (profile_id = (select auth.uid()));
create policy "Owners read their draft" on public.profile_drafts
  for select to authenticated using (profile_id = (select auth.uid()));

revoke all on public.reserved_usernames, public.profiles, public.profile_settings,
  public.profile_drafts from anon, authenticated;
grant select on public.profiles, public.profile_settings, public.profile_drafts
  to authenticated;
grant all on public.reserved_usernames, public.profiles, public.profile_settings,
  public.profile_drafts to service_role;

-- Raises when there is no signed-in user, otherwise returns their id. A token
-- stays valid for a while after its session ends, so the session is looked up
-- too: "sign out everywhere else" stops changes at once.
create function private.require_user()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null or not exists (
    select 1 from auth.sessions s
    where s.id = ((select auth.jwt()) ->> 'session_id')::uuid and s.user_id = v_user
  ) then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  return v_user;
end;
$$;

-- 'free' | 'invalid' | 'reserved' | 'taken'
-- An address held by an account that never confirmed its email is released
-- after 48 hours, so nobody can sit on addresses with throwaway sign-ups.
create function private.username_status(p_username text, p_for uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_username is null
      or p_username !~ '^[a-z0-9][a-z0-9-]{1,22}[a-z0-9]$' then 'invalid'
    when exists (
      select 1 from public.reserved_usernames r where r.username = p_username
    ) then 'reserved'
    when exists (
      select 1
      from public.profiles p
      join auth.users u on u.id = p.id
      where p.username = p_username
        and p.id is distinct from p_for
        and (u.email_confirmed_at is not null
             or u.created_at > now() - interval '48 hours')
    ) then 'taken'
    else 'free'
  end;
$$;

create function private.assign_username(p_user uuid, p_username text)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_status text := private.username_status(p_username, p_user);
begin
  if v_status <> 'free' then
    return v_status;
  end if;

  update public.profiles p
  set username = null, onboarding_step = 'address'
  from auth.users u
  where u.id = p.id
    and p.username = p_username
    and p.id <> p_user
    and u.email_confirmed_at is null;

  begin
    update public.profiles set username = p_username where id = p_user;
  exception when unique_violation then
    return 'taken';
  end;
  return 'ok';
end;
$$;

create function public.username_status(p_username text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select private.username_status(p_username, (select auth.uid()));
$$;

-- Every sign-up starts here. When an email that was never confirmed signs up
-- again, Supabase keeps the first password. Someone could then sign up with an
-- email that isn't theirs and wait for its owner to confirm it. Removing the
-- unconfirmed sign-up first means the latest one counts. A confirmed account
-- is never touched.
create function public.prepare_sign_up(p_email text, p_username text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_unconfirmed uuid := (
    select u.id from auth.users u
    where u.email = lower(p_email) and u.email_confirmed_at is null
    limit 1
  );
  v_status text := private.username_status(p_username, v_unconfirmed);
begin
  if v_status = 'free' then
    delete from auth.users
    where id = v_unconfirmed and email_confirmed_at is null;
  end if;
  return v_status;
end;
$$;

create function public.claim_username(p_username text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := private.require_user();
  v_result text;
begin
  v_result := private.assign_username(v_user, p_username);
  if v_result = 'ok' then
    update public.profiles
    set onboarding_step = 'start'
    where id = v_user and onboarding_step = 'address';
  end if;
  return v_result;
end;
$$;

-- Runs inside sign-up. A bad or taken username must not break account
-- creation: the profile is made without one and onboarding asks again.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.profile_settings (profile_id) values (new.id);
  insert into public.profile_drafts (profile_id, display_name)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 60)
  );

  if private.assign_username(new.id, new.raw_user_meta_data ->> 'username') = 'ok' then
    update public.profiles set onboarding_step = 'start' where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create function public.set_onboarding_step(p_step text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := private.require_user();
begin
  if p_step not in ('start', 'identity', 'links', 'look', 'done') then
    raise exception 'invalid_step' using errcode = '22023';
  end if;
  update public.profiles
  set onboarding_step = p_step,
      onboarding_completed_at = case
        when p_step = 'done' then coalesce(onboarding_completed_at, now())
        else onboarding_completed_at
      end
  where id = v_user
    and username is not null
    and onboarding_completed_at is null;
end;
$$;

create function public.update_profile_settings(p_search_indexing boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profile_settings
  set search_indexing = p_search_indexing
  where profile_id = private.require_user();
end;
$$;

revoke execute on function
  public.username_status(text), public.prepare_sign_up(text, text), public.claim_username(text),
  public.set_onboarding_step(text), public.update_profile_settings(boolean)
  from public, anon, authenticated;
grant execute on function
  public.claim_username(text), public.set_onboarding_step(text),
  public.update_profile_settings(boolean)
  to authenticated;
-- Availability checks run on the server, behind the app's rate limit.
grant execute on function public.username_status(text), public.prepare_sign_up(text, text) to service_role;
