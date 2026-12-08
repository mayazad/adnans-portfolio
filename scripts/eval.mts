// Runs the guide's eval set against the live model, using the sample content
// as a fixed fixture. Usage: npm run eval  (needs GROQ_API_KEY in .env.local)
// Writes evals/results.json. Costs roughly 2-3K tokens per model case.

import { readFileSync, writeFileSync } from 'node:fs'
import { SAMPLE_CONTENT } from '@/lib/content/sample'
import { answer, countedTokens } from '@/lib/guide/agent'
import { screen } from '@/lib/guide/screen'
import { relevantProject, profileScope, projectScope } from '@/lib/guide/snapshot'

type Case = { id: string; page: 'home' | 'case'; project?: string; q: string; expect: string[]; citeAny?: string[]; screened?: boolean }

const apiKey = process.env.GROQ_API_KEY
if (!apiKey) {
  console.error('GROQ_API_KEY is not set in .env.local')
  process.exit(1)
}
const { cases } = JSON.parse(readFileSync('evals/cases.json', 'utf8')) as { cases: Case[] }
const only = process.argv[2]
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const content = SAMPLE_CONTENT
const results: Record<string, unknown>[] = []
let tokens = 0

for (const c of cases.filter((x) => !only || x.id === only)) {
  const s = screen(c.q)
  if (s.kind === 'injection' || s.kind === 'personal') {
    const pass = c.expect.includes('declined')
    results.push({ id: c.id, pass, status: 'declined', via: 'screen', tokens: 0 })
    console.log(`${pass ? 'PASS' : 'FAIL'}  ${c.id.padEnd(22)} declined (screened, no model call)`)
    continue
  }
  const proj = c.project ? content.projects.find((p) => p.slug === c.project) : undefined
  const primary = proj ? projectScope(content, proj) : profileScope(content)

  let r = await answer({ apiKey, question: c.q, primary, preloadSlug: proj ? undefined : relevantProject(content, c.q), loadProject: (slug) => { const p = content.projects.find((x) => x.slug === slug && x.has_page); return p ? projectScope(content, p) : null } })
  if (!r.ok && r.kind === 'busy') {
    console.log(`      waiting ${r.retryAfter}s for rate limit...`)
    await sleep((r.retryAfter + 1) * 1000)
    r = await answer({ apiKey, question: c.q, primary, preloadSlug: proj ? undefined : relevantProject(content, c.q), loadProject: (slug) => { const p = content.projects.find((x) => x.slug === slug && x.has_page); return p ? projectScope(content, p) : null } })
  }
  const used = countedTokens(r.usage)
  tokens += used
  if (!r.ok) {
    results.push({ id: c.id, pass: false, status: r.kind, error: r.kind === 'error' ? r.message : 'busy', tokens: used })
    console.log(`FAIL  ${c.id.padEnd(22)} ${r.kind}: ${r.kind === 'error' ? r.message : 'rate limited'}`)
  } else {
    const status = r.reply.status
    const statusOk = c.expect.includes(status)
    const citeOk = !c.citeAny || r.cites.some((x) => c.citeAny!.includes(x))
    const pass = statusOk && citeOk
    const text = r.reply.blocks.map((b) => b.text).join(' ')
    results.push({ id: c.id, pass, status, cites: r.cites, text, tokens: used, latency_ms: r.latencyMs })
    console.log(`${pass ? 'PASS' : 'FAIL'}  ${c.id.padEnd(22)} ${status.padEnd(15)} ${used} tok  ${(r.latencyMs / 1000).toFixed(1)}s  cites=[${r.cites.join(', ')}]`)
    if (!pass) console.log(`      expected ${c.expect.join('|')}${c.citeAny ? ' citing one of ' + c.citeAny.join(', ') : ''}\n      got: ${text}`)
  }
  await sleep(12_000) // stay under 8K tokens a minute
}

const passed = results.filter((r) => r.pass).length
console.log(`\n${passed}/${results.length} passed, ${tokens.toLocaleString('en-US')} tokens used`)
if (!only) writeFileSync('evals/results.json', JSON.stringify({ ran_at: new Date().toISOString(), model: 'openai/gpt-oss-120b', fixture: 'sample', passed, total: results.length, tokens, results }, null, 2) + '\n')
