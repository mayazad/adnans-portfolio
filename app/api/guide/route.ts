import { after } from 'next/server'
import { getContent } from '@/lib/content'
import { answer, countedTokens } from '@/lib/guide/agent'
import { GUIDE } from '@/lib/guide/config'
import { practiceAnswer } from '@/lib/guide/practice'
import { normalise, screen } from '@/lib/guide/screen'
import { knowledgeScope } from '@/lib/guide/knowledge'
import { contentVersion } from '@/lib/guide/snapshot'
import { cachedReply, cacheKey, logRun, storeReply, usage, visitorId } from '@/lib/guide/store'
import { guideRequestSchema, type GuideReply } from '@/lib/guide/types'

// The guide's endpoint. Order: validate, screen, scope, cache, budget, model,
// validate citations (inside `answer`), store, log.
export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json(reply('error', 'The request was not valid JSON.'), { status: 400 })
  }
  const parsed = guideRequestSchema.safeParse(body)
  if (!parsed.success) return Response.json(reply('error', parsed.error.issues[0]?.message ?? 'Invalid question.'), { status: 400 })
  const { q, page, project } = parsed.data
  const history = parsed.data.history ?? []

  const content = await getContent()
  const name = content.profile.full_name.trim().split(/\s+/).pop() ?? 'him'
  const visitor = visitorId(request.headers)
  const log = (r: Parameters<typeof logRun>[0]) => after(() => logRun(r).catch(() => {}))

  // 1. Screening (no model call).
  const s = screen(q)
  if (s.kind === 'injection') {
    log({ visitor, page, project, question: q, status: 'declined' })
    return Response.json(reply('declined', `I only answer questions about ${name}'s work, using what he has written on this site.`))
  }
  if (s.kind === 'personal') {
    log({ visitor, page, project, question: q, status: 'declined' })
    return Response.json({ ...reply('declined', `That's not something ${name} has published, so I can't answer it. You can ask him directly.`), actions: [{ label: 'Go to contact', kind: page === 'home' ? 'section' : 'href', target: page === 'home' ? 'contact' : '/#contact', primary: true }] })
  }

  if (s.kind === 'game') {
    log({ visitor, page, project, question: q, status: 'answered' })
    if (s.game === 'ttt') return Response.json({ ...reply('answered', "Tic-tac-toe? You're on! You're the gold rings, I'm the prisms, and you go first."), actions: [{ label: 'Play tic-tac-toe', kind: 'game', target: 'ttt', primary: true }] })
    if (s.game === 'echo') return Response.json({ ...reply('answered', "Shard Echo it is! I'll light up my crown shards in a sequence, and you copy me. It gets longer every round."), actions: [{ label: 'Play Shard Echo', kind: 'game', target: 'echo', primary: true }] })
    return Response.json({ ...reply('answered', 'Always! Pick a game: Prism Duel (we take turns firing prisms at a moving board), tic-tac-toe, or Shard Echo (a memory game on my crown).'), actions: [{ label: 'Play Prism Duel', kind: 'game', target: 'duel', primary: true }, { label: 'Play tic-tac-toe', kind: 'game', target: 'ttt' }, { label: 'Play Shard Echo', kind: 'game', target: 'echo' }] })
  }

  // 2. Scope for this page.
  const proj = page === 'case' && project ? content.projects.find((p) => p.slug === project && p.has_page) : undefined
  if (s.kind === 'tour' && proj?.tour?.length) return Response.json({ ...reply('tour', ''), blocks: [] })
  // Zad's knowledge: the most relevant passages from the whole portfolio, for any page.
  const primary = knowledgeScope(content, { page, project: proj?.slug }, q, history)

  // 3. No model key: scripted practice answers (only meaningful for the sample content).
  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) return Response.json(practiceAnswer(parsed.data))

  // 4. Answer cache: repeat questions cost nothing.
  const version = `${contentVersion(content)}.v${GUIDE.answerVersion}`
  const key = cacheKey(version, page, proj?.slug, normalise(q))
  // Follow-ups depend on the conversation, so only fresh questions use saved answers.
  const hit = history.length ? null : await cachedReply(key).catch(() => null)
  if (hit) {
    log({ visitor, page, project, question: q, status: hit.status, cacheHit: true, cites: hit.blocks.flatMap((b) => b.cites) })
    return Response.json({ ...hit, mode: 'cached', trace: ['answered earlier', 'no tokens used'] } satisfies GuideReply)
  }

  // 5. Budgets.
  const u = await usage(visitor).catch(() => null)
  if (u && u.visitorRuns >= GUIDE.perVisitorDaily)
    return Response.json(reply('limit', `You've reached today's limit of ${GUIDE.perVisitorDaily} new questions. Questions others have asked still work, and the limit resets tomorrow.`))
  if (u && u.tokensToday >= GUIDE.dailyTokenBudget)
    return Response.json(reply('limit', `The guide has used today's model budget. It resets at 06:00 Dhaka time. You can still reach ${name} through the contact form.`))

  // 6. Model.
  const result = await answer({
    apiKey,
    question: q,
    primary,
    citeMap: primary.citeMap,
    history,
  })
  const counted = countedTokens(result.usage)
  const base = { visitor, page, project, question: q, model: result.ok ? result.model : GUIDE.model, prompt: result.usage.prompt, cached: result.usage.cached, completion: result.usage.completion, counted, latencyMs: result.latencyMs }

  if (!result.ok) {
    log({ ...base, status: result.kind })
    if (result.kind === 'busy') {
      return Response.json({ ...reply('busy', 'Lots of questions right now. Waiting for capacity...'), retry_after: Math.min(result.retryAfter, GUIDE.maxRetryAfterSeconds) })
    }
    return Response.json(reply('error', result.message + ' Try rephrasing the question.'))
  }

  const left = u ? Math.max(0, GUIDE.dailyTokenBudget - u.tokensToday - counted) : null
  const out: GuideReply = {
    ...result.reply,
    trace: [
      'gpt-oss-120b',
      (result.latencyMs / 1000).toFixed(1) + ' s',
      `${counted.toLocaleString('en-US')} tokens${result.usage.cached ? ` (${result.usage.cached.toLocaleString('en-US')} cached)` : ''}`,
      ...(left !== null ? [`${Math.round(left / 1000)}K left today`] : []),
    ],
  }
  log({ ...base, status: out.status, cites: result.cites })
  if (!history.length) after(() => storeReply(key, version, { ...out, trace: [] }).catch(() => {}))
  return Response.json(out)
}

function reply(status: GuideReply['status'], text: string): GuideReply {
  return { status, blocks: text ? [{ text, cites: [] }] : [], actions: [], trace: [], mode: 'live' }
}
