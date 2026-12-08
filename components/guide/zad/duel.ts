// Prism Duel: the game itself. Zad and the visitor take turns firing prisms at
// a standing board, Zad first. Framework-free: it draws on its own full-screen
// canvas, drives Zad through the engine's game hooks, and reports what the
// scoreboard should show through `onView`. Rules live in ./duel-rules.

import type { ZadEngine } from './engine'
import { GOLD, SHARDS, drawPrism, drawStreak, drawTarget, type Facets, type Pt } from './prism'
import { MAX_SUDDEN_DEATH, POINTS, RINGS, SHOTS_EACH, along, boardOffset, flightTime, launchVelocity, outcome, roundOf, scoreShot, shooter, zadAimError, type Hit, type Outcome, type Player } from './duel-rules'

export type DuelRecord = { played: number; wins: number; losses: number; draws: number; best: number }
export type DuelView = {
  phase: 'intro' | 'zad' | 'you' | 'flying' | 'between' | 'result'
  round: number
  suddenDeath: boolean
  scores: Record<Player, number>
  /** Prisms each side has left to fire in this stage (three, or one in sudden death). */
  left: Record<Player, number>
  /** How many each side has in this stage, for the pips. */
  of: number
  caption: string
  banner: { text: string; sub?: string; id: number } | null
  result: { winner: Outcome; scores: Record<Player, number>; record: DuelRecord; newBest: boolean } | null
  /** For screen readers. */
  announce: string
}

type Proj = { who: Player; from: Pt; v: Pt; t0: number; pos: Pt; prev: Pt; ang: number; spin: number; hist: Pt[]; style: Facets; alpha: number; resolved: boolean; gone: boolean }
type Lodged = { dy: number; ang: number; style: Facets; born: number }
type Particle = { kind: 'spark' | 'ring' | 'text' | 'confetti'; x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; col: string; text?: string; rot?: number; vr?: number }

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const easeOutElastic = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1)
const COLS = ['#38bdf8', '#c084fc', '#f472b6', '#818cf8', '#f0abfc']
const GOLDS = ['#fbbf24', '#fde68a', '#f59e0b']
const SQUASH = 0.42 // the board stands side-on, turned towards the shooters
const RECORD_KEY = 'zad-duel'
const LABEL: Record<Hit, string> = { bullseye: 'Bullseye!', ring: 'Nice!', outer: 'Clipped it', miss: 'Miss!' }
const pick = (xs: string[]) => xs[Math.floor(Math.random() * xs.length)]
// What Zad says during a duel. Written lines, picked by what just happened.
const LINES = {
  start: ['Three prisms each. Try to keep up!', "My prisms against yours. Ready?", "I've been practising. Just so you know."],
  zadBull: ['Did you see that?!', 'Bullseye! Too easy.', 'Prism perfect.'],
  zadHit: ['Not bad, not bad.', 'Close enough to count!', 'Points are points.'],
  zadMiss: ['The board moved. Definitely.', 'That was a warm-up shot.', "Oops. Pretend you didn't see that."],
  youBull: ['Whoa! Lucky, or skilled?', 'Okay, that was impressive.', "Hey! That's my move!"],
  youHit: ['Nice shot!', 'Good aim!', 'On the board!'],
  youShort: ['Pull back further next time.', 'Almost! It needs more power.'],
  youHigh: ['Too high! A bit less power.', 'Over the top! Try a flatter shot.'],
  youLow: ['A little low. Aim higher.', 'Just under! Lift it a touch.'],
  sudden: ['Sudden death! No pressure.', 'Tied! One shot each. Gulp.'],
  zadWins: ['Good game! Rematch?', 'Victory! The crown stays with me.'],
  youWin: ['You win! I demand a rematch.', 'Beaten fair and square. Well played!'],
  draw: ['A draw! Great minds.', 'Perfectly matched. Again?'],
}

export function readRecord(): DuelRecord {
  try { return { played: 0, wins: 0, losses: 0, draws: 0, best: 0, ...JSON.parse(localStorage.getItem(RECORD_KEY) ?? '{}') } } catch { return { played: 0, wins: 0, losses: 0, draws: 0, best: 0 } }
}

export class PrismDuel {
  private c: CanvasRenderingContext2D
  private raf = 0
  private last = performance.now()
  private timers: number[] = []
  private destroyed = false
  private reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  private coarse = matchMedia('(pointer: coarse)').matches

  // Layout (recomputed on resize)
  private W = innerWidth
  private H = innerHeight
  private small = innerWidth < 700
  private size = 1
  private g = 1000
  private boardHome: Pt = { x: 0, y: 0 }
  private zadHome: Pt = { x: 0, y: 0 }
  private launcher: Pt = { x: 0, y: 0 }
  private r = 54
  private maxPull = 150
  private speedK = 6

  // Game state
  private scores: Record<Player, number> = { zad: 0, you: 0 }
  private fired = 0
  private roundStart = performance.now()
  private boardIn = performance.now()
  private boardWobble = 0
  private boardFlash = 0
  private lodged: Lodged[] = []
  private projs: Proj[] = []
  private parts: Particle[] = []
  private view: DuelView
  private bannerId = 0

  // Visitor's slingshot
  private aiming = false
  private dragFrom: Pt | null = null
  private pull: Pt = { x: 0, y: 0 }
  private kbAim = { angle: -38, power: 0.72, used: false }
  private launcherReady = 0 // when the gold prism popped in
  private snapAt = 0 // when the visitor let go: the band snaps forward and quivers
  private wiggleAt = 0 // a click without a pull: the prism wiggles to show it needs dragging

  constructor(private canvas: HTMLCanvasElement, private engine: ZadEngine, private onView: (v: DuelView) => void) {
    this.c = canvas.getContext('2d')!
    this.view = { phase: 'intro', round: 1, suddenDeath: false, scores: { ...this.scores }, left: { zad: SHOTS_EACH, you: SHOTS_EACH }, of: SHOTS_EACH, caption: '', banner: null, result: null, announce: '' }
    this.layout()
    canvas.addEventListener('pointerdown', this.down)
    canvas.addEventListener('pointermove', this.move)
    canvas.addEventListener('pointerup', this.up)
    canvas.addEventListener('pointercancel', this.cancel)
    window.addEventListener('resize', this.onResize)
    window.visualViewport?.addEventListener('resize', this.onResize)
    this.raf = requestAnimationFrame(this.frame)
  }

  // ---------------------------------------------------------------- lifecycle
  start() {
    this.engine.enterGame(this.zadHome)
    this.boardIn = performance.now(); this.roundStart = performance.now()
    this.set({ phase: 'intro', caption: '', announce: 'Prism Duel. Three prisms each, and Zad goes first.' })
    this.banner('Prism Duel', 'Three prisms each. Zad goes first.')
    this.after(900, () => this.engine.gameSay(pick(LINES.start), 2400))
    this.after(1900, () => this.next())
  }
  rematch() {
    this.clearTimers()
    this.scores = { zad: 0, you: 0 }; this.fired = 0; this.lodged = []; this.projs = []
    this.engine.regrowCrown()
    this.boardIn = performance.now(); this.roundStart = performance.now()
    this.set({ phase: 'intro', round: 1, suddenDeath: false, scores: { ...this.scores }, left: { zad: SHOTS_EACH, you: SHOTS_EACH }, of: SHOTS_EACH, result: null, caption: '', announce: 'Rematch. Zad goes first.' })
    this.banner('Rematch!', 'Zad goes first again.')
    this.after(1700, () => this.next())
  }
  destroy() {
    this.destroyed = true
    cancelAnimationFrame(this.raf)
    this.clearTimers()
    this.canvas.removeEventListener('pointerdown', this.down)
    this.canvas.removeEventListener('pointermove', this.move)
    this.canvas.removeEventListener('pointerup', this.up)
    this.canvas.removeEventListener('pointercancel', this.cancel)
    window.removeEventListener('resize', this.onResize)
    window.visualViewport?.removeEventListener('resize', this.onResize)
    this.engine.exitGame()
  }

  private after(ms: number, f: () => void) { const id = window.setTimeout(() => { if (!this.destroyed) f() }, this.reduce ? Math.min(ms, 700) : ms); this.timers.push(id) }
  private clearTimers() { this.timers.forEach(clearTimeout); this.timers = [] }
  private set(p: Partial<DuelView>) { this.view = { ...this.view, ...p }; this.onView(this.view) }
  private banner(text: string, sub?: string) { this.set({ banner: { text, sub, id: ++this.bannerId } }) }

  private onResize = () => { this.layout(); this.engine.setGameHome(this.zadHome) }
  private layout() {
    const dpr = Math.min(2, devicePixelRatio || 1)
    // The canvas fills exactly what is visible (on phones the browser's own
    // toolbars can cover part of the full screen height).
    const box = this.canvas.getBoundingClientRect()
    this.W = box.width || innerWidth; this.H = box.height || innerHeight; this.small = this.W < 700
    this.canvas.width = Math.round(this.W * dpr); this.canvas.height = Math.round(this.H * dpr)
    this.c.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.size = this.small ? 0.72 : 1
    this.g = this.H * 2.6 // strong gravity: quick, snappy arcs
    this.r = this.small ? 40 : 54
    this.maxPull = this.small ? 105 : 150
    this.boardHome = { x: this.W * (this.small ? 0.76 : 0.78), y: this.H * (this.small ? 0.4 : 0.42) }
    this.zadHome = { x: this.W * (this.small ? 0.2 : 0.17), y: this.H * (this.small ? 0.66 : 0.66) }
    // The slingshot sits comfortably above the bottom edge, clear of the browser's toolbar.
    this.launcher = { x: this.W * (this.small ? 0.5 : 0.42), y: Math.max(this.H * 0.68, this.H - (this.small ? 118 : 140)) }
    // Full pull is about 40% more than a comfortable shot at the board needs.
    const T = 0.62, v = launchVelocity(this.launcher, this.boardHome, T, this.g)
    this.speedK = (Math.hypot(v.x, v.y) * 1.4) / this.maxPull
  }

  // ---------------------------------------------------------------- flow
  private board(now = performance.now()): Pt {
    const o = boardOffset(this.view.round, (now - this.roundStart) / 1000, this.size, this.reduce)
    return { x: this.boardHome.x + o.x, y: this.boardHome.y + o.y }
  }

  /** Whose turn is next, a new round, sudden death, or the end. */
  private next() {
    const done = outcome(this.scores, this.fired)
    if (done) return this.finish(done)
    const regular = SHOTS_EACH * 2
    const i = this.fired
    const round = roundOf(i)
    const sudden = i >= regular
    if (i % 2 === 0 && i > 0) {
      // A new round (or sudden-death round) starts with a banner.
      this.roundStart = performance.now()
      const left = sudden ? { zad: 1, you: 1 } : this.view.left
      if (sudden) {
        const n = (i - regular) / 2 + 1
        this.set({ round, suddenDeath: true, left, of: 1, phase: 'between' })
        this.banner(n === 1 ? 'Sudden death!' : 'Still level!', n === MAX_SUDDEN_DEATH ? 'Last chance. One prism each.' : 'One prism each. Highest wins.')
        if (n === 1) this.after(700, () => this.engine.gameSay(pick(LINES.sudden), 2200))
      } else {
        this.set({ round, phase: 'between' })
        this.banner(`Round ${round}`, round === SHOTS_EACH ? 'Last round. The board moves faster.' : 'The board moves a little more.')
      }
      this.after(1300, () => this.turn())
      return
    }
    this.turn()
  }

  private turn() {
    if (shooter(this.fired) === 'zad') this.zadTurn()
    else this.yourTurn()
  }

  private zadTurn() {
    this.set({ phase: 'zad', caption: 'Zad is aiming…', announce: 'Zad is aiming.' })
    this.engine.gameAim(() => this.board())
    this.after(1000, () => {
      const { from, shard } = this.engine.gameLaunch()
      // Zad works out where the board will be when the prism arrives, then
      // misses by its aiming error (bigger when it is ahead).
      const err = zadAimError(this.scores.zad - this.scores.you, this.r)
      let T = flightTime(from, this.board(), this.size)
      let aim = this.board(performance.now() + T * 1000)
      T = flightTime(from, aim, this.size)
      aim = this.board(performance.now() + T * 1000)
      const v = launchVelocity(from, { x: aim.x, y: aim.y + err }, T, this.g)
      const style = { ...SHARDS[shard] }
      const p = this.fire('zad', from, v, style)
      this.engine.gameLook(() => p.pos)
    })
  }

  private yourTurn() {
    this.launcherReady = performance.now()
    this.kbAim.used = false
    // Keyboard aim starts near the board but a little short, so it still needs adjusting.
    const T = 0.95, B = this.board(), L = this.launcher, k = this.speedK * T - 0.5
    const ideal = { x: (B.x - L.x) / k, y: (B.y - L.y - 0.5 * this.g * T * T) / k }
    this.kbAim.angle = clamp((Math.atan2(ideal.y, ideal.x) * 180) / Math.PI - 4, -85, 5)
    this.kbAim.power = clamp((Math.hypot(ideal.x, ideal.y) / this.maxPull) * 0.88, 0.2, 1)
    const first = readRecord().played === 0 && this.fired === 1
    const how = this.coarse ? 'Drag back anywhere and let go' : 'Pull the gold prism back and let go, or use the arrow keys and Space'
    this.set({ phase: 'you', caption: first ? how : 'Your turn', announce: 'Your turn. ' + (this.coarse ? 'Drag back and release to fire.' : 'Drag back and release, or aim with the arrow keys and press Space.') })
    this.engine.gameReact('your-turn')
    this.engine.gameLook(() => this.slingPoint())
  }

  private fire(who: Player, from: Pt, v: Pt, style: Facets): Proj {
    const p: Proj = { who, from, v, t0: performance.now(), pos: { ...from }, prev: { ...from }, ang: Math.atan2(v.y, v.x), spin: 0, hist: [], style, alpha: 1, resolved: false, gone: false }
    this.projs.push(p)
    this.set({ phase: 'flying', caption: who === 'zad' ? 'Zad fires!' : 'Away it goes!' })
    return p
  }

  /** A shot crossed the board (or missed it entirely). */
  private resolve(p: Proj, offset: number | null, missedBy?: number) {
    p.resolved = true
    const { hit, points } = offset === null ? { hit: 'miss' as Hit, points: 0 } : scoreShot(offset, this.r)
    const b = this.board()
    if (hit !== 'miss' && offset !== null) {
      // The prism sticks in the board where it crossed.
      p.gone = true
      this.lodged.push({ dy: offset, ang: p.ang, style: p.style, born: performance.now() })
      this.boardWobble = hit === 'bullseye' ? 1 : 0.6
      this.boardFlash = 1
      const at = { x: b.x, y: b.y + offset }
      this.burst(at, hit === 'bullseye' ? 22 : 10, hit === 'bullseye' ? 260 : 160, p.who === 'you' ? GOLDS : COLS)
      this.parts.push({ kind: 'ring', x: at.x, y: at.y, vx: 0, vy: 0, life: 0, max: 0.6, size: 6, col: p.who === 'you' ? '#fbbf24' : '#f0abfc' })
      if (hit === 'bullseye') this.parts.push({ kind: 'ring', x: b.x, y: b.y, vx: 0, vy: 0, life: 0, max: 0.85, size: this.r * 0.5, col: '#38bdf8' })
    } else this.boardWobble = 0.35
    this.scores[p.who] += points
    this.fired++
    const left = { ...this.view.left, [p.who]: Math.max(0, this.view.left[p.who] - 1) }
    const dark = document.documentElement.getAttribute('data-theme') === 'dark'
    const col = p.who === 'you' ? (dark ? '#fcd34d' : '#b45309') : (dark ? '#f0abfc' : '#9333ea')
    this.text(points ? `+${points} ${LABEL[hit]}` : LABEL.miss, b.x, b.y - this.r - 26, hit === 'miss' ? (dark ? '#94a3b8' : '#64748b') : col, hit === 'bullseye' ? 22 : 18)
    const name = p.who === 'zad' ? 'Zad' : 'You'
    this.set({ phase: 'between', scores: { ...this.scores }, left, caption: '', announce: `${name} ${hit === 'miss' ? 'missed' : `scored ${points}`}. Zad ${this.scores.zad}, you ${this.scores.you}.` })
    this.engine.gameLook(() => this.board())
    const react = p.who === 'zad'
      ? (hit === 'bullseye' ? 'zad-bullseye' : hit === 'miss' ? 'zad-miss' : 'zad-hit')
      : (hit === 'bullseye' ? 'you-bullseye' : hit === 'miss' ? 'you-miss' : 'you-hit')
    this.engine.gameReact(react)
    // Now and then Zad says something; after your misses, a useful tip.
    let line: string | null = null
    if (p.who === 'zad') line = hit === 'bullseye' ? (Math.random() < 0.7 ? pick(LINES.zadBull) : null) : hit === 'miss' ? (Math.random() < 0.7 ? pick(LINES.zadMiss) : null) : Math.random() < 0.3 ? pick(LINES.zadHit) : null
    else if (hit === 'bullseye') line = Math.random() < 0.85 ? pick(LINES.youBull) : null
    else if (hit === 'miss') line = pick(missedBy === undefined ? LINES.youShort : missedBy < 0 ? LINES.youHigh : LINES.youLow)
    else line = Math.random() < 0.4 ? pick(LINES.youHit) : null
    if (line) this.after(350, () => this.engine.gameSay(line!, 2300))
    this.after(1250, () => this.next())
  }

  private finish(winner: Outcome) {
    const prev = readRecord()
    const record: DuelRecord = { played: prev.played + 1, wins: prev.wins + (winner === 'you' ? 1 : 0), losses: prev.losses + (winner === 'zad' ? 1 : 0), draws: prev.draws + (winner === 'draw' ? 1 : 0), best: Math.max(prev.best, this.scores.you) }
    const newBest = this.scores.you > prev.best && this.scores.you > 0
    try { localStorage.setItem(RECORD_KEY, JSON.stringify(record)) } catch { /* private mode */ }
    this.engine.gameReact(winner === 'you' ? 'you-win' : winner === 'zad' ? 'zad-wins' : 'draw')
    this.engine.gameLook(null)
    if (winner === 'you') this.confetti()
    this.after(500, () => this.engine.gameSay(pick(winner === 'you' ? LINES.youWin : winner === 'zad' ? LINES.zadWins : LINES.draw), 3000))
    const title = winner === 'you' ? 'You win!' : winner === 'zad' ? 'Zad wins!' : "It's a draw!"
    this.set({ phase: 'between', caption: '', announce: `${title} Final score: you ${this.scores.you}, Zad ${this.scores.zad}.` })
    this.after(1100, () => this.set({ phase: 'result', result: { winner, scores: { ...this.scores }, record, newBest } }))
  }

  // ---------------------------------------------------------------- visitor input
  /** Where the gold prism sits: at the launcher, or pulled back while aiming. */
  private slingPoint(): Pt {
    return { x: this.launcher.x - this.pull.x * 0.5, y: this.launcher.y - this.pull.y * 0.5 }
  }
  private canShoot() { return this.view.phase === 'you' && !this.projs.some((p) => p.who === 'you' && !p.resolved) }
  private down = (e: PointerEvent) => {
    if (!this.canShoot()) return
    e.preventDefault()
    try { this.canvas.setPointerCapture(e.pointerId) } catch { /* not a live pointer: carry on without capture */ }
    this.aiming = true; this.dragFrom = { x: e.clientX, y: e.clientY }; this.pull = { x: 0, y: 0 }
  }
  private move = (e: PointerEvent) => {
    if (!this.aiming || !this.dragFrom) return
    let dx = this.dragFrom.x - e.clientX, dy = this.dragFrom.y - e.clientY
    const len = Math.hypot(dx, dy)
    if (len > this.maxPull) { dx *= this.maxPull / len; dy *= this.maxPull / len }
    this.pull = { x: dx, y: dy }
  }
  private up = (e: PointerEvent) => {
    if (!this.aiming) return
    if (this.canvas.hasPointerCapture(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId)
    this.aiming = false
    if (Math.hypot(this.pull.x, this.pull.y) < 16) {
      // A click or tap, not a pull: show how it works instead of doing nothing.
      this.pull = { x: 0, y: 0 }
      this.wiggleAt = performance.now()
      this.set({ caption: this.coarse ? 'Drag back from anywhere, then let go to fire' : 'Drag back, then let go to fire' })
      return
    }
    this.shoot()
  }
  private cancel = () => { this.aiming = false; this.pull = { x: 0, y: 0 } }
  /** Keyboard play: arrows aim (angle and power), Space or Enter fires. Returns whether the key was used. */
  key(e: KeyboardEvent): boolean {
    if (!this.canShoot()) return false
    const k = this.kbAim
    if (e.key === 'ArrowLeft') k.angle -= 2
    else if (e.key === 'ArrowRight') k.angle += 2
    else if (e.key === 'ArrowUp') k.power += 0.03
    else if (e.key === 'ArrowDown') k.power -= 0.03
    else if (e.key === ' ' || e.key === 'Enter') { if (!k.used) this.kbPull(); this.shoot(); return true }
    else return false
    k.angle = clamp(k.angle, -85, 5); k.power = clamp(k.power, 0.2, 1); k.used = true
    this.kbPull()
    return true
  }
  private kbPull() { const a = (this.kbAim.angle * Math.PI) / 180, m = this.kbAim.power * this.maxPull; this.pull = { x: Math.cos(a) * m, y: Math.sin(a) * m } }
  private shoot() {
    const v = { x: this.pull.x * this.speedK, y: this.pull.y * this.speedK }
    const from = this.slingPoint()
    this.pull = { x: 0, y: 0 }
    // Instant feedback: the band snaps and a burst of gold marks the release.
    this.snapAt = performance.now()
    this.burst(from, 10, 170, GOLDS)
    this.parts.push({ kind: 'ring', x: from.x, y: from.y, vx: 0, vy: 0, life: 0, max: 0.35, size: 6, col: '#fbbf24' })
    const p = this.fire('you', from, v, GOLD)
    this.engine.gameLook(() => p.pos)
  }

  // ---------------------------------------------------------------- effects
  private burst(at: Pt, n: number, speed: number, cols: string[]) {
    if (this.reduce) n = Math.min(n, 6)
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(speed * 0.4, speed)
      this.parts.push({ kind: 'spark', x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, life: 0, max: rand(0.5, 1.1), size: rand(2.5, 5), col: cols[i % cols.length] })
    }
  }
  private text(text: string, x: number, y: number, col: string, size: number) {
    this.parts.push({ kind: 'text', x, y, vx: 0, vy: -36, life: 0, max: 1.6, size: this.small ? size - 3 : size, col, text })
  }
  private confetti() {
    if (this.reduce) return
    for (let i = 0; i < 70; i++) this.parts.push({ kind: 'confetti', x: rand(0, this.W), y: rand(-this.H * 0.4, -10), vx: rand(-40, 40), vy: rand(120, 260), life: 0, max: rand(2.4, 3.6), size: rand(4, 8), col: [...COLS, ...GOLDS][i % 8], rot: rand(0, 6), vr: rand(-6, 6) })
  }

  // ---------------------------------------------------------------- loop
  private frame = (now: number) => {
    if (this.destroyed) return
    const dt = clamp((now - this.last) / 1000, 0, 0.033); this.last = now
    this.update(now, dt)
    this.draw(now)
    this.raf = requestAnimationFrame(this.frame)
  }

  private update(now: number, dt: number) {
    this.boardWobble = Math.max(0, this.boardWobble - dt * 1.4)
    this.boardFlash = Math.max(0, this.boardFlash - dt * 2.5)
    const b = this.board(now)
    for (const p of this.projs) {
      if (p.gone) continue
      const t = (now - p.t0) / 1000
      p.prev = p.pos
      p.pos = along(p.from, p.v, this.g, t)
      const vy = p.v.y + this.g * t
      p.ang = Math.atan2(vy, p.v.x)
      p.spin += dt * 16
      p.hist.push({ ...p.pos }); if (p.hist.length > 14) p.hist.shift()
      if (!this.reduce && Math.random() < 0.3) this.parts.push({ kind: 'spark', x: p.pos.x, y: p.pos.y, vx: rand(-40, 40), vy: rand(-60, 10), life: 0, max: rand(0.35, 0.6), size: rand(1.4, 2.4), col: Math.random() < 0.5 ? p.style.col : '#f0abfc' })
      if (!p.resolved) {
        // Crossing the board's plane: score by how far from the centre it passed.
        const crossed = (p.prev.x - b.x) * (p.pos.x - b.x) <= 0 && p.prev.x !== p.pos.x
        if (crossed) {
          const f = (b.x - p.prev.x) / (p.pos.x - p.prev.x)
          const yc = p.prev.y + (p.pos.y - p.prev.y) * f
          const off = yc - b.y
          if (Math.abs(off) <= this.r * RINGS.outer) { p.pos = { x: b.x, y: yc }; this.resolve(p, off) }
          else this.resolve(p, null, off) // flew past above or below; keeps going
        } else if (p.pos.y > this.H + 80 || p.pos.x < -80 || p.pos.x > this.W + 80 || t > 3.5) this.resolve(p, null) // fell short or flew off
      }
      // Missed prisms fade once they leave the board behind.
      if (p.resolved && !p.gone) { p.alpha -= dt * 1.6; if (p.alpha <= 0 || p.pos.y > this.H + 100) p.gone = true }
    }
    this.projs = this.projs.filter((p) => !p.gone)
    for (const q of this.parts) {
      q.life += dt; q.x += q.vx * dt; q.y += q.vy * dt
      if (q.kind === 'spark') q.vy += 380 * dt
      if (q.kind === 'confetti') { q.vx += Math.sin(q.life * 3 + q.size) * 20 * dt; q.rot = (q.rot ?? 0) + (q.vr ?? 0) * dt }
    }
    this.parts = this.parts.filter((q) => q.life < q.max)
    if (this.parts.length > 400) this.parts.splice(0, this.parts.length - 400)
  }

  private draw(now: number) {
    const c = this.c, dark = document.documentElement.getAttribute('data-theme') === 'dark'
    c.clearRect(0, 0, this.W, this.H)
    const b = this.board(now)
    const k = this.small ? 1.05 : 1.3 // prism size: canvas units to px

    // The board drops in with a bounce, wobbles when hit and flashes on a bullseye.
    const drop = this.reduce ? 1 : easeOutElastic(clamp((now - this.boardIn) / 700, 0, 1))
    c.save()
    c.translate(b.x + Math.sin(now / 45) * this.boardWobble * 5, b.y - (1 - drop) * 120)
    c.rotate(Math.sin(now / 70) * this.boardWobble * 0.12)
    c.scale(drop, drop)
    // A little stand under it, so it reads as a board.
    c.strokeStyle = dark ? 'rgba(148,163,184,.45)' : 'rgba(100,116,139,.45)'; c.lineWidth = 3; c.lineCap = 'round'
    c.beginPath(); c.moveTo(0, this.r * 0.9); c.lineTo(-this.r * 0.32, this.r * 1.45); c.moveTo(0, this.r * 0.9); c.lineTo(this.r * 0.28, this.r * 1.45); c.stroke()
    drawTarget(c, this.r, dark, now, SQUASH, [RINGS.ring, RINGS.bullseye])
    if (this.boardFlash > 0) { c.globalAlpha = this.boardFlash * 0.5; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, this.r * SQUASH, this.r, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1 }
    // Prisms stuck in the board: tip in, tail towards where they came from.
    for (const l of this.lodged) {
      const pop = clamp((now - l.born) / 160, 0, 1)
      drawPrism(c, { x: -Math.cos(l.ang) * 8 * k, y: l.dy - Math.sin(l.ang) * 8 * k, ang: l.ang, spin: 0.6, k: k * (0.9 + 0.1 * pop), glow: 2 }, l.style)
    }
    c.restore()

    // The visitor's launcher: two posts with an elastic band and the gold prism.
    const yourTurn = this.view.phase === 'you'
    const snapping = now - this.snapAt < 320
    if (yourTurn || this.aiming || snapping) {
      const wig = now - this.wiggleAt < 600 ? Math.sin((now - this.wiggleAt) / 30) * 7 * (1 - (now - this.wiggleAt) / 600) : 0
      // Just after release: the band quivers back to rest and the prism is already away.
      const released = snapping && !yourTurn && !this.aiming, sk = (now - this.snapAt) / 320
      const L = this.launcher, sp0 = released ? { x: L.x, y: L.y + Math.sin((now - this.snapAt) / 16) * 7 * (1 - sk) } : this.slingPoint(), sp = { x: sp0.x + wig, y: sp0.y + Math.abs(wig) * 0.6 }, pop = this.reduce ? 1 : easeOutElastic(clamp((now - this.launcherReady) / 500, 0, 1))
      const postA = { x: L.x - 16, y: L.y + 4 }, postB = { x: L.x + 16, y: L.y + 4 }
      c.save()
      c.strokeStyle = dark ? 'rgba(251,191,36,.55)' : 'rgba(180,83,9,.5)'; c.lineWidth = 3; c.lineCap = 'round'
      c.beginPath(); c.moveTo(postA.x, postA.y + 22); c.lineTo(postA.x, postA.y); c.moveTo(postB.x, postB.y + 22); c.lineTo(postB.x, postB.y); c.stroke()
      c.lineWidth = 2; c.strokeStyle = dark ? 'rgba(253,230,138,.8)' : 'rgba(217,119,6,.75)'
      c.beginPath(); c.moveTo(postA.x, postA.y); c.lineTo(sp.x, sp.y); c.lineTo(postB.x, postB.y); c.stroke()
      // A soft pulse around the prism while it waits.
      if (!this.aiming && !this.kbAim.used && !released) {
        const pulse = (now / 900) % 1
        c.globalAlpha = (1 - pulse) * 0.5; c.strokeStyle = '#fbbf24'; c.lineWidth = 2
        c.beginPath(); c.arc(L.x, L.y, 14 + pulse * 22, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1
      }
      c.restore()
      const aimAng = Math.hypot(this.pull.x, this.pull.y) > 4 ? Math.atan2(this.pull.y, this.pull.x) : -Math.PI / 2 + Math.sin(now / 600) * 0.15
      if (!released) drawPrism(c, { x: sp.x, y: sp.y, ang: aimAng, spin: this.aiming ? 0.3 : now / 700, k: k * pop, glow: 10 }, GOLD)
      // The first part of the path, so aiming takes skill but is never blind.
      if (Math.hypot(this.pull.x, this.pull.y) > 12) {
        const v = { x: this.pull.x * this.speedK, y: this.pull.y * this.speedK }
        c.save()
        for (let i = 1; i <= 9; i++) {
          const q = along(sp, v, this.g, i * 0.022)
          c.globalAlpha = 0.85 * (1 - i / 10); c.fillStyle = i % 2 ? '#fbbf24' : '#f0abfc'
          c.beginPath(); c.arc(q.x, q.y, 3.2 - i * 0.18, 0, Math.PI * 2); c.fill()
        }
        c.restore()
      }
    }

    // Prisms in flight.
    for (const p of this.projs) {
      drawStreak(c, p.hist, p.pos, p.style.col, k, p.alpha)
      drawPrism(c, { x: p.pos.x, y: p.pos.y, ang: p.ang, spin: p.spin, k, alpha: p.alpha }, p.style)
    }

    // Sparks, rings, words and confetti.
    for (const q of this.parts) {
      const f = 1 - q.life / q.max
      c.save()
      if (q.kind === 'spark') {
        c.globalAlpha = f; c.fillStyle = q.col
        c.beginPath(); c.moveTo(q.x, q.y - q.size); c.lineTo(q.x + q.size * 0.6, q.y); c.lineTo(q.x, q.y + q.size); c.lineTo(q.x - q.size * 0.6, q.y); c.fill()
      } else if (q.kind === 'ring') {
        c.globalAlpha = f * 0.9; c.strokeStyle = q.col; c.lineWidth = 2.5 * f + 0.5
        c.beginPath(); c.arc(q.x, q.y, q.size + (1 - f) * 50, 0, Math.PI * 2); c.stroke()
      } else if (q.kind === 'confetti') {
        c.globalAlpha = Math.min(1, f * 2); c.fillStyle = q.col; c.translate(q.x, q.y); c.rotate(q.rot ?? 0); c.scale(1, Math.abs(Math.cos((q.rot ?? 0) * 1.7)) * 0.8 + 0.2)
        c.beginPath(); c.moveTo(0, -q.size); c.lineTo(q.size * 0.55, 0); c.lineTo(0, q.size); c.lineTo(-q.size * 0.55, 0); c.fill()
      } else {
        c.font = `800 ${q.size}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'
        const half = c.measureText(q.text ?? '').width / 2 + 10
        const pop = Math.min(1, q.life / 0.18), sc = 0.6 + 0.4 * (1 + 2.4 * Math.pow(pop - 1, 3) + 1.4 * Math.pow(pop - 1, 2))
        c.translate(clamp(q.x, half, this.W - half), q.y); c.scale(sc, sc); c.globalAlpha = Math.min(1, f * 1.6)
        c.lineWidth = 4; c.strokeStyle = dark ? 'rgba(9,13,18,.85)' : 'rgba(255,255,255,.9)'; c.strokeText(q.text ?? '', 0, 0)
        c.fillStyle = q.col; c.fillText(q.text ?? '', 0, 0)
      }
      c.restore()
    }
  }
}

/** For tests: the points table, so the scoreboard legend can show it. */
export const DUEL_POINTS = POINTS
