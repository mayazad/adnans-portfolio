import 'server-only'
import { createHash } from 'node:crypto'
import { serviceClient } from '@/lib/supabase/server'
import type { GuideReply } from './types'

// Server-side storage for the guide (secret key; tables have no public access).
// Every function degrades gracefully if 0003_guide.sql has not been run yet.

/** Daily-salted hash of the visitor's IP and browser. No raw IP is stored. */
export function visitorId(headers: Headers): string {
  const ip = (headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || headers.get('x-real-ip') || 'local'
  const ua = headers.get('user-agent') ?? ''
  const day = new Date().toISOString().slice(0, 10)
  const salt = process.env.SUPABASE_SECRET_KEY ?? 'dev'
  return createHash('sha256').update(`${salt}|${day}|${ip}|${ua}`).digest('hex').slice(0, 24)
}

export const cacheKey = (version: string, page: string, project: string | undefined, q: string) =>
  createHash('sha256').update(`${version}|${page}|${project ?? ''}|${q}`).digest('hex')

export async function cachedReply(key: string): Promise<GuideReply | null> {
  const sb = serviceClient()
  if (!sb) return null
  const { data } = await sb.from('guide_answers').select('reply, hits').eq('key', key).maybeSingle()
  if (!data) return null
  await sb.from('guide_answers').update({ hits: (data.hits ?? 0) + 1 }).eq('key', key)
  return data.reply as GuideReply
}

export async function storeReply(key: string, version: string, reply: GuideReply) {
  const sb = serviceClient()
  if (!sb) return
  await sb.from('guide_answers').upsert({ key, content_version: version, reply })
}

export async function usage(visitor: string): Promise<{ visitorRuns: number; tokensToday: number } | null> {
  const sb = serviceClient()
  if (!sb) return null
  const { data, error } = await sb.rpc('guide_usage', { p_visitor: visitor })
  if (error || !data?.[0]) return null
  return { visitorRuns: data[0].visitor_runs, tokensToday: data[0].tokens_today }
}

export async function logRun(row: {
  visitor: string; page: string; project?: string; question: string; status: string; model?: string
  prompt?: number; cached?: number; completion?: number; counted?: number; latencyMs?: number; cites?: string[]; cacheHit?: boolean
}) {
  const sb = serviceClient()
  if (!sb) return
  await sb.from('guide_runs').insert({
    visitor: row.visitor, page: row.page, project: row.project ?? null, question: row.question.slice(0, 500), status: row.status,
    model: row.model ?? null, prompt_tokens: row.prompt ?? 0, cached_tokens: row.cached ?? 0, completion_tokens: row.completion ?? 0,
    counted_tokens: row.counted ?? 0, latency_ms: row.latencyMs ?? null, cites: row.cites ?? [], cache_hit: row.cacheHit ?? false,
  })
}
