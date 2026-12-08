-- =============================================================
-- 0001: admin allow-list, site appearance settings, contact inbox
--
-- Run once in Supabase Dashboard > SQL Editor (or `supabase db push`).
-- Before running:
--   1. Authentication > Sign In / Providers: turn OFF "Allow new users to sign up".
--   2. Authentication > Users > Add user: create your admin account.
--   3. Replace YOUR_ADMIN_EMAIL below with that account's email.
-- Content tables (profile, projects, paragraphs, skills...) come in 0002,
-- together with the content editors.
-- =============================================================

begin;

-- ---------- Admins ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- No policies: the table is invisible through the API. is_admin() reads it.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

insert into public.admins (user_id)
select id from auth.users where email = 'YOUR_ADMIN_EMAIL'
on conflict do nothing;

do $$
begin
  if not exists (select 1 from public.admins) then
    raise exception 'No admin added: replace YOUR_ADMIN_EMAIL with your admin login email and run again.';
  end if;
end $$;

-- ---------- Site settings (single row) ----------
create table if not exists public.site_settings (
  id smallint primary key default 1 check (id = 1),
  palette text not null default 'harbour' check (palette in ('harbour', 'evergreen', 'cobalt')),
  font text not null default 'schibsted' check (font in ('schibsted', 'hanken', 'familjen')),
  theme_default text not null default 'light' check (theme_default in ('light', 'dark', 'system')),
  allow_theme_toggle boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.site_settings (id) values (1) on conflict do nothing;

alter table public.site_settings enable row level security;
drop policy if exists "Public read settings" on public.site_settings;
drop policy if exists "Admin update settings" on public.site_settings;
create policy "Public read settings" on public.site_settings
  for select to anon, authenticated using (true);
create policy "Admin update settings" on public.site_settings
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- Contact messages ----------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 200),
  message text not null check (char_length(message) between 1 and 4000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.contact_messages enable row level security;
-- No insert policy: only the server (secret key) inserts, from /api/contact.
drop policy if exists "Admin read messages" on public.contact_messages;
drop policy if exists "Admin update messages" on public.contact_messages;
drop policy if exists "Admin delete messages" on public.contact_messages;
create policy "Admin read messages" on public.contact_messages
  for select to authenticated using ((select public.is_admin()));
create policy "Admin update messages" on public.contact_messages
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admin delete messages" on public.contact_messages
  for delete to authenticated using ((select public.is_admin()));

commit;
