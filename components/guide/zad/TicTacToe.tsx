'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { SHARDS, drawPrism, drawStreak, type Pt } from './prism'
import { describeYourMove, emptyBoard, result, zadMove, type Board, type Who } from './ttt-rules'
import { zad } from './Zad'
import type { GameId } from './ZadGame'

type Record3 = { played: number; wins: number; losses: number; draws: number }
const KEY = 'zad-ttt'
const readRecord = (): Record3 => { try { return { played: 0, wins: 0, losses: 0, draws: 0, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return { played: 0, wins: 0, losses: 0, draws: 0 } } }
const pick = (xs: string[]) => xs[Math.floor(Math.random() * xs.length)]
const chance = (p: number) => Math.random() < p
const reduced = () => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
const NAMES = ['top left', 'top middle', 'top right', 'middle left', 'centre', 'middle right', 'bottom left', 'bottom middle', 'bottom right']

// What Zad says. Written lines, picked by what just happened on the board.
const LINES = {
  startYou: ["You're the gold rings, I'm the prisms. You go first!", 'Your move first. No pressure.', 'Gold rings versus prisms. Go on, start.'],
  startZad: ['My turn to start. Watch closely.', 'I go first this time. Hmm...'],
  youCenter: ['The centre! A classic.', 'Going for the middle, huh?'],
  youCorner: ['A corner. Sneaky.', 'Corners. I respect that.'],
  youEdge: ['An edge? Bold choice.', 'Interesting...'],
  youThreat: ['Two in a row... I see you.', 'Hmm, I see what you are doing.'],
  youFork: ['Wait, two ways to win?! Uh oh.', 'Oh no. That is a fork.'],
  youBlock: ['Hey! I was about to win there!', 'Blocked! Rude.', 'You saw that? Impressive.'],
  zadBlock: ['Not so fast!', 'Nope, I saw that one.', 'Nice try!'],
  zadFork: ['Now I have two ways to win. Your move!', 'Ooh, look at that.'],
  zadCenter: ['The centre is mine.', 'Middle square, please.'],
  zadCorner: ["I'll take this corner.", 'Corner. Classic prism strategy.'],
  zadCasual: ['This one looks nice.', 'Hmm, why not here?'],
  idle: ["Take your time. I'm counting my shards.", 'Thinking hard? Me too.', 'Psst... any empty square will do.'],
  youWin: ['You win! Fair and square.', 'Beaten! I demand a rematch.', 'I did NOT see that coming.'],
  zadWin: ['Three in a row! Prism power.', 'Got you! Another round?', 'Victory! Want a rematch?'],
  draw: ['A draw. Great minds think alike.', "Nobody wins! The cat's game.", 'Stalemate. We are too good.'],
}

type Flight = { from: Pt; to: Pt; t0: number; dur: number; style: typeof SHARDS[number]; hist: Pt[]; spin: number }
type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; col: string; confetti?: boolean; rot?: number }

/** Tic-tac-toe with Zad: a 3x3 board of real buttons, Zad thinking and flying its prisms over, and a running score. */
export default function TicTacToe({ onExit, onSwitch }: { onExit: () => void; onSwitch: (g: GameId) => void }) {
  const [board, setBoard] = useState<Board>(emptyBoard)
  const [turn, setTurn] = useState<Who>('you')
  const [starter, setStarter] = useState<Who>('you')
  const [busy, setBusy] = useState(true) // Zad is thinking or a mark is landing
  const [end, setEnd] = useState<{ winner: Who | 'draw'; line: readonly number[] | null } | null>(null)
  const [score, setScore] = useState({ you: 0, zad: 0, draws: 0 })
  const [caption, setCaption] = useState('Your move')
  const [announce, setAnnounce] = useState('Tic-tac-toe with Zad. You are the gold rings and go first.')
  const [fresh, setFresh] = useState<number | null>(null) // the cell whose mark just landed
  const [focusCell, setFocusCell] = useState(4)

  const boardEl = useRef<HTMLDivElement>(null)
  const cells = useRef<(HTMLButtonElement | null)[]>([])
  const fx = useRef<HTMLCanvasElement>(null)
  const againBtn = useRef<HTMLButtonElement>(null)
  const timers = useRef<number[]>([])
  const boardRef = useRef(board)
  const scoreRef = useRef(score)
  const lastSaid = useRef(0)
  useEffect(() => { boardRef.current = board }, [board])
  useEffect(() => { scoreRef.current = score }, [score])

  const after = useCallback((ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, reduced() ? Math.min(ms, 250) : ms)) }, [])
  /** Zad speaks, but never on top of its last line. */
  const say = useCallback((text: string, force = false) => {
    const now = performance.now()
    if (!force && now - lastSaid.current < 2600) return
    lastSaid.current = now
    zad.current?.gameSay(text, 2400)
  }, [])

  // ---------------------------------------------------------------- effects canvas (flights, sparks, confetti)
  const flights = useRef<Flight[]>([])
  const sparks = useRef<Spark[]>([])
  const raf = useRef(0)
  const loop = useCallback(() => {
    const cv = fx.current
    if (!cv) return
    const c = cv.getContext('2d')!
    const W = cv.clientWidth, H = cv.clientHeight
    let last = performance.now()
    const frame = (now: number) => {
      const dt = Math.min(0.033, Math.max(0, (now - last) / 1000)); last = now
      c.clearRect(0, 0, W, H)
      for (const f of flights.current) {
        const k = Math.min(1, (now - f.t0) / f.dur), e = 1 - Math.pow(1 - k, 3)
        const lift = Math.min(140, Math.hypot(f.to.x - f.from.x, f.to.y - f.from.y) * 0.35)
        const p = { x: f.from.x + (f.to.x - f.from.x) * e, y: f.from.y + (f.to.y - f.from.y) * e - Math.sin(Math.PI * k) * lift }
        const prev = f.hist[f.hist.length - 1] ?? f.from
        const ang = Math.atan2(p.y - prev.y, p.x - prev.x) || 0
        f.hist.push(p); if (f.hist.length > 12) f.hist.shift()
        f.spin += dt * 16
        drawStreak(c, f.hist, p, f.style.col, 1.2)
        drawPrism(c, { ...p, ang, spin: f.spin, k: 1.2 }, f.style)
      }
      flights.current = flights.current.filter((f) => now - f.t0 < f.dur)
      for (const s of sparks.current) {
        s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += (s.confetti ? 60 : 380) * dt
        const a = 1 - s.life / s.max
        c.save(); c.globalAlpha = Math.max(0, a); c.fillStyle = s.col; c.translate(s.x, s.y)
        if (s.confetti) { s.rot = (s.rot ?? 0) + dt * 5; c.rotate(s.rot); c.scale(1, Math.abs(Math.cos(s.rot * 1.7)) * 0.8 + 0.2) }
        c.beginPath(); c.moveTo(0, -s.size); c.lineTo(s.size * 0.6, 0); c.lineTo(0, s.size); c.lineTo(-s.size * 0.6, 0); c.fill(); c.restore()
      }
      sparks.current = sparks.current.filter((s) => s.life < s.max)
      if (flights.current.length || sparks.current.length) raf.current = requestAnimationFrame(frame)
      else { c.clearRect(0, 0, W, H); raf.current = 0 }
    }
    if (!raf.current) raf.current = requestAnimationFrame(frame)
  }, [])
  const burst = useCallback((at: Pt, n: number, cols: string[], speed = 200) => {
    if (reduced()) return
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.6); sparks.current.push({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, life: 0, max: 0.5 + Math.random() * 0.5, size: 2.5 + Math.random() * 2.5, col: cols[i % cols.length] }) }
    loop()
  }, [loop])
  const confetti = useCallback(() => {
    if (reduced()) return
    const cols = ['#38bdf8', '#c084fc', '#f472b6', '#818cf8', '#fbbf24', '#fde68a']
    for (let i = 0; i < 60; i++) sparks.current.push({ x: Math.random() * innerWidth, y: -10 - Math.random() * innerHeight * 0.3, vx: (Math.random() - 0.5) * 60, vy: 120 + Math.random() * 140, life: 0, max: 2.6 + Math.random(), size: 4 + Math.random() * 4, col: cols[i % cols.length], confetti: true })
    loop()
  }, [loop])
  const cellCenter = useCallback((i: number): Pt => { const r = cells.current[i]?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 } }, [])

  // ---------------------------------------------------------------- setup: size the effects layer, place Zad beside the board
  useEffect(() => {
    const engine = zad.current
    if (!engine) return
    const home = (): Pt => {
      const r = boardEl.current!.getBoundingClientRect()
      return innerWidth < 700 ? { x: Math.max(64, r.left + 44), y: r.top - 64 } : { x: Math.max(90, r.left - 110), y: r.top + r.height * 0.32 }
    }
    const size = () => {
      const cv = fx.current; if (!cv) return
      const dpr = Math.min(2, devicePixelRatio || 1)
      cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr)
      cv.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    size()
    engine.enterGame(home())
    const onResize = () => { size(); engine.setGameHome(home()) }
    window.addEventListener('resize', onResize)
    window.visualViewport?.addEventListener('resize', onResize)
    const t = timers.current
    return () => {
      window.removeEventListener('resize', onResize); window.visualViewport?.removeEventListener('resize', onResize)
      t.forEach(clearTimeout); cancelAnimationFrame(raf.current); raf.current = 0
      engine.exitGame()
    }
  }, [])

  // ---------------------------------------------------------------- a new game
  const zadTurnRef = useRef<() => void>(() => {})
  /** The opening: Zad's hello, then whoever starts gets going. Timers only, so it can run from an effect. */
  const kickoff = useCallback((first: Who) => {
    after(700, () => say(pick(first === 'you' ? LINES.startYou : LINES.startZad), true))
    if (first === 'you') after(500, () => setBusy(false))
    else after(1100, () => zadTurnRef.current())
  }, [after, say])
  useEffect(() => { kickoff('you') }, [kickoff])
  /** Play again (from the end panel): the loser of the last toss starts, alternating. */
  const startGame = (first: Who) => {
    timers.current.forEach(clearTimeout); timers.current = []
    setBoard(emptyBoard()); setEnd(null); setFresh(null); setTurn(first); setStarter(first); setBusy(true)
    setCaption(first === 'you' ? 'Your move' : 'Zad goes first')
    setAnnounce(first === 'you' ? 'New game. You go first.' : 'New game. Zad goes first.')
    zad.current?.regrowCrown()
    kickoff(first)
  }

  /** Game over: tally, react, celebrate, and offer another. */
  const finish = useCallback((r: ReturnType<typeof result>) => {
    if (!r) return false
    const winner: Who | 'draw' = r === 'draw' ? 'draw' : r.who
    setEnd({ winner, line: r === 'draw' ? null : r.line }); setBusy(true)
    const s = { ...scoreRef.current }
    if (winner === 'you') s.you++; else if (winner === 'zad') s.zad++; else s.draws++
    setScore(s)
    const rec = readRecord()
    try { localStorage.setItem(KEY, JSON.stringify({ played: rec.played + 1, wins: rec.wins + (winner === 'you' ? 1 : 0), losses: rec.losses + (winner === 'zad' ? 1 : 0), draws: rec.draws + (winner === 'draw' ? 1 : 0) })) } catch { /* private mode */ }
    const engine = zad.current
    engine?.gameThink(false); engine?.gameLook(null)
    engine?.gameReact(winner === 'you' ? 'you-win' : winner === 'zad' ? 'zad-wins' : 'draw')
    if (winner === 'you') confetti()
    if (r !== 'draw') { const a = cellCenter(r.line[0]), z = cellCenter(r.line[2]); burst({ x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 }, 16, winner === 'you' ? ['#fbbf24', '#fde68a'] : ['#c084fc', '#38bdf8', '#f472b6'], 260) }
    setCaption(winner === 'you' ? 'You win!' : winner === 'zad' ? 'Zad wins!' : "It's a draw!")
    setAnnounce(`${winner === 'you' ? 'You win' : winner === 'zad' ? 'Zad wins' : 'Draw'}. Score: you ${s.you}, Zad ${s.zad}, draws ${s.draws}.`)
    after(450, () => say(pick(winner === 'you' ? LINES.youWin : winner === 'zad' ? LINES.zadWin : LINES.draw), true))
    return true
  }, [after, burst, cellCenter, confetti, say])

  // ---------------------------------------------------------------- the visitor plays
  const play = (i: number) => {
    if (turn !== 'you' || busy || end || board[i]) return
    const before = board
    const next = [...board]; next[i] = 'you'
    setBoard(next); setFresh(i); setBusy(true)
    burst(cellCenter(i), 8, ['#fbbf24', '#fde68a', '#f59e0b'], 140)
    setAnnounce(`You placed a ring ${NAMES[i]}.`)
    const why = describeYourMove(before, i)
    const engine = zad.current
    if (why === 'win') engine?.gameReact('you-bullseye')
    else if (why === 'fork' || why === 'threat' || why === 'block') engine?.gameReact(why === 'block' ? 'zad-miss' : 'you-bullseye')
    else engine?.gameReact('you-hit')
    const line = why === 'fork' ? pick(LINES.youFork) : why === 'threat' ? (chance(0.7) ? pick(LINES.youThreat) : null) : why === 'block' ? pick(LINES.youBlock)
      : why === 'center' ? (chance(0.45) ? pick(LINES.youCenter) : null) : why === 'corner' ? (chance(0.3) ? pick(LINES.youCorner) : null) : why === 'edge' ? (chance(0.25) ? pick(LINES.youEdge) : null) : null
    if (line) say(line, why === 'fork' || why === 'block')
    if (finish(result(next))) return
    after(350, () => zadTurnRef.current())
  }

  // ---------------------------------------------------------------- Zad plays: think, aim, fly a prism over, land it
  const zadTurn = useCallback(() => {
    const engine = zad.current
    if (!engine) return
    setTurn('zad'); setBusy(true); setCaption('Zad is thinking…'); setAnnounce('Zad is thinking.')
    engine.gameThink(true)
    const b = boardRef.current
    const lead = scoreRef.current.zad - scoreRef.current.you
    const move = zadMove(b, lead)
    const thinking = 650 + Math.random() * 650 + (move.why === 'fork' ? 400 : 0)
    after(thinking, () => {
      engine.gameThink(false)
      engine.gameAim(() => cellCenter(move.cell))
      after(480, () => {
        const { from, shard } = engine.gameLaunch()
        const to = cellCenter(move.cell)
        const dur = reduced() ? 0 : 520
        if (dur) { flights.current.push({ from, to, t0: performance.now(), dur, style: SHARDS[shard], hist: [], spin: 0 }); loop() }
        after(dur, () => {
          const next = [...boardRef.current]; next[move.cell] = 'zad'
          setBoard(next); setFresh(move.cell)
          burst(to, 10, ['#c084fc', '#38bdf8', '#f472b6'], 160)
          engine.regrowCrown()
          engine.gameReact(move.why === 'win' ? 'zad-bullseye' : move.why === 'block' || move.why === 'fork' ? 'zad-hit' : 'your-turn')
          engine.gameLook(null)
          setAnnounce(`Zad placed a prism ${NAMES[move.cell]}.`)
          const line = move.why === 'block' ? (chance(0.8) ? pick(LINES.zadBlock) : null) : move.why === 'fork' ? pick(LINES.zadFork)
            : move.why === 'center' ? (chance(0.35) ? pick(LINES.zadCenter) : null) : move.why === 'corner' ? (chance(0.25) ? pick(LINES.zadCorner) : null) : move.why === 'casual' ? (chance(0.25) ? pick(LINES.zadCasual) : null) : null
          if (line) say(line, move.why === 'fork')
          if (finish(result(next))) return
          setTurn('you'); setCaption('Your move')
          after(200, () => setBusy(false))
        })
      })
    })
  }, [after, cellCenter, finish, loop, burst, say])
  useEffect(() => { zadTurnRef.current = zadTurn }, [zadTurn])

  // A nudge if the visitor goes quiet on their turn.
  useEffect(() => {
    if (turn !== 'you' || busy || end) return
    const t = window.setTimeout(() => say(pick(LINES.idle)), 9000)
    return () => clearTimeout(t)
  }, [turn, busy, end, say])

  // Zad's eyes follow the square under the visitor's pointer.
  const watch = (i: number | null) => { if (turn === 'you' && !busy && !end) zad.current?.gameLook(i === null ? null : () => cellCenter(i)) }

  // Arrow keys move between squares.
  const onKeyDown = (e: React.KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' ? 3 : e.key === 'ArrowUp' ? -3 : 0
    if (!d) return
    e.preventDefault()
    // Move from the square that actually has focus (fast key repeats can outrun a re-render).
    const cur = Math.max(0, cells.current.findIndex((el) => el === document.activeElement))
    const n = cur + d
    if (n < 0 || n > 8 || (Math.abs(d) === 1 && Math.floor(n / 3) !== Math.floor(cur / 3))) return
    setFocusCell(n); cells.current[n]?.focus()
  }
  useEffect(() => { if (end) after(1300, () => againBtn.current?.focus()); else if (turn === 'you' && !busy) cells.current[focusCell]?.focus({ preventScroll: true }) }, [end, turn, busy, focusCell, after])

  // The winning line, in board percentages.
  const lineCoords = (l: readonly number[]) => { const c = (i: number) => ({ x: (i % 3) * 33.333 + 16.667, y: Math.floor(i / 3) * 33.333 + 16.667 }); const a = c(l[0]), z = c(l[2]); return { x1: a.x, y1: a.y, x2: z.x, y2: z.y } }

  const status = end ? (end.winner === 'you' ? 'you-won' : end.winner === 'zad' ? 'zad-won' : 'drawn') : turn === 'you' && !busy ? 'your-turn' : 'zad-turn'
  return (
    <>
      <canvas ref={fx} className="duel-canvas fx-only" aria-hidden="true" />
      <div className="duel-hud">
        <div className={'duel-side zad' + (turn === 'zad' && !end ? ' turn' : '')}><span className="who">Zad</span><b key={'z' + score.zad}>{score.zad}</b></div>
        <div className="duel-mid">Draws {score.draws}</div>
        <div className={'duel-side you' + (turn === 'you' && !end ? ' turn' : '')}><b key={'y' + score.you}>{score.you}</b><span className="who">You</span></div>
      </div>
      {caption && <p className="duel-caption" key={caption}>{caption}</p>}

      <div className={'ttt ' + status} ref={boardEl}>
        <div className="ttt-grid" role="group" aria-label="Tic-tac-toe board" onKeyDown={onKeyDown}>
          {board.map((c, i) => (
            <button
              key={i}
              ref={(el) => { cells.current[i] = el }}
              type="button"
              className={'ttt-cell' + (c ? ' ' + c : '') + (fresh === i ? ' fresh' : '') + (end?.line?.includes(i) ? ' won' : '')}
              tabIndex={i === focusCell ? 0 : -1}
              aria-label={`${NAMES[i]}, ${c === 'you' ? 'your ring' : c === 'zad' ? "Zad's prism" : 'empty'}`}
              aria-disabled={Boolean(c) || turn !== 'you' || busy || Boolean(end)}
              onClick={() => { setFocusCell(i); play(i) }}
              onPointerEnter={() => watch(i)}
              onPointerLeave={() => watch(null)}
              onFocus={() => setFocusCell(i)}
            >
              {c === 'you' && (
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  <defs><linearGradient id={'g' + i} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fde68a" /><stop offset="0.5" stopColor="#fbbf24" /><stop offset="1" stopColor="#d97706" /></linearGradient></defs>
                  <circle className="ring" cx="50" cy="50" r="28" stroke={`url(#g${i})`} />
                  <circle className="ring-glint" cx="50" cy="50" r="28" />
                </svg>
              )}
              {c === 'zad' && (
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  <polygon className="shard a" points="50,14 57,50 50,86 43,50" transform="rotate(45 50 50)" />
                  <polygon className="shard b" points="50,14 57,50 50,86 43,50" transform="rotate(-45 50 50)" />
                  <polygon className="facet a" points="50,14 50,86 43,50" transform="rotate(45 50 50)" />
                  <polygon className="facet b" points="50,14 50,86 43,50" transform="rotate(-45 50 50)" />
                </svg>
              )}
              {!c && <svg className="ghost" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="28" /></svg>}
            </button>
          ))}
          {end?.line && (
            <svg className={'ttt-line ' + end.winner} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <line {...lineCoords(end.line)} pathLength={100} />
            </svg>
          )}
        </div>
        {end && (
          <div className="ttt-end" role="group" aria-label="Game over">
            <p className="ttt-end-title">{end.winner === 'you' ? 'You win!' : end.winner === 'zad' ? 'Zad wins!' : "It's a draw!"}</p>
            <div className="duel-actions">
              <button ref={againBtn} type="button" className="btn btn-primary" onClick={() => startGame(starter === 'you' ? 'zad' : 'you')}>Play again</button>
              <button type="button" className="btn btn-outline" onClick={() => onSwitch('echo')}>Shard Echo</button>
              <button type="button" className="duel-link" onClick={onExit}>Back to the site</button>
            </div>
          </div>
        )}
      </div>
      <p className="sr-only" aria-live="polite">{announce}</p>
    </>
  )
}

