-- =============================================================
-- 0004: site style and guide character settings.
-- Run once in Supabase Dashboard > SQL Editor after 0003.
-- =============================================================

begin;

alter table public.site_settings
  add column if not exists style text not null default 'night' check (style in ('night', 'legacy')),
  add column if not exists guide_character text not null default 'zad' check (guide_character in ('zad', 'legacy')),
  add column if not exists guide_motion text not null default 'calm' check (guide_motion in ('lively', 'calm', 'docked'));

-- The Night lab style is designed dark-first.
update public.site_settings set theme_default = 'dark' where id = 1 and style = 'night';

commit;
