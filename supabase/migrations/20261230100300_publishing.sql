-- Orbit: widgets, published pages, and the only two reads visitors have.

create table public.widgets (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in (
    'link', 'social', 'text', 'image', 'video', 'project', 'links', 'contact', 'journey'
  )),
  position integer not null check (position >= 0),
  layout jsonb not null default '{"width": "full"}'::jsonb
    check (jsonb_typeof(layout) = 'object' and pg_column_size(layout) <= 512),
  is_visible boolean not null default true,
  config jsonb not null default '{}'::jsonb
    check (jsonb_typeof(config) = 'object' and pg_column_size(config) <= 16384),
  journey_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((type = 'journey') = (journey_id is not null)),
  -- A journey widget can only point at a journey its own profile owns.
  foreign key (journey_id, profile_id)
    references public.journeys (id, profile_id) on delete cascade
);
create index widgets_by_profile on public.widgets (profile_id, position);
create index widgets_by_journey on public.widgets (journey_id) where journey_id is not null;

create table public.published_profiles (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  is_live boolean not null default true,
  document jsonb not null,
  draft_revision integer not null,
  first_published_at timestamptz not null default now(),
  published_at timestamptz not null default now()
);

create trigger widgets_touch before update on public.widgets
  for each row execute function private.touch_updated_at();

alter table public.widgets enable row level security;
alter table public.published_profiles enable row level security;
create policy "Owners read their widgets" on public.widgets
  for select to authenticated using (profile_id = (select auth.uid()));
create policy "Owners read their published page" on public.published_profiles
  for select to authenticated using (profile_id = (select auth.uid()));

revoke all on public.widgets, public.published_profiles from anon, authenticated;
grant select on public.widgets, public.published_profiles to authenticated;
grant all on public.widgets, public.published_profiles to service_role;

-- Saves the whole working copy at once. p_expected_revision stops one tab
-- from silently overwriting what another tab saved.
create function public.save_profile_draft(
  p_expected_revision integer,
  p_display_name text,
  p_bio text,
  p_avatar_path text,
  p_appearance jsonb,
  p_widgets jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := private.require_user();
  v_revision integer;
  v_written integer;
begin
  if jsonb_typeof(p_widgets) <> 'array' or jsonb_array_length(p_widgets) > 60 then
    raise exception 'too_many_widgets' using errcode = '22023';
  end if;

  update public.profile_drafts
  set display_name = p_display_name,
      bio = p_bio,
      avatar_path = p_avatar_path,
      appearance = p_appearance,
      revision = revision + 1
  where profile_id = v_user and revision = p_expected_revision
  returning revision into v_revision;
  if not found then
    raise exception 'revision_conflict' using errcode = 'P0001';
  end if;

  delete from public.widgets w
  where w.profile_id = v_user
    and not exists (
      select 1 from jsonb_array_elements(p_widgets) e where (e ->> 'id')::uuid = w.id
    );

  insert into public.widgets as w (
    id, profile_id, type, position, layout, is_visible, config, journey_id
  )
  select (e.value ->> 'id')::uuid, v_user, e.value ->> 'type', (e.ordinality - 1)::integer,
    e.value -> 'layout', (e.value ->> 'isVisible')::boolean, e.value -> 'config',
    (e.value ->> 'journeyId')::uuid
  from jsonb_array_elements(p_widgets) with ordinality e
  on conflict (id) do update
  set position = excluded.position,
      layout = excluded.layout,
      is_visible = excluded.is_visible,
      config = excluded.config,
      journey_id = excluded.journey_id
  where w.profile_id = v_user and w.type = excluded.type;
  get diagnostics v_written = row_count;

  -- An id that belongs to someone else, or that changed type, is skipped above.
  if v_written <> jsonb_array_length(p_widgets) then
    raise exception 'widget_conflict' using errcode = 'P0001';
  end if;
  return v_revision;
end;
$$;

-- Freezes the saved draft into the document visitors see. Hidden widgets are
-- left out entirely, so they are never sent to anyone.
create function public.publish_profile(p_expected_revision integer)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := private.require_user();
  v_draft public.profile_drafts;
  v_published timestamptz;
begin
  select * into v_draft from public.profile_drafts where profile_id = v_user for update;
  if v_draft.revision is distinct from p_expected_revision then
    raise exception 'revision_conflict' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.profiles where id = v_user and username is not null
  ) then
    raise exception 'username_required' using errcode = 'P0001';
  end if;
  if btrim(v_draft.display_name) = '' then
    raise exception 'display_name_required' using errcode = 'P0001';
  end if;

  insert into public.published_profiles (profile_id, document, draft_revision)
  select v_user, jsonb_build_object(
      'version', 1,
      'displayName', v_draft.display_name,
      'bio', v_draft.bio,
      'avatarPath', v_draft.avatar_path,
      'appearance', v_draft.appearance,
      'widgets', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', w.id, 'type', w.type, 'layout', w.layout,
          'isVisible', true, 'config', w.config, 'journeyId', w.journey_id
        ) order by w.position)
        from public.widgets w
        where w.profile_id = v_user and w.is_visible
      ), '[]'::jsonb)
    ), v_draft.revision
  on conflict (profile_id) do update
  set document = excluded.document,
      draft_revision = excluded.draft_revision,
      is_live = true,
      published_at = now()
  returning published_at into v_published;
  return v_published;
end;
$$;

create function public.set_profile_live(p_live boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.published_profiles set is_live = p_live
  where profile_id = private.require_user();
  if not found then
    raise exception 'not_published' using errcode = 'P0001';
  end if;
end;
$$;

-- What a visitor may see of a journey's episodes: confirmed, not hidden, and
-- still on Instagram. Ordering is done by the app (features/journeys/ordering).
create function private.public_episodes(p_journey_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(e.episode), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'id', m.id,
      'sourceId', m.provider_media_id,
      'label', jm.episode_label,
      'number', jm.episode_number,
      'caption', left(m.caption, 300),
      'permalink', m.permalink,
      'coverUrl', m.thumbnail_url,
      'publishedAt', m.published_at
    ) as episode
    from public.journey_media jm
    join public.media_items m on m.id = jm.media_id
    where jm.journey_id = p_journey_id
      and jm.status = 'included'
      and not m.is_hidden
      and m.import_status = 'imported'
    order by m.published_at desc, m.provider_media_id desc
    limit 1000
  ) e;
$$;

create function public.get_public_profile(p_username text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'username', p.username,
    -- A journey that isn't public leaves no trace, not even its id.
    'document', pub.document || jsonb_build_object('widgets', coalesce((
      select jsonb_agg(w.widget order by w.position)
      from jsonb_array_elements(pub.document -> 'widgets') with ordinality as w (widget, position)
      where w.widget ->> 'journeyId' is null
        or exists (
          select 1 from public.journeys j
          where j.id::text = w.widget ->> 'journeyId'
            and j.profile_id = p.id
            and j.visibility = 'public'
        )
    ), '[]'::jsonb)),
    'publishedAt', pub.published_at,
    'searchIndexing', s.search_indexing,
    'journeys', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', j.id, 'title', j.title, 'slug', j.slug,
        'episodes', private.public_episodes(j.id)
      ))
      from public.journeys j
      where j.profile_id = p.id
        and j.visibility = 'public'
        and exists (
          select 1 from jsonb_array_elements(pub.document -> 'widgets') w
          where w ->> 'journeyId' = j.id::text
        )
    ), '[]'::jsonb)
  )
  from public.profiles p
  join public.published_profiles pub on pub.profile_id = p.id and pub.is_live
  join public.profile_settings s on s.profile_id = p.id
  where p.username = p_username;
$$;

-- Answers null for "no such journey" and "not public" alike, so nobody can
-- learn that a private journey exists by guessing its address.
create function public.get_public_journey(p_username text, p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', j.id,
    'title', j.title,
    'slug', j.slug,
    'visibility', j.visibility,
    'username', p.username,
    'displayName', pub.document ->> 'displayName',
    'avatarPath', pub.document ->> 'avatarPath',
    'appearance', pub.document -> 'appearance',
    'searchIndexing', s.search_indexing,
    'instagramUsername', a.username,
    'episodes', private.public_episodes(j.id)
  )
  from public.profiles p
  join public.published_profiles pub on pub.profile_id = p.id and pub.is_live
  join public.profile_settings s on s.profile_id = p.id
  join public.journeys j on j.profile_id = p.id
  join public.connected_accounts a on a.id = j.connected_account_id
  where p.username = p_username
    and j.slug = p_slug
    and j.visibility in ('public', 'link');
$$;

-- Addresses for sitemap.xml: live pages that allow search engines.
create function public.list_indexable_pages(p_limit integer)
returns table (username text, slug text, updated_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.username, null::text, pub.published_at
  from public.profiles p
  join public.published_profiles pub on pub.profile_id = p.id and pub.is_live
  join public.profile_settings s on s.profile_id = p.id and s.search_indexing
  where p.username is not null
  union all
  select p.username, j.slug, j.updated_at
  from public.journeys j
  join public.profiles p on p.id = j.profile_id
  join public.published_profiles pub on pub.profile_id = p.id and pub.is_live
  join public.profile_settings s on s.profile_id = p.id and s.search_indexing
  where j.visibility = 'public' and p.username is not null
  order by 3 desc
  limit least(p_limit, 50000);
$$;

revoke execute on function
  public.save_profile_draft(integer, text, text, text, jsonb, jsonb),
  public.publish_profile(integer), public.set_profile_live(boolean),
  public.get_public_profile(text), public.get_public_journey(text, text),
  public.list_indexable_pages(integer)
  from public, anon, authenticated;
grant execute on function
  public.save_profile_draft(integer, text, text, text, jsonb, jsonb),
  public.publish_profile(integer), public.set_profile_live(boolean)
  to authenticated;
grant execute on function
  public.get_public_profile(text), public.get_public_journey(text, text)
  to anon, authenticated, service_role;
grant execute on function public.list_indexable_pages(integer) to service_role;

-- Pictures creators upload. Public to read, because they appear on public
-- pages. There is no write policy: uploads go through the server, which checks
-- the file first.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'page-images', 'page-images', true, 3145728,
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
