-- =============================================================
-- 0005: how much Zad talks on its own.
-- Run once in Supabase Dashboard > SQL Editor after 0004.
-- quiet: speaks only when asked or when the visitor does something.
-- balanced (default): a few well-timed lines per visit.
-- chatty: tips, roaming comments and every section line.
-- =============================================================

alter table public.site_settings
  add column if not exists guide_talk text not null default 'balanced' check (guide_talk in ('quiet', 'balanced', 'chatty'));
