'use client'

import dynamic from 'next/dynamic'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { GuideAction, GuideReply } from '@/lib/guide/types'
import type { TourStep } from '@/lib/content/types'
import { Avatar } from './Avatar'
import { GUIDE_EVENT, type GuideEventDetail } from './GuideButton'
import { CARD_QUESTIONS, MORE_QUESTIONS } from './questions'
import type { Motion, Talk } from './zad/engine'
import { Zad, zad } from './zad/Zad'
import type { GameId } from './zad/ZadGame'

// The games load only when a visitor chooses to play.
const ZadGame = dynamic(() => import('./zad/ZadGame'), { ssr: false })
/** Any button on the site can start a game by dispatching this event (detail: { game: 'duel' | 'ttt' }). */
export const PLAY_EVENT = 'zad:play'

type Msg = {
  id: number
  who: 'me' | 'bot'
  blocks: { text: string; cites: string[] }[]
  actions?: GuideAction[]
  trace?: string[]
  working?: boolean
  /** Answer text types out word by word while Zad talks. */
  typed?: boolean
  /** The panel's opening line (not an answer). */
  greeting?: boolean
  /** Same-page cites to show once typing finishes (Zad flies to the first). */
  showCites?: string[]
  tour?: { step: number; total: number }
}

// Starter questions per section. Written for any project, so they always have an answer on this site.
const SUGGEST: Record<string, string[]> = {
  Introduction: ['Which projects can I try live?', 'What was his thesis about?', 'Has he won any competitions?'],
  'Selected work': ['Which project should I look at first?', 'Which projects can I try live?', 'What was his thesis about?'],
  About: ['What was his thesis about?', 'What kind of role is he looking for?'],
  Skills: ['What has he built with AI?', 'What does he use for backend work?'],
  'Education and experience': ['When does he graduate?', 'Has he won any competitions?'],
  Contact: ['Can I download his CV?', 'Where can I find his GitHub?'],
  CV: ['What is his strongest project?', 'How do I contact him?'],
  Overview: ['What does this project do?', 'Can I try it?'],
  Problem: ['What problem does it solve?', 'What were the key decisions?'],
  Decision: ['Why was it built this way?', 'What stack does it use?'],
  Architecture: ['Walk me through the diagram', 'How do the parts talk to each other?'],
  'What failed': ['What went wrong along the way?', 'What did he learn?'],
  Result: ['How did it turn out?', 'Can I try it?'],
}

// What Zad says the first time a visitor settles on each section.
const ZAD_LINES: Record<string, string> = {
  'Selected work': "His pinned projects: Hover one and I'll whisper its best bit.",
  About: 'The human behind the code: Ask me anything about him, I know this part well.',
  Skills: 'Pro tip: Every skill links to a project that actually uses it. No buzzword bingo.',
  'Education and experience': 'The timeline: Studies, research and contests, oldest at the bottom.',
  Contact: 'Say hi: The form lands straight in his inbox. He reads every one.',
  Overview: 'Your pick: Short version, technical version, or just ask me.',
  Problem: 'The itch: This is the problem the project scratches.',
  Decision: 'Choices, choices: These are the calls he made. Ask me why.',
  Architecture: 'Diagram time: Click me and I will walk you through it, box by box.',
  'What failed': 'Honest corner: What went wrong, and what he learned.',
  Result: 'The payoff: Here is how it turned out.',
}
// Balanced: only the sections where a word from Zad actually helps.
const KEY_SECTIONS = new Set(['Selected work', 'Architecture', 'Contact'])
const ZAD_TIPS = [
  'Try me: Ask which project you should look at first.',
  "Little trick: Select any sentence and I'll explain it.",
  'Bored? Drag me around, or double-click me for a barrel roll.',
  "Hiring? Ask me what kind of role he's looking for.",
  'No making things up: I only answer from this site, and I show you where.',
]

const isSmall = () => window.matchMedia('(max-width: 640px)').matches
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const behavior = (): ScrollBehavior => (reducedMotion() ? 'auto' : 'smooth')

function pageOf(pathname: string): { page: 'home' | 'case' | 'cv' | 'other'; project?: string } {
  if (pathname === '/') return { page: 'home' }
  if (pathname.startsWith('/work/')) return { page: 'case', project: pathname.split('/')[2] }
  if (pathname === '/cv') return { page: 'cv' }
  return { page: 'other' }
}

function clearCites() {
  document.querySelectorAll('.cited').forEach((el) => el.classList.remove('cited'))
}
function highlightNode(id: string | null) {
  document.querySelectorAll<SVGGElement>('svg.arch .node').forEach((n) => n.classList.toggle('on', n.dataset.node === id))
  // On phones the diagram scrolls sideways: bring the highlighted step into view.
  const on = id ? document.querySelector<SVGGElement>(`svg.arch .node[data-node="${id}"]`) : null
  const box = on?.closest<HTMLElement>('.diagram')
  if (on && box && box.scrollWidth > box.clientWidth) {
    const r = on.getBoundingClientRect(), b = box.getBoundingClientRect()
    box.scrollTo({ left: box.scrollLeft + r.left - b.left - (b.width - r.width) / 2, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }
}
function readTour(): TourStep[] {
  const el = document.getElementById('guide-tour')
  try {
    return el ? (JSON.parse(el.textContent || '[]') as TourStep[]) : []
  } catch {
    return []
  }
}
/** Point every avatar's eyes at a screen position. */
function lookAt(x: number, y: number) {
  if (reducedMotion()) return
  document.querySelectorAll<SVGSVGElement>('svg.avatar').forEach((svg) => {
    const r = svg.getBoundingClientRect()
    if (!r.width) return
    const dx = x - (r.left + r.width / 2)
    const dy = y - (r.top + r.height * 0.45)
    const d = Math.hypot(dx, dy) || 1
    const k = Math.min(1, d / 300) * 2.2
    svg.style.setProperty('--px', ((dx / d) * k).toFixed(2) + 'px')
    svg.style.setProperty('--py', ((dy / d) * k).toFixed(2) + 'px')
  })
}
function lookAtEl(el: Element | null) {
  if (!el) return
  const r = el.getBoundingClientRect()
  lookAt(r.left + r.width / 2, r.top + r.height / 2)
}

/** Reveals an answer word by word; calls onDone when finished. */
function Typed({ blocks, onStart, onDone, children }: { blocks: Msg['blocks']; onStart: (ms: number) => void; onDone: () => void; children: (b: Msg['blocks'][number], text: string, i: number) => React.ReactNode }) {
  const words = blocks.map((b) => b.text.split(/(\s+)/))
  const total = words.reduce((n, w) => n + w.length, 0)
  const [shown, setShown] = useState(() => (reducedMotion() ? total : 0))
  const cb = useRef({ onStart, onDone })
  useEffect(() => { cb.current = { onStart, onDone } })
  useEffect(() => {
    // Restartable, so React's dev double-mount doesn't leave it stuck.
    if (reducedMotion()) { cb.current.onDone(); return }
    const step = Math.max(12, Math.min(30, 3200 / total))
    cb.current.onStart(step * total)
    let n = 0
    const iv = setInterval(() => {
      n += 1
      setShown(n)
      if (n >= total) { clearInterval(iv); cb.current.onDone() }
    }, step)
    return () => clearInterval(iv)
  }, [total])
  const starts = words.map((_, i) => words.slice(0, i).reduce((n, w) => n + w.length, 0))
  return <>{blocks.map((b, i) => {
    const part = words[i].slice(0, Math.max(0, shown - starts[i])).join('')
    return part ? children(b, part, i) : null
  })}</>
}

export function Guide({ character = 'legacy', motion = 'calm', talk = 'balanced' }: { character?: 'zad' | 'legacy'; motion?: Motion; talk?: Talk }) {
  const zadSectionLine = useCallback((ctx: string) => (talk === 'chatty' || KEY_SECTIONS.has(ctx) ? ZAD_LINES[ctx] : undefined), [talk])
  const isZad = character === 'zad'
  const whisperAction = useRef<(() => void) | null>(null)
  const panelRef = useRef<HTMLElement>(null)
  const pathname = usePathname()
  const router = useRouter()
  const where = pageOf(pathname)

  const [open, setOpen] = useState(false)
  const [compact, setCompact] = useState(false)
  const [ctx, setCtx] = useState('Introduction')
  const [msgs, setMsgs] = useState<Msg[]>([])
  const msgsRef = useRef<Msg[]>([])
  useEffect(() => { msgsRef.current = msgs }, [msgs])
  const [busy, setBusy] = useState(false)
  const [input, setInput] = useState('')
  const [tourStep, setTourStep] = useState(-1)
  const [nudge, setNudge] = useState<{ text: string; yes: string; onYes: () => void } | null>(null)
  const [mode, setMode] = useState<GuideReply['mode'] | null>(null)
  const [status, setStatus] = useState<'idle' | 'listening' | 'thinking' | 'talking' | 'guiding'>('idle')
  const [playing, setPlaying] = useState<GameId | null>(null)

  const idRef = useRef(0)
  const threadRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const fabRef = useRef<HTMLButtonElement>(null)
  const nudged = useRef(new Set<string>())
  const pendingScroll = useRef<string | null>(null)

  const nextId = () => ++idRef.current
  const push = useCallback((m: Omit<Msg, 'id'>) => {
    const id = ++idRef.current
    setMsgs((list) => [...list, { ...m, id }])
    return id
  }, [])

  // Eyes follow the pointer.
  useEffect(() => {
    let raf = 0
    const onMove = (e: PointerEvent) => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        lookAt(e.clientX, e.clientY)
      })
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  // Keep the thread scrolled to the newest message, then run any pending page
  // scroll. Order matters: changing the thread's scroll cancels a smooth page scroll.
  useEffect(() => {
    const t = threadRef.current
    if (t) t.scrollTop = t.scrollHeight
    const target = pendingScroll.current
    if (target) {
      pendingScroll.current = null
      const el = document.getElementById(target)
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({ behavior: behavior(), block: isSmall() ? 'start' : 'center' })
          setTimeout(() => lookAtEl(el), 500)
        }, 60)
      }
    }
  }, [msgs])

  const cite = useCallback((ids: string[], scroll: boolean) => {
    clearCites()
    ids.forEach((id) => document.getElementById(id)?.classList.add('cited'))
    if (scroll && ids[0]) pendingScroll.current = ids[0]
  }, [])

  // New page: reset the tour and the section label during render.
  const [prevPath, setPrevPath] = useState(pathname)
  if (prevPath !== pathname) {
    setPrevPath(pathname)
    setTourStep(-1)
    setPlaying(null) // leaving the page (for example with Back) ends a game
    setCtx(where.page === 'cv' ? 'CV' : where.page === 'case' ? 'Overview' : 'Introduction')
  }

  // Section awareness: follow the section in view.
  useEffect(() => {
    clearCites()
    highlightNode(null)
    // Arrived from a citation on another page (for example /work/slug#decision.2): highlight it.
    const hashId = decodeURIComponent(window.location.hash.slice(1))
    const target = hashId ? document.getElementById(hashId) : null
    if (target?.classList.contains('para')) {
      target.classList.add('cited')
      setTimeout(() => target.scrollIntoView({ behavior: behavior(), block: 'center' }), 100)
    }
    const secs = document.querySelectorAll<HTMLElement>('main [data-ctx]')
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        const c = (vis[0]?.target as HTMLElement | undefined)?.dataset.ctx
        if (c) setCtx(c)
      },
      { rootMargin: '-35% 0px -55% 0px' },
    )
    secs.forEach((s) => io.observe(s))
    return () => io.disconnect()
  }, [pathname, where.page])

  const showNudge = useCallback((key: string, text: string, yes: string, onYes: () => void) => {
    if (nudged.current.has(key)) return
    nudged.current.add(key)
    if (isZad) {
      whisperAction.current = onYes
      // Zad is already talking (for example its hello on a new page): the click still does this.
      zad.current?.chime(text + ' Click me.', 9000)
      return
    }
    setNudge({ text, yes, onYes })
  }, [isZad])

  useEffect(() => {
    if (!nudge) return
    const t = setTimeout(() => setNudge(null), 9000)
    return () => clearTimeout(t)
  }, [nudge])

  const openGuide = useCallback(
    (focus = true, greet = true) => {
      setNudge(null)
      setOpen(true)
      // Opened by a question: go straight to it. Otherwise say hello, briefly if
      // the visitor has already met Zad (the home card or its first hello).
      if (greet) {
        let met = Boolean(document.querySelector('main [data-zad-seat]'))
        try { met ||= sessionStorage.getItem('zad-greeted') === '1' } catch {}
        const text = !isZad
          ? 'Hi! I can answer questions about Mayaz and his projects, point you to the right section, or walk you through a diagram. Everything I say comes from this site.'
          : met
            ? 'What would you like to know? Pick a question below or type your own.'
            : "Hey, I'm Zad! Ask me anything about Mayaz and his projects. I'll answer from what he's written here and fly over to show you where."
        setMsgs((list) => (list.length ? list : [{ id: nextId(), who: 'bot', typed: true, greeting: true, blocks: [{ text, cites: [] }] }]))
      }
      if (focus) setTimeout(() => inputRef.current?.focus(), 30)
    },
    [isZad],
  )

  const tourRef = useRef(-1)
  useEffect(() => {
    tourRef.current = tourStep
  }, [tourStep])

  const endTour = useCallback(
    (silent = false) => {
      if (tourRef.current < 0) return
      tourRef.current = -1
      setTourStep(-1)
      highlightNode(null)
      clearCites()
      setCompact(false)
      if (!silent) push({ who: 'bot', blocks: [{ text: "That's the whole path. Ask me anything about it.", cites: [] }] })
    },
    [push],
  )

  const closeGuide = useCallback(() => {
    setOpen(false)
    setCompact(false)
    endTour(true)
    fabRef.current?.focus()
  }, [endTour])

  // Games with Zad: close the chat and start one (Zad only).
  const startGame = useCallback((game: GameId = 'duel') => {
    if (!isZad || !zad.current) return
    setOpen(false); setCompact(false); endTour(true); setNudge(null)
    whisperAction.current = null
    setPlaying(game)
  }, [isZad, endTour])

  const goTourStep = useCallback(
    (i: number) => {
      const steps = readTour()
      const s = steps[i]
      if (!s) return
      tourRef.current = i
      setTourStep(i)
      highlightNode(s.node)
      if (s.cites.length) cite(s.cites, false)
      else clearCites()
      setTimeout(() => {
        const node = document.querySelector('svg.arch .node.on')
        lookAtEl(node)
        if (node) zad.current?.cite(node, 3000)
      }, 350)
      push({ who: 'bot', typed: true, blocks: [{ text: s.text, cites: s.cites }], tour: { step: i, total: steps.length } })
    },
    [cite, push],
  )

  const startTour = useCallback(() => {
    if (!readTour().length) return
    if (isSmall()) setCompact(true)
    // Phones: put the diagram itself above the half-height chat sheet.
    pendingScroll.current = isSmall() && document.getElementById('arch-diagram') ? 'arch-diagram' : 'architecture'
    goTourStep(0)
  }, [goTourStep])

  const runAction = useCallback(
    (a: GuideAction) => {
      if (a.kind === 'tour') return startTour()
      if (a.kind === 'game') return startGame(a.target === 'ttt' || a.target === 'echo' ? a.target : 'duel')
      if (a.kind === 'link') { window.open(a.target, '_blank', 'noopener,noreferrer'); return }
      if (a.kind === 'href') return router.push(a.target)
      if (where.page !== 'home') return router.push('/#' + a.target)
      const el = document.getElementById(a.target)
      el?.scrollIntoView({ behavior: behavior(), block: 'start' })
      const head = el?.querySelector('h2') ?? el
      if (head) setTimeout(() => { setStatus('guiding'); zad.current?.guide(head, 2600); setTimeout(() => setStatus('idle'), 3000) }, 700)
    },
    [router, startGame, startTour, where.page],
  )

  const ask = useCallback(
    async (q: string) => {
      openGuide(false, false)
      setMsgs((list) => list.map((m) => (m.greeting && m.typed ? { ...m, typed: false } : m)))
      push({ who: 'me', blocks: [{ text: q, cites: [] }] })
      zad.current?.heard()
      setStatus('thinking')
      const workingId = push({ who: 'bot', working: true, blocks: [{ text: where.page === 'case' ? 'Reading the case study...' : 'Reading his profile...', cites: [] }] })
      setBusy(true)
      document.body.classList.add('thinking')
      zad.current?.think()
      // The last few exchanges, so Zad can follow the conversation ("tell me more").
      const history: { q: string; a: string }[] = []
      const past = msgsRef.current.filter((m) => !m.working && !m.greeting && !m.tour)
      for (let i = 0; i < past.length - 1; i++) {
        if (past[i].who === 'me' && past[i + 1].who === 'bot') history.push({ q: past[i].blocks.map((b) => b.text).join(' ').slice(0, 500), a: past[i + 1].blocks.map((b) => b.text).join(' ').slice(0, 900) })
      }
      const request = async (): Promise<GuideReply> => {
        try {
          const res = await fetch('/api/guide', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q, page: where.page, project: where.project, history: history.slice(-3) }) })
          return (await res.json()) as GuideReply
        } catch {
          return { status: 'error', blocks: [{ text: "I couldn't reach the server. Check your connection and try again.", cites: [] }], actions: [], trace: [], mode: 'live' }
        }
      }
      let r = await request()
      // Rate limited: wait the time the model asked for, then try once more.
      if (r.status === 'busy' && r.retry_after) {
        const secs = r.retry_after
        setMsgs((list) => list.map((m) => (m.id === workingId ? { ...m, blocks: [{ text: `Lots of questions right now. Waiting for capacity, about ${secs} seconds...`, cites: [] }] } : m)))
        await new Promise((res) => setTimeout(res, secs * 1000))
        r = await request()
        if (r.status === 'busy') r = { ...r, status: 'error', blocks: [{ text: 'The guide is still busy. Please try again in a minute.', cites: [] }] }
      }
      document.body.classList.remove('thinking')
      setBusy(false)
      setMode(r.mode)
      setMsgs((list) => list.filter((m) => m.id !== workingId))
      if (r.status === 'tour') { zad.current?.answer(false); setStatus('idle'); return startTour() }
      if (r.status === 'error' || r.status === 'limit') zad.current?.error()
      // Cites like "slug:decision.2" live on another page; only same-page ones highlight here.
      const ids = r.blocks.flatMap((b) => b.cites).filter((c) => !c.includes(':'))
      // The answer types out while Zad talks; when it finishes, Zad flies to the source.
      push({ who: 'bot', typed: true, blocks: r.blocks, actions: r.actions, showCites: ids })
      if (ids.length) zad.current?.answer(true)
      else {
        if (r.status !== 'error' && r.status !== 'limit') zad.current?.answer(false)
        if (tourRef.current < 0) setCompact(false)
      }
    },
    [openGuide, push, startTour, where.page, where.project],
  )

  const typingDone = useCallback((m: Msg) => {
    setMsgs((list) => list.map((x) => (x.id === m.id ? { ...x, typed: false } : x)))
    const ids = m.showCites ?? []
    if (!ids.length) { setStatus('idle'); return }
    if (isSmall()) setCompact(true)
    cite(ids, true)
    setStatus('guiding')
    document.body.classList.add('happy')
    setTimeout(() => document.body.classList.remove('happy'), 1800)
    // Fly out to the first source once the page has scrolled to it, then come back.
    setTimeout(() => { const el = document.getElementById(ids[0]); if (el) zad.current?.guide(el, 3400) }, 650)
    setTimeout(() => setStatus('idle'), 4300)
  }, [cite])

  // Buttons elsewhere on the page talk to the guide through a window event.
  useEffect(() => {
    const onAsk = (e: Event) => {
      const q = (e as CustomEvent<GuideEventDetail>).detail?.q
      if (q) ask(q)
      else openGuide()
    }
    window.addEventListener(GUIDE_EVENT, onAsk)
    return () => window.removeEventListener(GUIDE_EVENT, onAsk)
  }, [ask, openGuide])

  // Prism Duel: start on request, and once a visit Zad may invite the visitor
  // after landing a target-practice hit (rationed like any other line).
  useEffect(() => {
    if (!isZad) return
    const onPlay = (e: Event) => { const g = (e as CustomEvent<{ game?: GameId }>).detail?.game; startGame(g === 'ttt' || g === 'echo' ? g : 'duel') }
    let clear = 0
    const onPractice = (e: Event) => {
      if (!(e as CustomEvent<{ hit: boolean }>).detail?.hit || open || playing) return
      try { if (sessionStorage.getItem('zad-duel-invite')) return } catch {}
      window.setTimeout(() => {
        if (!zad.current?.chime('Think you can beat me? Prism Duel: three prisms each. Click me to play.', 9000)) return
        try { sessionStorage.setItem('zad-duel-invite', '1') } catch {}
        const accept = () => startGame('duel')
        whisperAction.current = accept
        // The invite only stands while its bubble is up.
        clear = window.setTimeout(() => { if (whisperAction.current === accept) whisperAction.current = null }, 10000)
      }, 1800)
    }
    window.addEventListener(PLAY_EVENT, onPlay)
    window.addEventListener('zad:practice', onPractice)
    return () => { window.removeEventListener(PLAY_EVENT, onPlay); window.removeEventListener('zad:practice', onPractice); clearTimeout(clear) }
  }, [isZad, open, playing, startGame])

  // Nudges: one per page, never while the panel is open.
  useEffect(() => {
    if (where.page !== 'case') return
    const t = setTimeout(() => {
      if (!open) showNudge('case:' + where.project, 'Questions about this project? Ask me anything, and I will show you where it is written.', 'Ask a question', () => (isZad ? ask('Give me the 30-second version of this project') : openGuide()))
    }, 1500)
    return () => clearTimeout(t)
  }, [ask, isZad, open, openGuide, showNudge, where.page, where.project])
  useEffect(() => {
    if (where.page !== 'case' || ctx !== 'Architecture' || open) return
    const t = setTimeout(() => showNudge('arch:' + where.project, 'Want a quick tour of this diagram? Six short steps.', 'Show me', () => ask('Walk me through the diagram')), 400)
    return () => clearTimeout(t)
  }, [ask, ctx, open, showNudge, where.page, where.project])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) closeGuide()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [closeGuide, open])

  // Zad sits at the panel's corner while the panel is open.
  useEffect(() => {
    if (!isZad) return
    if (!open) { zad.current?.setAnchor(null); return }
    const update = () => { if (panelRef.current) zad.current?.setAnchor(panelRef.current.getBoundingClientRect()) }
    const t = setTimeout(update, 30)
    window.addEventListener('resize', update)
    return () => { clearTimeout(t); window.removeEventListener('resize', update) }
  }, [isZad, open, compact])

  useEffect(() => {
    if (!isZad) return
    let greeted = false
    try { greeted = sessionStorage.getItem('zad-greeted') === '1' } catch {}
    if (greeted) return
    // On the home page the "Ask Zad" card is the greeting.
    if (document.querySelector('main [data-zad-seat]')) return
    // Mark as greeted only once the greeting actually shows (effects can run twice in development).
    const t = setTimeout(() => {
      zad.current?.greet("Hi, I'm Zad, Mayaz's guide. Click me to ask about his work.")
      try { sessionStorage.setItem('zad-greeted', '1') } catch {}
    }, 1600)
    return () => clearTimeout(t)
  }, [isZad])

  if (pathname.startsWith('/admin')) return null

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const q = input.trim()
    if (!q || busy) return
    setInput('')
    ask(q)
  }
  const ctxLabel = where.page === 'case' ? 'Portfolio agents, ' + ctx.toLowerCase() : ctx
  const lastTourId = [...msgs].reverse().find((m) => m.tour)?.id
  // Three suggestions that aren't already on screen: skip questions asked in
  // this chat and, on the home page, the ones the "Ask Zad" card shows.
  const seen = new Set(msgs.filter((m) => m.who === 'me').map((m) => m.blocks[0]?.text.trim().toLowerCase()))
  if (where.page === 'home') CARD_QUESTIONS.forEach((c) => seen.add(c.q.toLowerCase()))
  const suggestions = [...new Set([...(SUGGEST[ctx] ?? SUGGEST.Introduction), ...MORE_QUESTIONS[where.page === 'case' ? 'case' : 'site']])]
    .filter((q) => !seen.has(q.toLowerCase()))
    .slice(0, 3)

  return (
    <>
    {isZad && playing && <ZadGame game={playing} onExit={() => setPlaying(null)} onSwitch={setPlaying} />}
    {isZad && (
      <Zad
        motion={motion}
        talk={talk}
        onActivate={() => (open ? closeGuide() : openGuide())}
        onWhisperClick={() => { const f = whisperAction.current; whisperAction.current = null; if (f) f(); else openGuide() }}
        onAskSelection={(text) => ask(`Tell me more about this: "${text.length > 200 ? text.slice(0, 200) + '...' : text}"`)}
        sectionLine={zadSectionLine}
        tips={ZAD_TIPS}
      />
    )}
    <div className={'guide' + (open ? ' open' : '') + (compact ? ' compact' : '') + (isZad ? ' zad-mode' : '')}>
      {!isZad && nudge && !open && (
        <div className="nudge" role="status">
          <p>{nudge.text}</p>
          <div className="row">
            <button type="button" className="mini-btn primary" onClick={() => { const f = nudge.onYes; setNudge(null); f() }}>{nudge.yes}</button>
            <button type="button" className="mini-btn" onClick={() => setNudge(null)}>Not now</button>
          </div>
        </div>
      )}

      {open && (
        <section ref={panelRef} className="guide-panel" role="dialog" aria-labelledby="guide-title">
          <div className="guide-head">
            {!isZad && <span style={{ display: 'block' }}><Avatar /></span>}
            <div>
              <h2 id="guide-title">{isZad ? 'Zad' : 'Guide'}</h2>
              {isZad ? (
                <p className={'ctx status-' + status} aria-live="polite">
                  <i aria-hidden="true" />
                  {status === 'thinking' ? (where.page === 'case' ? 'Reading the case study...' : 'Reading his profile...')
                    : status === 'talking' ? 'Answering...'
                    : status === 'guiding' ? 'Showing you on the page'
                    : status === 'listening' ? 'Listening...'
                    : 'Ask me anything about Mayaz'}
                </p>
              ) : (
                <p className="ctx">Reading: {ctxLabel}</p>
              )}
            </div>
            <button className="close" type="button" aria-label="Close guide" onClick={closeGuide}>×</button>
          </div>

          <div className="thread" ref={threadRef} aria-live="polite">
            {msgs.map((m) => {
              const renderBlock = (b: Msg['blocks'][number], text: string, i: number, withCites: boolean) => (
                <p key={i}>
                  {m.tour && i === 0 && <strong>Step {m.tour.step + 1} of {m.tour.total}. </strong>}
                  {text}
                  {withCites && b.cites.map((c) => (
                    <button key={c} type="button" className="cite" aria-label={'Show source ' + c} onClick={() => {
                        if (c.includes(':')) {
                          // On another page: a case study ("slug:id") or the home page ("home:id").
                          const [where2, id] = c.split(':')
                          router.push(where2 === 'home' ? `/#${id}` : `/work/${where2}#${id}`)
                          return
                        }
                        cite([c], false)
                        const el = document.getElementById(c)
                        el?.scrollIntoView({ behavior: behavior(), block: isSmall() ? 'start' : 'center' })
                        if (el) setTimeout(() => zad.current?.guide(el, 2800), 500)
                        setTimeout(() => lookAtEl(el), 500)
                      }}>
                      {c.includes(':') && !c.startsWith('home:') ? 'Open source' : 'Show me'}
                    </button>
                  ))}
                </p>
              )
              return (
                <div key={m.id} className={'msg ' + m.who + (m.working ? ' working' : '') + (m.typed ? ' typing' : '')}>
                  {m.typed && m.who === 'bot' ? (
                    <Typed
                      blocks={m.blocks}
                      onStart={(ms) => { setStatus('talking'); zad.current?.talk(ms) }}
                      onDone={() => typingDone(m)}
                    >
                      {(b, text, i) => renderBlock(b, text, i, false)}
                    </Typed>
                  ) : (
                    m.blocks.map((b, i) => renderBlock(b, b.text, i, true))
                  )}
                  {!m.typed && m.tour && m.id === lastTourId && tourStep >= 0 && (
                    <div className="acts">
                      {m.tour.step < m.tour.total - 1 ? (
                        <>
                          <button type="button" className="mini-btn primary" onClick={() => goTourStep(m.tour!.step + 1)}>Next</button>
                          <button type="button" className="mini-btn" onClick={() => endTour()}>Stop</button>
                        </>
                      ) : (
                        <button type="button" className="mini-btn primary" onClick={() => endTour()}>Finish</button>
                      )}
                    </div>
                  )}
                  {!m.typed && !!m.actions?.length && (
                    <div className="acts">
                      {m.actions.map((a) => (
                        <button key={a.label} type="button" className={'mini-btn' + (a.primary ? ' primary' : '')} onClick={() => runAction(a)}>{a.label}</button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div className="suggest" aria-label="Suggested questions">
            {suggestions.map((q, i) => (
              <button key={ctx + q} type="button" style={{ animationDelay: i * 70 + 'ms' }} onClick={() => ask(q)} disabled={busy}>{q}</button>
            ))}
            {isZad && (
              <span className="play-chips">
                <span className="play-label">Play with Zad:</span>
                <button type="button" className="play-chip" onClick={() => startGame('duel')} disabled={busy}><i aria-hidden="true" />Prism Duel</button>
                <button type="button" className="play-chip" onClick={() => startGame('ttt')} disabled={busy}><i aria-hidden="true" />Tic-tac-toe</button>
                <button type="button" className="play-chip" onClick={() => startGame('echo')} disabled={busy}><i aria-hidden="true" />Shard Echo</button>
              </span>
            )}
          </div>
          <form className="composer" onSubmit={submit}>
            <label className="sr-only" htmlFor="guide-input">{isZad ? 'Ask Zad' : 'Ask the guide'}</label>
            <input ref={inputRef} id="guide-input" type="text" maxLength={500} autoComplete="off" placeholder={isZad ? "Ask Zad about Mayaz's work" : "Ask about Mayaz's work"} value={input} onChange={(e) => { setInput(e.target.value); zad.current?.keystroke() }} onFocus={() => { zad.current?.listening(true); setStatus((s) => (s === 'idle' ? 'listening' : s)) }} onBlur={() => { zad.current?.listening(false); setStatus((s) => (s === 'listening' ? 'idle' : s)) }} />
            <button className="btn btn-primary" type="submit" disabled={busy}>Send</button>
          </form>
          <p className="guide-foot">
            {mode === 'practice' ? 'Practice mode: scripted answers. ' : isZad ? 'Zad only answers from this site and shows you where. ' : 'Answers come only from this site and cite their source. '}
            <a href="/privacy">Privacy</a>
          </p>
        </section>
      )}

      {!isZad && (
        <button ref={fabRef} className="guide-fab" type="button" aria-expanded={open} aria-label={open ? 'Close the guide' : 'Open the guide'} onClick={() => (open ? closeGuide() : openGuide())}>
          <Avatar />
        </button>
      )}
    </div>
    </>
  )
}
