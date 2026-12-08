-- =============================================================
-- 0003: the live guide's run log, answer cache and usage counter.
-- Run once in Supabase Dashboard > SQL Editor after 0002.
-- Only the server (secret key) reads or writes these tables; the
-- admin can read runs (for the gap report).
-- =============================================================

begin;

-- One row per question. No IP or user agent is stored: `visitor` is a
-- salted hash that changes every day. Rows older than 90 days are purged.
create table if not exists public.guide_runs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  visitor text not null,
  page text not null,
  project text,
  question text not null,
  status text not null,
  model text,
  prompt_tokens int not null default 0,
  cached_tokens int not null default 0,
  completion_tokens int not null default 0,
  counted_tokens int not null default 0,   -- prompt - cached + completion
  latency_ms int,
  cites text[] not null default '{}',
  cache_hit boolean not null default false
);
create index if not exists guide_runs_created_idx on public.guide_runs (created_at);
create index if not exists guide_runs_visitor_idx on public.guide_runs (visitor, created_at);

-- Answers keyed by (content version, page, project, normalised question).
-- Repeat questions are served from here at no token cost. A content change
-- produces a new version, so old answers are never served for new text.
create table if not exists public.guide_answers (
  key text primary key,
  reply jsonb not null,
  content_version text not null,
  created_at timestamptz not null default now(),
  hits int not null default 0
);

alter table public.guide_runs enable row level security;
alter table public.guide_answers enable row level security;
drop policy if exists "Admin read runs" on public.guide_runs;
create policy "Admin read runs" on public.guide_runs for select to authenticated using ((select public.is_admin()));

-- Usage for today (UTC): this visitor's live runs and all counted tokens.
-- Also purges runs older than 90 days now and then.
create or replace function public.guide_usage(p_visitor text)
returns table (visitor_runs int, tokens_today int)
language plpgsql security invoker set search_path = '' as $$
begin
  if random() < 0.02 then
    delete from public.guide_runs where created_at < now() - interval '90 days';
    delete from public.guide_answers where created_at < now() - interval '30 days';
  end if;
  return query
    select
      (count(*) filter (where r.visitor = p_visitor and not r.cache_hit and r.model is not null))::int,
      coalesce(sum(r.counted_tokens), 0)::int
    from public.guide_runs r
    where r.created_at >= date_trunc('day', now());
end $$;

revoke all on function public.guide_usage(text) from public, anon, authenticated;
grant execute on function public.guide_usage(text) to service_role;

commit;
