-- =============================================================
-- 0002: site content (profile, about, projects, skills, timeline)
-- and a public media bucket for the photo and screenshots.
--
-- Run once in Supabase Dashboard > SQL Editor after 0001.
-- Every table: public can read published rows, only is_admin() writes.
-- =============================================================

begin;

-- ---------- Content meta (single row) ----------
create table if not exists public.content_meta (
  id smallint primary key default 1 check (id = 1),
  show_sample_notice boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.content_meta (id) values (1) on conflict do nothing;

-- ---------- Profile (single row) ----------
create table if not exists public.profile (
  id smallint primary key default 1 check (id = 1),
  full_name text not null default '',
  positioning text not null default '',
  open_to text not null default '',
  currently text,
  location text not null default '',
  email text not null default '',
  reply_time text not null default '',
  github_url text,
  linkedin_url text,
  photo_url text,
  updated_at timestamptz not null default now()
);

-- ---------- About paragraphs (cited by the guide as about.N) ----------
create table if not exists public.about_paragraphs (
  key text primary key check (key ~ '^about\.[0-9]+$'),
  body text not null check (char_length(body) between 1 and 2000),
  position int not null default 0
);

-- ---------- Projects ----------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 120),
  kind text not null default 'personal' check (kind in ('research', 'personal', 'course', 'competition', 'work')),
  depth text not null default 'short' check (depth in ('case_study', 'short')),
  year int not null check (year between 2000 and 2100),
  what text not null default '',
  stack text[] not null default '{}',
  outcome text not null default '',          -- **bold** allowed, no HTML
  role text not null default '',
  lede text not null default '',
  summary_short text not null default '',
  summary_tech text not null default '',
  stats jsonb not null default '[]',         -- [{label, value, note?}]
  links jsonb not null default '[]',         -- [{label, href}]
  diagram jsonb,                             -- see lib/content/types.ts
  tour jsonb,                                -- [{node, text, cites[]}]
  has_page boolean not null default false,
  published boolean not null default false,
  position int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.project_paragraphs (
  project_id uuid not null references public.projects (id) on delete cascade,
  key text not null check (key ~ '^(problem|decision|architecture|failure|result)\.[0-9]+$'),
  section text not null check (section in ('problem', 'decision', 'architecture', 'failure', 'result')),
  body text not null check (char_length(body) between 1 and 3000),
  position int not null default 0,
  primary key (project_id, key)
);

-- ---------- Skills (groups hold an ordered list of skills) ----------
create table if not exists public.skill_groups (
  key text primary key check (key ~ '^skills\.[0-9]+$'),
  name text not null check (char_length(name) between 1 and 60),
  skills jsonb not null default '[]',        -- [{name, project_slug|null}]
  position int not null default 0
);

-- ---------- Education and experience ----------
create table if not exists public.timeline_entries (
  key text primary key check (key ~ '^(edu|exp)\.[0-9]+$'),
  kind text not null check (kind in ('education', 'experience')),
  when_label text not null default '',
  title text not null check (char_length(title) between 1 and 160),
  detail text not null default '',
  verify_url text,
  position int not null default 0
);

-- ---------- Row level security ----------
do $$
declare t text;
begin
  foreach t in array array['content_meta', 'profile', 'about_paragraphs', 'projects', 'project_paragraphs', 'skill_groups', 'timeline_entries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "Admin write" on public.%I', t);
    execute format('create policy "Admin write" on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    execute format('drop policy if exists "Public read" on public.%I', t);
  end loop;
end $$;

create policy "Public read" on public.content_meta for select to anon, authenticated using (true);
create policy "Public read" on public.profile for select to anon, authenticated using (true);
create policy "Public read" on public.about_paragraphs for select to anon, authenticated using (true);
create policy "Public read" on public.projects for select to anon, authenticated using (published or (select public.is_admin()));
create policy "Public read" on public.project_paragraphs for select to anon, authenticated using (
  exists (select 1 from public.projects p where p.id = project_id and (p.published or (select public.is_admin())))
);
create policy "Public read" on public.skill_groups for select to anon, authenticated using (true);
create policy "Public read" on public.timeline_entries for select to anon, authenticated using (true);

-- ---------- Replace-list functions ----------
-- Each replaces a whole ordered list in one transaction, so a failed save can
-- never leave a list half-deleted. SECURITY INVOKER: RLS still applies, so
-- only the admin can call them successfully.

create or replace function public.replace_about(items jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not (select public.is_admin()) then raise exception 'not allowed'; end if;
  delete from public.about_paragraphs where true;
  insert into public.about_paragraphs (key, body, position)
  select x->>'key', x->>'body', (ord - 1)::int
  from jsonb_array_elements(items) with ordinality as t(x, ord);
end $$;

create or replace function public.replace_project_paragraphs(pid uuid, items jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not (select public.is_admin()) then raise exception 'not allowed'; end if;
  delete from public.project_paragraphs where project_id = pid;
  insert into public.project_paragraphs (project_id, key, section, body, position)
  select pid, x->>'key', x->>'section', x->>'body', (ord - 1)::int
  from jsonb_array_elements(items) with ordinality as t(x, ord);
end $$;

create or replace function public.replace_skill_groups(items jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not (select public.is_admin()) then raise exception 'not allowed'; end if;
  delete from public.skill_groups where true;
  insert into public.skill_groups (key, name, skills, position)
  select x->>'key', x->>'name', coalesce(x->'skills', '[]'::jsonb), (ord - 1)::int
  from jsonb_array_elements(items) with ordinality as t(x, ord);
end $$;

create or replace function public.replace_timeline(entry_kind text, items jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not (select public.is_admin()) then raise exception 'not allowed'; end if;
  delete from public.timeline_entries where kind = entry_kind;
  insert into public.timeline_entries (key, kind, when_label, title, detail, verify_url, position)
  select x->>'key', entry_kind, coalesce(x->>'when_label', ''), x->>'title', coalesce(x->>'detail', ''), nullif(x->>'verify_url', ''), (ord - 1)::int
  from jsonb_array_elements(items) with ordinality as t(x, ord);
end $$;

revoke all on function public.replace_about(jsonb) from public, anon;
revoke all on function public.replace_project_paragraphs(uuid, jsonb) from public, anon;
revoke all on function public.replace_skill_groups(jsonb) from public, anon;
revoke all on function public.replace_timeline(text, jsonb) from public, anon;
grant execute on function public.replace_about(jsonb) to authenticated;
grant execute on function public.replace_project_paragraphs(uuid, jsonb) to authenticated;
grant execute on function public.replace_skill_groups(jsonb) to authenticated;
grant execute on function public.replace_timeline(text, jsonb) to authenticated;

-- ---------- Media bucket (photo, screenshots) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do nothing;

drop policy if exists "Admin upload media" on storage.objects;
drop policy if exists "Admin update media" on storage.objects;
drop policy if exists "Admin delete media" on storage.objects;
drop policy if exists "Admin list media" on storage.objects;
create policy "Admin upload media" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (select public.is_admin()));
create policy "Admin update media" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (select public.is_admin())) with check (bucket_id = 'media' and (select public.is_admin()));
create policy "Admin delete media" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
create policy "Admin list media" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));

commit;
