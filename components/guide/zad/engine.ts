// Zad: the portfolio guide character. A 2.5D gem drawn on canvas (design ported
// from the Prism demo), with spring physics, smooth roaming between perches, and
// reactions to the guide's state. Framework-free so it can be tested and reused.

import { SHARDS, drawPrism, drawStreak, drawTarget } from './prism'

export type Motion = 'lively' | 'calm' | 'docked'
type Expr = 'idle' | 'thinking' | 'happy' | 'sleep' | 'surprised' | 'worried' | 'listening' | 'dizzy'
type Perch = { el: Element; kind: 'end' | 'top' | 'beside' }
type Particle = { kind: 'spark' | 'trail' | 'z' | 'text' | 'ring'; x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; col: string; text?: string }
type Pt = { x: number; y: number }
/** Target practice: a target pops up across the screen and Zad fires a crown shard at it. */
type Shot = {
  phase: 'appear' | 'aim' | 'fly' | 'result' | 'regrow'
  t0: number
  tx: number; ty: number; r: number
  hit: boolean
  shard: number
  p0: Pt; p1: Pt; p2: Pt; dur: number
  /** The flying shard: position, heading, opacity; null once it is gone. */
  proj: { x: number; y: number; ang: number; alpha: number; spin: number; hist: Pt[] } | null
  /** Target state: wobble after a miss, and how far it has vanished (0 to 1). */
  wobble: number; gone: number; poofAt: number
}

export type Talk = 'quiet' | 'balanced' | 'chatty'
type Side = 'left' | 'right'

// Remembered for the visit (this tab), so Zad's mood carries across pages.
const store = {
  get<T>(k: string): T | null { try { const v = sessionStorage.getItem(k); return v ? (JSON.parse(v) as T) : null } catch { return null } },
  set(k: string, v: unknown) { try { if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, JSON.stringify(v)) } catch { /* private mode */ } },
}

export type ZadOptions = {
  stage: HTMLElement
  canvas: HTMLCanvasElement
  fx: HTMLCanvasElement
  whisper: HTMLElement
  whisperText: HTMLElement
  motion: Motion
  /** How much Zad says without being asked. */
  talk?: Talk
  /** Top of the usable area (below the sticky header). */
  topOffset: () => number
  onActivate: () => void
  onWhisperClick: () => void
  /** A short line Zad says when the visitor settles on a section (by its data-ctx name). */
  sectionLine?: (ctx: string) => string | undefined
  /** Occasional tips when nothing else is happening. */
  tips?: string[]
  /** Visitor selected text and clicked Zad's offer to explain it. */
  onAskSelection?: (text: string) => void
}

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const easeInOut = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2
const COLS = ['#38bdf8', '#c084fc', '#f472b6', '#818cf8', '#f0abfc']
/** Canvas units to CSS pixels: the 360-unit canvas is shown at 176px. */
const UNIT = 176 / 360
const easeOutBack = (t: number) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2)
const easeOutElastic = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1)
const bez = (a: Pt, b: Pt, c: Pt, u: number): Pt => ({ x: (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * b.x + u * u * c.x, y: (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * b.y + u * u * c.y })
const HIT_LINES = ['Bullseye!', 'Nailed it!', 'Prism power!', 'Sharp shooter!']
const MISS_LINES = ['Whoops!', 'So close!', 'Missed by a shard!', 'Wind. Definitely wind.']

export class ZadEngine {
  private o: ZadOptions
  private ctx: CanvasRenderingContext2D
  private fctx: CanvasRenderingContext2D
  private reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  private raf = 0
  private last = performance.now()
  private destroyed = false

  // Position and physics (viewport coordinates of Zad's centre)
  private x = innerWidth - 100
  private y = innerHeight - 100
  private vx = 0
  private vy = 0
  private tx = this.x
  private ty = this.y
  private glide: { fx: number; fy: number; t0: number; dur: number; lift: number } | null = null

  // Behaviour
  private motion: Motion
  private perch: Perch | null = null
  private anchor: DOMRect | null = null // guide panel, when open
  private expr: Expr = 'idle'
  private exprUntil = 0
  private asleep = false
  private lastActive = performance.now()
  private nextWander = 0
  private nextFidget = performance.now() + 6000
  private hover = false

  // Pointer, gaze and drag
  private px = innerWidth / 2
  private py = innerHeight / 2
  private gx = 0
  private gy = 0
  private lookEl: Element | null = null
  private dragging = false
  private dragged = false
  private dragStart = { x: 0, y: 0, dx: 0, dy: 0 }

  // Springs and animation values
  private spin = 0; private spinV = 0
  private boop = 0; private boopV = 0
  private spread = 0; private spreadV = 0
  private tilt = 0; private tiltV = 0
  private shake = 0
  private droop = 0
  private assemble = 0
  private blink = 0; private blinking = false; private nextBlink = performance.now() + 2400
  private satBoost = 0
  private ringPulse = 0

  private beam: { el: Element; until: number } | null = null
  private particles: Particle[] = []
  private whisperTimer = 0
  private cleanup: (() => void)[] = []
  private pageCleanup: (() => void)[] = []
  private hoverSince = 0
  private lastTickle = 0
  private pv = { x: 0, y: 0, t: performance.now() } // pointer velocity sample
  private lastDodge = 0
  private glance: { x: number; y: number; until: number } | null = null
  private clickTimer = 0
  private sectionIO: IntersectionObserver | null = null
  private sectionCandidate: HTMLElement | null = null
  private currentSection: HTMLElement | null = null
  private sectionsSeen = new Set<string>()
  private scrollStop = 0
  private selection: string | null = null
  private selTimer = 0
  private nextTip = performance.now() + 45000
  private lastWhisper = 0
  private hiddenAt = 0
  private yawned = false
  private talkUntil = 0
  private excursion: { el: Element; until: number } | null = null
  private scrollSamples: { t: number; d: number }[] = []
  private lastDizzy = 0
  // Talk budget: unprompted lines are rationed, and two ignored in a row send Zad to lurk.
  private talkLevel: Talk = 'balanced'
  private chat = store.get<{ n: number; ignored: number }>('zad-talk') ?? { n: 0, ignored: 0 }
  private lastAmbient = 0
  private ambientShown = false
  private engaged = false
  private lastHoverLine = 0
  private hoverTimer = 0
  // Home seat: the "Ask Zad" card. Zad sits on it while its top is on screen.
  private seatEl: Element | null = null
  private seated = false
  private seatedOnce = false
  // Lurking: tucked behind a screen edge, one eye peeking out.
  private lurk: { side: Side; y: number } | null = null
  private lean = 0
  private peekUntil = 0
  private nextPeek = 0
  private dizzyLevel = 0
  private lastDizzyLine = ''
  private typeTimer = 0
  private arrivalTimer = 0
  // Rendering: skip work that would not change anything on screen.
  private fxClean = true
  private lastStage = ''
  private wpos = { left: NaN, top: NaN, side: '', tail: NaN, vis: '' }
  // Target practice
  private shot: Shot | null = null
  private nextShot = performance.now() + rand(25000, 40000)
  private shots = store.get<{ n: number; streak: number }>('zad-shots') ?? { n: 0, streak: 0 }
  // Prism Duel: Zad stands at `home`, fires its crown shards one by one, and
  // everything ambient (chatter, wandering, dizzy, target practice) is paused.
  private game: { home: Pt; used: number[]; charge: number; chargeAt: number; look: (() => Pt) | null; glow: { i: number; until: number } | null } | null = null
  /** Crown shards growing back after a game, and when. */
  private regrow: { shards: number[]; t0: number } | null = null

  constructor(o: ZadOptions) {
    this.o = o
    this.motion = o.motion
    this.talkLevel = o.talk ?? 'balanced'
    this.ctx = o.canvas.getContext('2d')!
    this.fctx = o.fx.getContext('2d')!
    if (this.reduce) this.assemble = 1
    this.sizeFx()
    this.dockTarget()
    this.x = this.tx + (this.reduce ? 0 : 160)
    this.y = this.ty
    const lurking = store.get<{ side: Side; y: number }>('zad-lurk')
    if (lurking) { this.lurk = lurking; this.lurkTarget(performance.now()); this.x = this.tx; this.y = this.ty; this.nextPeek = performance.now() + rand(8000, 16000) }
    this.scheduleWander(true)
    this.bind()
    this.scanPage()
    this.raf = requestAnimationFrame(this.frame)
  }

  // ---------------------------------------------------------------- public API
  /** Zad is speaking (an answer is typing out) until `ms` from now. */
  talk(ms: number) { this.talkUntil = performance.now() + ms; if (this.expr === 'thinking') this.expr = 'idle'; this.satBoost = 0 }
  /** The visitor sent a message: a small excited hop. */
  heard() { this.engage(); this.wake(true); this.boopV += 7; this.vy -= 120; this.spreadV += 3 }
  /**
   * Fly out to an element, shine the beam on it, then return (to the chat
   * panel's corner if it is open).
   */
  guide(el: Element, ms = 3600) {
    this.wake(true)
    this.lookEl = el
    this.beam = { el, until: performance.now() + ms }
    if (this.reduce) return
    const fx = this.x, fy = this.y
    this.excursion = { el, until: performance.now() + ms + 400 }
    const pt = this.perchPoint({ el, kind: 'beside' })
    if (pt) { this.tx = pt.x; this.ty = clamp(pt.y, this.o.topOffset() + 60, innerHeight - 80); this.startGlideFast(fx, fy) }
  }
  /** Call after client-side navigation so Zad learns the new page's sections and rows. */
  pageChanged(line?: string) {
    this.shot = null
    this.perch = null; this.beam = null; this.lookEl = null; this.currentSection = null; this.sectionsSeen.clear()
    this.scanPage(); this.scheduleWander(true)
    clearTimeout(this.arrivalTimer)
    if (this.anchor || this.dragging || this.lurk) return
    this.wake(true); this.excursion = null
    if (this.reduce) { if (line) this.chime(line, 5000); return }
    // Swoop in from off-screen to the new page's title, then twirl and say hello.
    const fromRight = Math.random() < 0.5
    this.x = fromRight ? innerWidth + 90 : -90
    this.y = this.o.topOffset() + rand(60, 180)
    this.vx = this.vy = 0; this.glide = null
    const h1 = document.querySelector('main h1')
    const p: Perch | null = h1 ? { el: h1, kind: 'end' } : null
    const pt = p ? this.perchPoint(p) : null
    if (p && pt && this.visible(pt)) { this.perch = p; this.tx = pt.x; this.ty = pt.y } else { this.perch = null; this.dockTarget() }
    this.startGlideFast(this.x, this.y)
    this.arrivalTimer = window.setTimeout(() => {
      this.spinV = fromRight ? -13 : 13; this.spreadV = 8; this.emit(16); this.setExpr('happy', 1600)
      if (line) this.chime(line, 5600)
    }, 950)
  }
  /** Travel to a new perch now (used by tests and the dev console). */
  wanderNow() { this.wake(true); this.wander(); this.scheduleWander() }
  setMotion(m: Motion) { this.motion = m; this.scheduleWander(); if (m === 'docked') this.goDock() }
  setTalk(t: Talk) { this.talkLevel = t }
  /**
   * An unprompted line (tips, section lines, nudges, page hellos). Rationed:
   * Quiet never, Balanced at most one every 30 s and 5 a visit (3 on phones),
   * Chatty one every 12 s. Returns whether it was said.
   */
  chime(text: string, ms = 4200): boolean {
    const now = performance.now()
    const chatty = this.talkLevel === 'chatty'
    if (this.game || this.talkLevel === 'quiet' || this.lurk || this.anchor || this.asleep || this.selection || this.dragging) return false
    if (!this.o.whisper.classList.contains('hide')) return false
    if (now - this.lastAmbient < (chatty ? 12000 : 30000)) return false
    if (this.chat.n >= (chatty ? 14 : this.isSmall() ? 3 : 5)) return false
    this.say(text, ms)
    this.ambientShown = true; this.engaged = false
    this.lastAmbient = now; this.chat.n++; store.set('zad-talk', this.chat)
    return true
  }
  /** Tuck behind the nearest screen edge and lurk. */
  goLurk(side?: Side, reason: 'shoo' | 'fling' | 'ignored' = 'shoo') {
    if (this.anchor) return
    const s: Side = side ?? (this.x > innerWidth / 2 ? 'right' : 'left')
    this.lurk = { side: s, y: clamp(this.y / innerHeight, 0.22, 0.82) }
    store.set('zad-lurk', this.lurk)
    this.perch = null; this.excursion = null; this.selection = null; this.beam = null
    this.ambientShown = false
    this.nextPeek = performance.now() + rand(15000, 28000)
    const go = () => { const fx = this.x, fy = this.y; this.lurkTarget(performance.now()); this.startGlideFast(fx, fy) }
    if (reason === 'ignored') {
      this.say("I'll be over here if you need me.", 2400)
      window.setTimeout(go, 1500)
      return
    }
    this.hideWhisper()
    if (reason === 'shoo') { this.setExpr('worried', 1100); this.spinV = s === 'right' ? 9 : -9; this.emit(6) }
    else this.setExpr('surprised', 800)
    window.setTimeout(go, reason === 'shoo' ? 260 : 0)
  }
  /** Come back out from the edge. */
  unlurk(line = true) {
    if (!this.lurk) return
    this.lurk = null; store.set('zad-lurk', null)
    this.chat.ignored = 0; store.set('zad-talk', this.chat)
    const fx = this.x, fy = this.y
    this.dockTarget(); if (!this.isSmall()) this.tx = innerWidth - 150
    this.startGlideFast(fx, fy)
    this.setExpr('happy', 1500); this.spinV = 13; this.spreadV = 7; this.emit(12)
    const lines = ['You rang? Click me again to ask something.', 'Peekaboo! Back on duty.', "I'm back! Did you miss me?"]
    if (line) window.setTimeout(() => this.say(lines[Math.floor(Math.random() * lines.length)], 3000), 500)
    this.scheduleWander()
  }
  get lurking() { return Boolean(this.lurk) }
  get isSeated() { return this.seated }
  /** Talk (mouth moving) for `ms` without a bubble, for text typing out elsewhere on the page. */
  speak(ms: number) { this.talkUntil = performance.now() + ms; this.wake(true) }
  greet(text: string) { if (this.lurk) return; this.wake(true); this.setExpr('happy', 1400); this.emit(14); this.say(text, 4800) }
  think() { this.wake(true); this.hideWhisper(); this.expr = 'thinking'; this.exprUntil = 0; this.satBoost = 1 }
  answer(hasCites: boolean) {
    this.satBoost = 0
    this.ringPulse = 1
    if (hasCites) { this.setExpr('happy', 1600); this.spreadV += 5; this.emit(10) } else this.setExpr('idle')
  }
  error() { this.satBoost = 0; this.setExpr('worried', 1800); this.shake = 1 }
  listening(on: boolean) { if (on) { this.wake(true); if (this.expr === 'idle') this.expr = 'listening' } else if (this.expr === 'listening') this.expr = 'idle' }
  keystroke() { this.boopV += 1.6; this.lastActive = performance.now() }
  /** The guide panel's rectangle (Zad perches at its corner), or null when closed. */
  setAnchor(rect: DOMRect | null) { this.anchor = rect; if (rect) { this.hideWhisper(); this.wake(true) } else this.scheduleWander() }
  cite(el: Element, beamMs = 3400) {
    this.wake(true); this.hideWhisper()
    this.lookEl = el
    this.beam = { el, until: performance.now() + beamMs }
    if (!this.anchor) this.goTo({ el, kind: 'beside' })
    this.setExpr('happy', 1400)
  }
  clearCite() { this.beam = null; this.lookEl = null }
  celebrate() { this.wake(true); this.setExpr('happy', 1500); this.spreadV = 9; this.emit(18) }
  barrelRoll() { this.wake(true); this.spinV = 15; this.vy -= 260; this.boopV = 8; this.setExpr('happy', 1500); this.emit(10) }

  // ---------------------------------------------------------------- Prism Duel hooks
  /** Start a game: stop everything ambient and fly to `home`. */
  enterGame(home: Pt) {
    this.shot = null; this.regrow = null
    this.lurk = null; store.set('zad-lurk', null)
    this.perch = null; this.excursion = null; this.beam = null; this.lookEl = null; this.selection = null; this.anchor = null
    this.dragging = false; this.asleep = false; this.lastActive = performance.now()
    this.hideWhisper()
    this.setSeated(false)
    this.game = { home, used: [], charge: -1, chargeAt: 0, look: null, glow: null }
    this.o.whisper.classList.add('in-game')
    const fx = this.x, fy = this.y; this.tx = home.x; this.ty = home.y; this.startGlideFast(fx, fy)
    window.setTimeout(() => { if (!this.game) return; this.spinV = 11; this.spreadV = 6; this.setExpr('happy', 1200); this.emit(10) }, 700)
  }
  /** Light up one crown shard for a moment (Shard Echo plays its sequence on Zad's own crown). */
  gameGlow(i: number, ms: number) { if (!this.game) return; this.game.glow = { i, until: performance.now() + ms }; this.boopV += 2.5; this.talkUntil = performance.now() + ms * 0.8 }
  /** Zad says something during a game: its usual bubble, without the Shoo and Ask buttons. */
  gameSay(text: string, ms = 2600) { if (!this.game) return; this.say(text, ms, false, true) }
  /** Thinking pose during a game (shards orbit the head), or back to normal. */
  gameThink(on: boolean) { if (!this.game) return; if (on) { this.wake(true); this.expr = 'thinking'; this.exprUntil = 0; this.satBoost = 1 } else { this.satBoost = 0; if (this.expr === 'thinking') this.expr = 'idle' } }
  /** Move Zad's spot (window resized). */
  setGameHome(home: Pt) { if (this.game) this.game.home = home }
  /** End the game: the used shards grow back and Zad goes back to normal life. */
  exitGame() {
    if (!this.game) return
    const used = this.game.used
    this.game = null
    this.hideWhisper(); this.o.whisper.classList.remove('in-game'); this.satBoost = 0; if (this.expr === 'thinking') this.expr = 'idle'
    if (used.length) this.regrow = { shards: used, t0: performance.now() + 300 }
    this.glance = null
    this.goDock()
    this.scheduleWander()
    this.nextShot = performance.now() + rand(60000, 90000)
  }
  /** Rematch: all shards back on the crown. */
  regrowCrown() {
    if (!this.game || !this.game.used.length) return
    this.regrow = { shards: this.game.used, t0: performance.now() }
    this.game.used = []
  }
  /** Shards still on the crown. */
  get crownLeft() { return this.game ? SHARDS.length - this.game.used.length : SHARDS.length }
  /** Take aim at a (moving) point: eyes lock on, the next shard glows and trembles. Returns its colour. */
  gameAim(target: () => Pt): string {
    const g = this.game
    if (!g) return SHARDS[2].col
    const order = target().x >= this.x ? [2, 3, 1, 0] : [1, 0, 2, 3]
    const i = order.find((n) => !g.used.includes(n)) ?? 2
    g.charge = i; g.chargeAt = performance.now(); g.look = target
    this.wake(true)
    this.setExpr('listening', 1400)
    this.tiltV += (target().x < this.x ? 1 : -1) * 1.6 // lean back to take aim
    return SHARDS[i].col
  }
  /** Let go: the glowing shard leaves the crown. Returns where it starts and its colour. */
  gameLaunch(): { from: Pt; col: string; shard: number } {
    const g = this.game!
    const i = g.charge >= 0 ? g.charge : 2
    const from = this.crownPoint(i)
    g.used.push(i); g.charge = -1
    const dir = (g.look?.().x ?? innerWidth) < this.x ? -1 : 1
    this.vx -= dir * 170; this.boopV += 6; this.spinV -= dir * 2.5 // recoil
    this.emitAt(from.x, from.y, 5, 110, [SHARDS[i].col, '#f0abfc'])
    return { from, col: SHARDS[i].col, shard: i }
  }
  /** Keep Zad's eyes on something (the flying prism, the visitor's slingshot), or let go with null. */
  gameLook(target: (() => Pt) | null) { if (this.game) this.game.look = target }
  /** How Zad feels about what just happened. */
  gameReact(kind: 'zad-bullseye' | 'zad-hit' | 'zad-miss' | 'you-bullseye' | 'you-hit' | 'you-miss' | 'zad-wins' | 'you-win' | 'draw' | 'your-turn') {
    this.wake(true)
    switch (kind) {
      case 'zad-bullseye': this.setExpr('happy', 1800); this.vy -= 240; this.spinV += 9; this.ringPulse = 1; this.emit(10); break
      case 'zad-hit': this.setExpr('happy', 1100); this.vy -= 130; this.boopV += 5; this.emit(4); break
      case 'zad-miss': this.setExpr('worried', 1600); this.tiltV += (Math.random() < 0.5 ? 1 : -1) * 2.6; window.setTimeout(() => { this.spreadV += 3 }, 500); break
      case 'you-bullseye': this.setExpr('surprised', 800); this.vy -= 90; window.setTimeout(() => { this.setExpr('happy', 1400); this.emit(8); this.spreadV += 4 }, 650); break
      case 'you-hit': this.setExpr('happy', 900); this.tiltV += 1.8; break
      case 'you-miss': this.setExpr('happy', 700); this.tiltV -= 2.2; this.boopV += 3; break
      case 'zad-wins': this.setExpr('happy', 2600); this.spinV = 16; this.vy -= 260; this.spreadV = 9; this.emit(18); window.setTimeout(() => this.emit(12), 500); break
      case 'you-win': this.setExpr('surprised', 700); window.setTimeout(() => { this.setExpr('happy', 2200); this.vy -= 160; this.tiltV += 2.6; this.emit(14) }, 600); break
      case 'draw': this.setExpr('happy', 1600); this.spreadV = 7; this.emit(8); break
      case 'your-turn': this.boopV += 4; this.tiltV -= 1.2; break
    }
  }
  say(text: string, ms = 3800, keepSelection = false, inGame = false) {
    if ((this.game && !inGame) || this.anchor || this.asleep) return
    if (!keepSelection) this.selection = null
    this.lastWhisper = performance.now()
    this.ambientShown = false
    // Touch screens have no hover or click: speak their language.
    if (matchMedia('(pointer: coarse)').matches) text = text.replace(/\bdouble-click\b/g, 'double-tap').replace(/\bClick\b/g, 'Tap').replace(/\bclick\b/g, 'tap').replace(/\bHover one\b/g, 'Tap one')
    this.typeWhisper(text)
    // Hidden until the next frame places it beside Zad, so it never flashes at the top corner.
    this.o.whisper.style.visibility = 'hidden'
    this.o.whisper.classList.remove('hide')
    clearTimeout(this.whisperTimer)
    if (ms > 0) this.whisperTimer = window.setTimeout(() => this.whisperExpired(), Math.max(ms, text.length * 22 + 2600))
  }
  hideWhisper() { clearTimeout(this.whisperTimer); clearInterval(this.typeTimer); this.o.whisper.classList.remove('typing'); this.o.whisper.classList.add('hide') }
  /** A bubble ran its course. Unprompted ones that got no attention count as ignored. */
  private whisperExpired() {
    const ambient = this.ambientShown
    this.hideWhisper()
    if (!ambient) return
    this.ambientShown = false
    if (this.engaged) { this.chat.ignored = 0 }
    else if (++this.chat.ignored >= 2 && this.talkLevel !== 'chatty' && !this.isSmall()) { this.chat.ignored = 0; store.set('zad-talk', this.chat); this.goLurk(undefined, 'ignored'); return }
    store.set('zad-talk', this.chat)
  }
  /** The visitor paid attention (hovered or clicked Zad or its bubble, or asked something). */
  private engage() { this.engaged = true; if (this.chat.ignored) { this.chat.ignored = 0; store.set('zad-talk', this.chat) } }
  /** Above the card's top-right corner, where its speech tail points. Null when that corner is off screen. */
  private seatPoint(): { x: number; y: number } | null {
    const el = this.seatEl
    if (!el || !el.isConnected) return null
    const r = el.getBoundingClientRect()
    const x = r.right - 52, y = r.top - 34
    if (y < this.o.topOffset() + 26 || r.top > innerHeight * 0.78 || r.width === 0) return null
    return { x: clamp(x, 60, innerWidth - 50), y }
  }
  private setSeated(v: boolean) {
    if (v === this.seated) return
    this.seated = v
    if (v) {
      this.perch = null
      const pt = this.seatPoint()
      if (pt) { const fx = this.x, fy = this.y; this.tx = pt.x; this.ty = pt.y; this.startGlideFast(fx, fy) }
      if (this.seatedOnce) {
        const lines = ['Back to the start? Ask me anything.', 'Home base! Need a hand finding something?']
        window.setTimeout(() => { if (this.seated) this.chime(lines[Math.floor(Math.random() * lines.length)], 3000) }, 900)
      }
      this.seatedOnce = true
    } else {
      // Hop off the card and get back to roaming.
      this.vy -= 160; this.boopV += 5; this.spinV += 4
      this.scheduleWander()
    }
    window.dispatchEvent(new CustomEvent('zad:seat', { detail: v }))
  }
  /** Where to sit while lurking: mostly behind the edge, further out when peeking. */
  private lurkTarget(now: number) {
    if (!this.lurk) return
    const near = Math.hypot(this.px - this.x, this.py - this.y) < 170 || this.hover
    // At rest about half the gem and one eye show; peeking brings the whole gem out.
    const out = near || now < this.peekUntil ? 72 : 44
    this.tx = this.lurk.side === 'right' ? innerWidth + 30 - out : -30 + out
    this.ty = clamp(this.lurk.y * innerHeight, this.o.topOffset() + 70, innerHeight - 80)
  }
  /** Types the line out while Zad's mouth moves. "Title: rest" puts the title on its own bold line. */
  private typeWhisper(text: string) {
    clearInterval(this.typeTimer)
    const el = this.o.whisperText
    el.textContent = ''
    const m = text.match(/^([^:.!?]{2,34}):\s+(.+)$/)
    const head = m ? m[1] : '', body = m ? m[2] : text
    const b = head ? el.appendChild(document.createElement('b')) : null
    const rest = el.appendChild(document.createTextNode(''))
    const total = head.length + body.length
    if (this.reduce) { if (b) b.textContent = head; rest.textContent = body; return }
    const step = clamp(1200 / total, 14, 28)
    this.talkUntil = performance.now() + step * total + 120
    this.o.whisper.classList.add('typing')
    let n = 0
    this.typeTimer = window.setInterval(() => {
      n = Math.min(total, n + 1)
      if (b) b.textContent = head.slice(0, n)
      rest.textContent = body.slice(0, Math.max(0, n - head.length))
      if (n >= total) { clearInterval(this.typeTimer); this.o.whisper.classList.remove('typing') }
    }, step)
  }
  /**
   * Scrolled much too fast: spiral eyes, a wobble, and a word about it.
   * Every fast burst counts. While still dizzy, more fast scrolling makes it
   * dizzier (longer, wobblier) and the lines escalate instead of repeating.
   */
  private dizzy() {
    if (this.game || this.anchor || this.asleep || this.dragging || this.reduce || this.selection) return
    const now = performance.now()
    if (this.lurk) { this.lastDizzy = now; this.setExpr('dizzy', 2200); this.shake = 1; this.spinV = 8; this.peekUntil = now + 2200; return }
    const already = this.expr === 'dizzy'
    // Level climbs with repeated bursts and resets after a calm 12 seconds.
    this.dizzyLevel = now - this.lastDizzy < 12000 ? Math.min(this.dizzyLevel + 1, 5) : 1
    this.lastDizzy = now
    this.wake(true)
    const left = already ? Math.max(0, this.exprUntil - now) : 0
    this.setExpr('dizzy', Math.min(6000, left + 2600 + this.dizzyLevel * 300))
    const dir = this.spinV >= 0 ? 1 : -1
    this.spinV = dir * (11 + this.dizzyLevel * 2.5); this.shake = Math.min(1.6, 0.8 + this.dizzyLevel * 0.2)
    this.spreadV += 6; this.emit(8 + this.dizzyLevel * 3)
    // Settle somewhere visible so the visitor actually sees the reaction.
    if (this.perch || this.excursion) {
      this.perch = null; this.excursion = null
      const fx = this.x, fy = this.y; this.dockTarget(); this.startGlideFast(fx, fy)
    }
    const byLevel = [
      ['Whoa, slow down! My eyes are doing loops.', "Wheee! Too fast, I'm seeing double shards.", 'Easy there! Half the good stuff just flew past.', "Speed reader? I'm impressed. And dizzy."],
      ['Again?! Okay, okay, I am holding on.', "Hold on... the page is spinning. Or is it me?", 'Round two! My ring is doing cartwheels.'],
      ['My shards are rattling! Mercy, please.', 'I can see sounds now. Is that normal?'],
      ["Three of you... which one do I talk to?", 'Okay, you win. I am officially a spinning top.'],
      ['I need to lie down. On a nice, still paragraph.', 'Achievement unlocked: dizziest guide on the internet.'],
    ]
    const pool = byLevel[Math.min(this.dizzyLevel, byLevel.length) - 1]
    let line = pool[Math.floor(Math.random() * pool.length)]
    if (line === this.lastDizzyLine && pool.length > 1) line = pool[(pool.indexOf(line) + 1) % pool.length]
    this.lastDizzyLine = line
    window.setTimeout(() => this.say(line, 3200), already ? 60 : 220)
    this.scheduleWander()
  }
  destroy() {
    this.destroyed = true
    cancelAnimationFrame(this.raf)
    this.cleanup.forEach((f) => f())
    this.pageCleanup.forEach((f) => f())
    this.sectionIO?.disconnect()
    clearTimeout(this.whisperTimer)
    clearInterval(this.typeTimer)
    clearTimeout(this.arrivalTimer)
    clearTimeout(this.hoverTimer)
  }

  // ---------------------------------------------------------------- behaviour
  private isSmall() { return innerWidth < 700 }
  private setExpr(e: Expr, ms?: number) {
    this.expr = e
    this.exprUntil = ms ? performance.now() + ms : 0
    if (e === 'happy') { this.boopV = 7.5; this.vy -= 90 }
  }
  private wake(silent = false) {
    this.lastActive = performance.now()
    if (!this.asleep) return
    this.asleep = false
    this.setExpr('surprised', 900)
    this.vy -= 220; this.boopV = 9; this.emit(6)
    if (!silent) this.say('Oh! I was just defragmenting.', 1800)
  }
  private sleep() { if (this.anchor || this.dragging) return; this.asleep = true; this.expr = 'sleep'; this.hideWhisper() }
  private scheduleWander(first = false) {
    const now = performance.now()
    if (this.motion === 'docked') { this.nextWander = Infinity; return }
    const [a, b] = this.motion === 'lively' ? [10000, 18000] : [22000, 35000]
    this.nextWander = now + (first ? rand(5000, 8000) : rand(a, b))
  }
  private dockTarget() {
    const m = this.isSmall() ? 58 : 96
    this.tx = innerWidth - m
    this.ty = innerHeight - m
  }
  private goDock() { this.perch = null; const fx = this.x, fy = this.y; this.dockTarget(); this.startGlide(fx, fy) }
  private perchPoint(p: Perch): { x: number; y: number } | null {
    const r = p.el.getBoundingClientRect()
    if (p.kind === 'end') {
      const range = document.createRange(); range.selectNodeContents(p.el)
      const rects = range.getClientRects(); const last = rects[rects.length - 1]
      if (!last) return null
      return { x: last.right + (this.isSmall() ? 50 : 76), y: last.top + last.height / 2 }
    }
    if (p.kind === 'beside') {
      // Phones have no room beside a paragraph: sit just above its top-right corner.
      if (this.isSmall()) return { x: clamp(r.right - 34, 50, innerWidth - 46), y: r.top - 28 }
      return r.right + 130 < innerWidth ? { x: r.right + 84, y: r.top + Math.min(r.height / 2, 60) } : { x: r.left - 84, y: r.top + Math.min(r.height / 2, 60) }
    }
    return { x: r.right - 44, y: r.top - 34 }
  }
  private visible(pt: { x: number; y: number } | null) {
    const m = this.isSmall() ? 40 : 90
    return !!pt && pt.x > m && pt.x < innerWidth - m && pt.y > this.o.topOffset() + 60 && pt.y < innerHeight - 90
  }
  private wander() {
    if (this.motion === 'docked' || this.anchor || this.dragging || this.asleep || this.selection || this.lurk || this.seated || this.shot || this.game) return
    const options: Perch[] = []
    document.querySelectorAll<HTMLElement>('main [data-perch], main h2:not(.no-perch)').forEach((el) => {
      const kind = (el.dataset.perch as Perch['kind']) || 'end'
      if (this.perch && this.perch.el === el) return
      const p = { el, kind }
      if (this.visible(this.perchPoint(p))) options.push(p)
    })
    if (!options.length) { this.goDock(); return }
    const next = options[Math.floor(Math.random() * options.length)]
    this.goTo(next)
    const lines = ['Ooh, what is over here?', 'Stretching my shards.', 'Taking the scenic route.', 'This bit is underrated.', 'Patrolling for good stuff.']
    if (this.talkLevel === 'chatty' && Math.random() < 0.5) this.chime(lines[Math.floor(Math.random() * lines.length)], 2200)
  }
  private goTo(p: Perch) {
    const fx = this.x, fy = this.y
    this.perch = p
    const pt = this.perchPoint(p)
    if (!pt) return
    this.tx = pt.x; this.ty = pt.y
    this.startGlide(fx, fy)
  }
  /** Smooth, unhurried travel along an arc: about 130 px/s (2.5 to 6 s), twice as quick on phones. */
  private startGlide(fx: number, fy: number) {
    if (this.reduce) { this.x = this.tx; this.y = this.ty; return }
    const dist = Math.hypot(this.tx - fx, this.ty - fy)
    if (dist < 8) return
    const dur = this.isSmall() ? clamp(dist / 260, 1.2, 3) : clamp(dist / 130, 2.5, 6)
    this.glide = { fx, fy, t0: performance.now(), dur: dur * 1000, lift: Math.min(110, 30 + dist * 0.12) }
    this.vx = this.vy = 0
  }
  private startGlideFast(fx: number, fy: number) {
    const dist = Math.hypot(this.tx - fx, this.ty - fy)
    if (dist < 8) return
    this.glide = { fx, fy, t0: performance.now(), dur: clamp(dist / 520, 0.6, 1.4) * 1000, lift: Math.min(70, 20 + dist * 0.08) }
    this.vx = this.vy = 0
  }

  private fidget() {
    if (this.asleep || this.anchor || this.glide || this.reduce || this.dragging || this.shot || this.game) return
    const r = Math.random()
    if (r < 0.2) {
      // Look at something on the page for a moment
      const heads = [...document.querySelectorAll('main h2, main h3, main img, main .chip')].filter((h) => { const b = h.getBoundingClientRect(); return b.top > 0 && b.bottom < innerHeight })
      const h = heads[Math.floor(Math.random() * heads.length)]
      if (h) { this.lookEl = h; window.setTimeout(() => { if (!this.beam) this.lookEl = null }, 1600) }
    } else if (r < 0.35) { this.vy -= 150; this.boopV += 5 } // little hop
    else if (r < 0.5) this.spreadV += 4 // stretch the shards
    else if (r < 0.62) this.spinV = Math.random() < 0.5 ? 3 : -3 // quick twirl
    else if (r < 0.76) { this.satBoost = 1.2; window.setTimeout(() => { this.satBoost = this.expr === 'thinking' ? 1 : 0 }, 1500) } // satellite loop
    else if (r < 0.88) this.tiltV += Math.random() < 0.5 ? 2.6 : -2.6 // curious head tilt
    else { this.setExpr('happy', 900); this.emit(4) } // a happy blink
  }
  private emit(n: number) {
    if (this.reduce) return
    for (let i = 0; i < n; i++)
      this.particles.push({ kind: 'spark', x: this.x + rand(-20, 20), y: this.y + rand(-20, 20), vx: rand(-180, 180), vy: rand(-220, 60), life: 0, max: rand(0.5, 1.1), size: rand(2, 4.5), col: COLS[i % COLS.length] })
  }

  // ---------------------------------------------------------------- events
  private bind() {
    const on = <K extends keyof WindowEventMap>(t: K, f: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      window.addEventListener(t, f, opts); this.cleanup.push(() => window.removeEventListener(t, f))
    }
    on('resize', () => { this.sizeFx(); if (!this.perch) this.dockTarget() })
    on('pointermove', (e) => {
      const nowp = performance.now(), dtp = Math.max(1, nowp - this.pv.t)
      this.pv = { x: ((e.clientX - this.px) / dtp) * 1000, y: ((e.clientY - this.py) / dtp) * 1000, t: nowp }
      this.px = e.clientX; this.py = e.clientY
      if (this.asleep) this.wake(); else this.lastActive = performance.now()
      if (this.dragging) {
        if (Math.hypot(e.clientX - this.dragStart.x, e.clientY - this.dragStart.y) > 6) this.dragged = true
        const nx = clamp(e.clientX - this.dragStart.dx, 55, innerWidth - 55)
        const ny = clamp(e.clientY - this.dragStart.dy, this.o.topOffset() + 40, innerHeight - 55)
        this.vx = (nx - this.x) * 28; this.vy = (ny - this.y) * 28; this.x = nx; this.y = ny
      }
    }, { passive: true })
    let lastScroll = scrollY
    // Only the visitor's own scrolling (wheel, touch, keys) counts towards dizziness,
    // never jumps from links or Zad's own "show me" scrolling.
    let userScrollAt = 0
    const userScrolled = () => { userScrollAt = performance.now() }
    on('wheel', userScrolled, { passive: true })
    on('touchmove', userScrolled, { passive: true })
    on('touchend', userScrolled, { passive: true }) // a fling keeps scrolling after the finger lifts
    on('keydown', (e) => { if (['PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', ' ', 'End', 'Home'].includes((e as KeyboardEvent).key)) userScrolled() })
    on('pointerdown', (e) => {
      if (this.game || this.o.stage.contains(e.target as Node)) return
      this.glance = { x: e.clientX, y: e.clientY, until: performance.now() + 1200 }
    }, { passive: true })
    on('scroll', () => {
      const d = scrollY - lastScroll; lastScroll = scrollY
      clearTimeout(this.scrollStop)
      this.scrollStop = window.setTimeout(() => this.onScrollStop(), 700)
      this.tiltV += clamp(d * 0.015, -2.5, 2.5)
      this.lastActive = performance.now()
      // Very fast scrolling (about a screen and a half in under half a second, up or down)
      // makes Zad dizzy. Every burst counts; a short breather stops one flick firing twice.
      const now = performance.now()
      // Momentum (trackpad glide, phone fling) keeps scrolling for a moment after the last input.
      if (now - userScrollAt > 1000) { this.scrollSamples = []; return }
      this.scrollSamples.push({ t: now, d: Math.abs(d) })
      this.scrollSamples = this.scrollSamples.filter((x) => now - x.t < 420)
      const moved = this.scrollSamples.reduce((n, x) => n + x.d, 0)
      if (moved > innerHeight * 1.5 && now - this.lastDizzy > 1200) { this.scrollSamples = []; this.dizzy() }
    }, { passive: true })
    const vis = () => {
      if (document.hidden) { this.hiddenAt = performance.now(); return }
      this.last = performance.now(); this.scheduleWander()
      if (this.hiddenAt && performance.now() - this.hiddenAt > 20000 && !this.anchor) { this.wake(true); this.setExpr('happy', 1400); this.spreadV += 4; this.chime('Welcome back!', 2200) }
    }
    document.addEventListener('visibilitychange', vis); this.cleanup.push(() => document.removeEventListener('visibilitychange', vis))

    const st = this.o.stage
    const down = (e: PointerEvent) => {
      if (this.game) return
      e.preventDefault(); st.setPointerCapture(e.pointerId)
      this.dragging = true; this.dragged = false; this.glide = null
      this.dragStart = { x: e.clientX, y: e.clientY, dx: e.clientX - this.x, dy: e.clientY - this.y }
      this.vx = this.vy = 0; this.wake(true)
    }
    const up = (e: PointerEvent) => {
      if (this.game) return
      if (!this.dragging) return
      this.dragging = false
      if (st.hasPointerCapture(e.pointerId)) st.releasePointerCapture(e.pointerId)
      if (this.dragged) {
        // Thrown towards a side, or dropped right by it: tuck in there and lurk.
        const flungR = this.vx > 900 && Math.abs(this.vx) > Math.abs(this.vy) * 1.2
        const flungL = this.vx < -900 && Math.abs(this.vx) > Math.abs(this.vy) * 1.2
        if (flungR || this.x > innerWidth - 110) { this.goLurk('right', 'fling'); this.say("Fine, I'll lurk here. Click me when you need me.", 2600); return }
        if (flungL || this.x < 110) { this.goLurk('left', 'fling'); this.say("Fine, I'll lurk here. Click me when you need me.", 2600); return }
        if (this.lurk) { this.unlurk(); return }
        this.setExpr('surprised', 700)
        this.perch = null; this.tx = this.x + this.vx * 0.08; this.ty = this.y + this.vy * 0.08
        this.say('Wheee! I will stay here for a bit.', 1800)
        this.scheduleWander()
      } else if (this.lurk) {
        // A click on the peeking Zad brings it back out.
        this.engage(); this.unlurk()
      } else if (this.clickTimer) {
        // Second click: a trick instead of opening the chat
        clearTimeout(this.clickTimer); this.clickTimer = 0
        this.barrelRoll(); this.say('Wheee!', 1200)
      } else {
        this.boopV = 8.5
        this.clickTimer = window.setTimeout(() => { this.clickTimer = 0; this.o.onActivate() }, 240)
      }
    }
    const cancel = () => { this.dragging = false }
    const enter = () => { this.hover = true; this.hoverSince = performance.now(); this.engage() }
    const leave = () => { this.hover = false; this.hoverSince = 0 }
    const key = (e: KeyboardEvent) => { if (this.game) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.boopV = 8; this.o.onActivate() } }
    st.addEventListener('pointerdown', down); st.addEventListener('pointerup', up); st.addEventListener('pointercancel', cancel)
    st.addEventListener('pointerenter', enter); st.addEventListener('pointerleave', leave); st.addEventListener('keydown', key)
    this.cleanup.push(() => { st.removeEventListener('pointerdown', down); st.removeEventListener('pointerup', up); st.removeEventListener('pointercancel', cancel); st.removeEventListener('pointerenter', enter); st.removeEventListener('pointerleave', leave); st.removeEventListener('keydown', key) })
    const wc = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest('.zw-shoo')) { e.stopPropagation(); this.goLurk(undefined, 'shoo'); return }
      this.engage()
      const sel = this.selection
      this.hideWhisper(); this.selection = null
      if (sel && this.o.onAskSelection) this.o.onAskSelection(sel)
      else this.o.onWhisperClick()
    }
    this.o.whisper.addEventListener('click', wc); this.cleanup.push(() => this.o.whisper.removeEventListener('click', wc))
    const wEnter = () => this.engage()
    this.o.whisper.addEventListener('pointerenter', wEnter); this.cleanup.push(() => this.o.whisper.removeEventListener('pointerenter', wEnter))

    const onSel = () => {
      clearTimeout(this.selTimer)
      this.selTimer = window.setTimeout(() => {
        const sel = window.getSelection()
        const text = sel?.toString().replace(/\s+/g, ' ').trim() ?? ''
        const node = sel?.anchorNode
        const inMain = node && document.querySelector('main')?.contains(node)
        if (!sel || sel.rangeCount === 0 || !node || !inMain || text.length < 12 || text.length > 280 || this.anchor) {
          if (this.selection && !text) { this.selection = null; this.hideWhisper() }
          return
        }
        const el = (node.nodeType === 1 ? node : node.parentElement) as Element | null
        if (!el) return
        this.wake(true)
        this.lookEl = el
        if (!this.isSmall()) this.goTo({ el: el.closest('p, li, td, h2, h3') ?? el, kind: 'beside' })
        this.say('Want me to explain this? Click me.', 7000, true)
        this.selection = text
      }, 650)
    }
    document.addEventListener('selectionchange', onSel); this.cleanup.push(() => document.removeEventListener('selectionchange', onSel))
  }

  /** (Re)scan the current page: project rows to comment on, sections to follow. */
  private scanPage() {
    this.pageCleanup.forEach((f) => f()); this.pageCleanup = []
    this.seatEl = document.querySelector('main [data-zad-seat]')
    if (!this.seatEl) this.setSeated(false)
    this.sectionIO?.disconnect()
    const rowEnter = (e: Event) => {
      const row = e.currentTarget as HTMLElement
      const r = row.getBoundingClientRect()
      this.lookEl = row; this.tiltV += this.x > r.left ? -2 : 2
      clearTimeout(this.hoverTimer)
      // Only after a real pause on the row, not a mouse passing over it.
      if (row.dataset.whisper && this.talkLevel !== 'quiet') this.hoverTimer = window.setTimeout(() => {
        const now = performance.now()
        if (this.lurk || this.anchor || this.selection || now - this.lastHoverLine < 6000 || !this.o.whisper.classList.contains('hide')) return
        this.lastHoverLine = now
        this.say(row.dataset.whisper!, 4200)
      }, this.talkLevel === 'chatty' ? 600 : 1000)
    }
    const rowLeave = () => { clearTimeout(this.hoverTimer); if (!this.beam) this.lookEl = null }
    const rows = document.querySelectorAll<HTMLElement>('[data-whisper]')
    rows.forEach((r) => { r.addEventListener('mouseenter', rowEnter); r.addEventListener('mouseleave', rowLeave) })
    this.pageCleanup.push(() => rows.forEach((r) => { r.removeEventListener('mouseenter', rowEnter); r.removeEventListener('mouseleave', rowLeave) }))
    this.sectionIO = new IntersectionObserver((entries) => {
      const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
      if (vis[0]) this.sectionCandidate = vis[0].target as HTMLElement
    }, { rootMargin: '-35% 0px -55% 0px' })
    document.querySelectorAll('main [data-ctx]').forEach((el) => this.sectionIO!.observe(el))
  }

  /** After scrolling settles in a new section, glide to its heading and say something about it. */
  private onScrollStop() {
    if (this.game) return
    const sec = this.sectionCandidate
    if (!sec || sec === this.currentSection) return
    this.currentSection = sec
    if (this.anchor || this.asleep || this.dragging || this.motion === 'docked' || this.selection || this.lurk || this.seated) return
    // Still dizzy from a fast scroll: let that moment play out instead of chatting about the section.
    if (this.expr === 'dizzy' || performance.now() - this.lastDizzy < 4500) return
    const ctx = sec.dataset.ctx ?? ''
    const heading = sec.querySelector('h2:not(.no-perch), h1')
    if (heading) {
      const p: Perch = { el: heading, kind: 'end' }
      if (this.visible(this.perchPoint(p))) { this.goTo(p); this.scheduleWander() }
    }
    if (!this.sectionsSeen.has(ctx)) {
      this.sectionsSeen.add(ctx)
      const line = this.o.sectionLine?.(ctx)
      if (line) window.setTimeout(() => this.chime(line, 4200), this.reduce ? 0 : 900)
    }
  }

  private sizeFx() {
    const d = devicePixelRatio || 1
    this.o.fx.width = innerWidth * d; this.o.fx.height = innerHeight * d
    this.fctx.setTransform(d, 0, 0, d, 0, 0)
  }

  // ---------------------------------------------------------------- loop
  private frame = (now: number) => {
    if (this.destroyed) return
    const dt = clamp((now - this.last) / 1000, 0, 0.033); this.last = now
    const t = now / 1000
    if (document.hidden) { this.raf = requestAnimationFrame(this.frame); return }

    // Behaviour clock
    const idle = now - this.lastActive
    if (!this.asleep && !this.yawned && idle > 170000 && !this.anchor) { this.yawned = true; this.chime('Getting sleepy... move the mouse if you need me.', 4000) }
    if (!this.asleep && idle > 180000 && !this.anchor && !this.dragging && !this.game) this.sleep()
    if (idle < 1000) this.yawned = false
    if (now > this.nextTip) {
      this.nextTip = now + rand(50000, 80000)
      const tips = this.o.tips ?? []
      if (this.talkLevel === 'chatty' && tips.length && now - this.lastWhisper > 15000) this.chime(tips[Math.floor(Math.random() * tips.length)], 5000)
    }
    // Being hovered for a moment tickles
    if (this.hover && this.hoverSince && now - this.hoverSince > 1200 && now - this.lastTickle > 15000 && !this.anchor && !this.lurk) {
      this.lastTickle = now; this.setExpr('happy', 1400); this.emit(8); this.boopV += 6; this.say('Hehe, that tickles!', 1800)
    }
    // Notice a nearby cursor, and sometimes dodge a fast one
    const pd = Math.hypot(this.px - this.x, this.py - this.y)
    if (!this.dragging && !this.anchor && !this.hover && pd < 140 && !this.asleep && !this.lurk && !this.game) {
      if (this.expr === 'idle') this.expr = 'listening'
      const sp = Math.hypot(this.pv.x, this.pv.y)
      if (sp > 1400 && now - this.lastDodge > 8000 && Math.random() < 0.35 && !this.isSmall()) {
        this.lastDodge = now
        const ax = (this.x - this.px) / (pd || 1), ay = (this.y - this.py) / (pd || 1)
        this.perch = null
        this.tx = clamp(this.x + ax * 110, 70, innerWidth - 70); this.ty = clamp(this.y + ay * 80, this.o.topOffset() + 60, innerHeight - 70)
        this.vx += ax * 500; this.vy += ay * 400; this.setExpr('surprised', 800); this.say('Whoa, careful!', 1400)
      }
    } else if (this.expr === 'listening' && document.activeElement?.id !== 'guide-input') this.expr = 'idle'
    if (this.asleep && !this.reduce && Math.random() < dt * 1.1)
      this.particles.push({ kind: 'z', x: this.x + 28, y: this.y - 48, vx: rand(8, 18), vy: -24, life: 0, max: 2.4, size: 1, col: '' })
    if (now > this.nextWander) { this.wander(); this.scheduleWander() }
    // While lurking, now and then slide out to peek at the page, then tuck back in.
    if (this.lurk && !this.asleep && now > this.nextPeek) { this.nextPeek = now + rand(18000, 32000); this.peekUntil = now + 2400; this.glance = { x: innerWidth / 2, y: innerHeight / 2, until: now + 2400 } }
    if (now > this.nextFidget) { this.fidget(); this.nextFidget = now + rand(3000, 6000) }
    if (this.shot) this.updateShot(now, dt)
    else if (now > this.nextShot) this.tryShot(now)
    if (this.exprUntil && now > this.exprUntil) { this.exprUntil = 0; this.expr = this.asleep ? 'sleep' : 'idle' }
    this.assemble = Math.min(1, this.assemble + dt * 0.9)

    // The home card seat applies only when nothing more important is going on.
    const seatPt = !this.game && !this.excursion && !this.anchor && !this.lurk && !this.dragging ? this.seatPoint() : null
    this.setSeated(Boolean(seatPt))
    // Target: a guided excursion, the panel corner, a perch (tracks its element while scrolling), or dock
    if (this.game) {
      // Stand at home with a gentle sway, eyes on whatever the game points at.
      this.tx = this.game.home.x; this.ty = this.game.home.y
      const lk = this.game.look?.()
      if (lk) this.glance = { x: lk.x, y: lk.y, until: now + 400 }
    }
    if (this.excursion && now > this.excursion.until) {
      this.excursion = null
      if (this.anchor) { const fx = this.x, fy = this.y; this.tx = clamp(this.anchor.left - 40, 70, innerWidth - 70); this.ty = clamp(this.anchor.top + 10, this.o.topOffset() + 50, innerHeight - 70); this.startGlideFast(fx, fy) }
    }
    if (this.game) { /* positioned above */ } else if (this.excursion) {
      const pt = this.perchPoint({ el: this.excursion.el, kind: 'beside' })
      if (pt) { this.tx = pt.x; this.ty = clamp(pt.y, this.o.topOffset() + 60, innerHeight - 80) }
    } else if (this.anchor) {
      const small = this.isSmall()
      this.tx = small ? innerWidth - 60 : clamp(this.anchor.left - 40, 70, innerWidth - 70)
      this.ty = small ? clamp(this.anchor.top - 44, this.o.topOffset() + 40, innerHeight - 60) : clamp(this.anchor.top + 10, this.o.topOffset() + 50, innerHeight - 70)
    } else if (this.lurk) {
      this.lurkTarget(now)
    } else if (seatPt) {
      this.tx = seatPt.x; this.ty = seatPt.y
    } else if (this.perch) {
      const pt = this.perchPoint(this.perch)
      if (this.perch.kind === 'beside' || this.visible(pt)) { if (pt) { this.tx = pt.x; this.ty = clamp(pt.y, this.o.topOffset() + 60, innerHeight - 80) } }
      else this.goDock()
    } else if (this.motion === 'docked' || this.isSmall()) this.dockTarget()

    // Move: glide (smooth arc), spring (tracking/throws), or drag
    if (this.dragging) { /* pointer sets position */ }
    else if (this.reduce) { this.x = this.tx; this.y = this.ty }
    else if (this.glide) {
      const g = this.glide
      const k = clamp((now - g.t0) / g.dur, 0, 1), e = easeInOut(k)
      const nx = g.fx + (this.tx - g.fx) * e
      const ny = g.fy + (this.ty - g.fy) * e - Math.sin(Math.PI * k) * g.lift
      this.vx = (nx - this.x) / Math.max(dt, 0.001); this.vy = (ny - this.y) / Math.max(dt, 0.001)
      this.x = nx; this.y = ny
      if (k >= 1) { this.glide = null; this.vx *= 0.2; this.vy *= 0.2; this.boopV += 3 }
    } else {
      const stiff = this.asleep ? 40 : 70, damp = this.asleep ? 11 : 13
      this.vx += ((this.tx - this.x) * stiff - this.vx * damp) * dt
      this.vy += ((this.ty - this.y) * stiff - this.vy * damp) * dt
      this.x += this.vx * dt; this.y += this.vy * dt
      if (!this.lurk && (this.x < 50 || this.x > innerWidth - 50)) { this.vx *= -0.5; this.x = clamp(this.x, 50, innerWidth - 50) }
      if (this.y < this.o.topOffset() + 30 || this.y > innerHeight - 45) { this.vy *= -0.5; this.y = clamp(this.y, this.o.topOffset() + 30, innerHeight - 45) }
    }

    // Springs
    this.boopV += (-this.boop * 185 - this.boopV * 12) * dt; this.boop += this.boopV * dt
    const spreadRest = this.hover ? 0.12 : 0
    this.spreadV += (-(this.spread - spreadRest) * 120 - this.spreadV * 9) * dt; this.spread += this.spreadV * dt
    this.tiltV += (-this.tilt * 90 - this.tiltV * 10) * dt; this.tilt += this.tiltV * dt
    // Lurking: lean in from behind the edge, more upright when peeking out.
    const leanTo = this.lurk && !this.anchor && !this.excursion ? (this.lurk.side === 'right' ? -1 : 1) * (now < this.peekUntil || this.hover ? 0.22 : 0.42) : 0
    this.lean += (leanTo - this.lean) * Math.min(1, dt * 5)
    if (Math.abs(this.spinV) > 0.05) { this.spin += this.spinV * dt; this.spinV *= Math.pow(0.06, dt) } else { this.spinV = 0; this.spin *= Math.pow(0.001, dt) }
    this.droop += ((this.asleep ? 1 : 0) - this.droop) * Math.min(1, dt * 2.5)
    this.shake = Math.max(0, this.shake - dt * 1.6)
    this.ringPulse = Math.max(0, this.ringPulse - dt * 1.4)
    if (now < this.talkUntil) this.ringPulse = Math.max(this.ringPulse, 0.25 + 0.25 * Math.abs(Math.sin(now / 90)))

    // Blink
    if (!this.asleep) {
      if (!this.blinking && now >= this.nextBlink) this.blinking = true
      if (this.blinking) { this.blink += dt * 13; if (this.blink >= 1) { this.blink = 1; this.blinking = false; this.nextBlink = now + 2400 + Math.random() * 2600 } }
      else if (this.blink > 0) this.blink = Math.max(0, this.blink - dt * 11)
    }

    // Gaze: cited element, something it is looking at, or the pointer
    let lx = this.px, ly = this.py
    if (this.glance && now < this.glance.until) { lx = this.glance.x; ly = this.glance.y } else this.glance = null
    if (this.lookEl) { const r = this.lookEl.getBoundingClientRect(); lx = r.left + r.width / 2; ly = r.top + r.height / 2 }
    const rdx = clamp((lx - this.x) / 320, -1, 1), rdy = clamp((ly - this.y) / 320, -1, 1)
    this.gx += (rdx - this.gx) * Math.min(1, dt * 8); this.gy += (rdy - this.gy) * Math.min(1, dt * 8)

    // Gentle trail while gliding
    const speed = Math.hypot(this.vx, this.vy)
    if (speed > 160 && !this.reduce && Math.random() < 0.35)
      this.particles.push({ kind: 'trail', x: this.x + rand(-8, 8), y: this.y + rand(-8, 8), vx: -this.vx * 0.04, vy: -this.vy * 0.04, life: 0, max: 0.6, size: rand(2.5, 4.5), col: COLS[Math.floor(Math.random() * 3)] })

    const scale = this.isSmall() ? 0.7 : 0.9
    const stageT = `translate3d(${this.x.toFixed(1)}px, ${this.y.toFixed(1)}px, 0) scale(${scale})`
    if (stageT !== this.lastStage) { this.o.stage.style.transform = stageT; this.lastStage = stageT }
    const lurkingNow = Boolean(this.lurk && !this.anchor && !this.excursion)
    if (this.o.stage.classList.contains('lurking') !== lurkingNow) this.o.stage.classList.toggle('lurking', lurkingNow)
    this.placeWhisper(scale)
    this.draw(t, speed)
    this.drawFx(dt)
    this.raf = requestAnimationFrame(this.frame)
  }

  private placeWhisper(scale: number) {
    const w = this.o.whisper
    if (w.classList.contains('hide')) return
    // Only speak while visible: never leave a bubble floating without Zad.
    const offscreen = this.y < this.o.topOffset() + 10 || this.y > innerHeight + 10 || this.x < -40 || this.x > innerWidth + 40
    const vis = offscreen ? 'hidden' : ''
    if (vis !== this.wpos.vis) { w.style.visibility = vis; this.wpos.vis = vis }
    const r = 78 * scale
    let right = this.x > innerWidth * 0.52
    // Beside a paragraph: put the bubble on the far side, never over the text.
    if (this.perch?.kind === 'beside') right = this.perch.el.getBoundingClientRect().left > this.x
    const b = w.getBoundingClientRect(), ww = b.width || 220, wh = b.height || 38
    const left = clamp(right ? this.x - r - ww - 20 : this.x + r + 20, 12, innerWidth - ww - 12)
    const top = clamp(this.y - wh / 2 - 6, this.o.topOffset() + 8, innerHeight - wh - 12)
    // Only touch the DOM when something moved, so a resting bubble costs nothing.
    const wp = this.wpos, L = Math.round(left), T = Math.round(top)
    if (L !== wp.left) { w.style.left = L + 'px'; wp.left = L }
    if (T !== wp.top) { w.style.top = T + 'px'; wp.top = T }
    // The bubble's thought-dots point back at Zad.
    const side = left + ww / 2 < this.x ? 'w' : 'e'
    if (side !== wp.side) { w.dataset.side = side; wp.side = side }
    const tail = Math.round(clamp(this.y - top, 18, wh - 18))
    if (tail !== wp.tail) { w.style.setProperty('--tail-y', tail + 'px'); wp.tail = tail }
  }

  // ---------------------------------------------------------------- target practice
  // Now and then, when Zad is idle, a target pops up on the other side of the
  // screen. Zad aims and fires a crown shard at it: a hit shatters the target
  // and Zad celebrates; a miss sails past, the target wobbles and Zad looks
  // sheepish. Either way the shard grows back. No speech bubble, so it never
  // uses up Zad's talk budget.

  private scheduleShot() {
    const [a, b] = this.motion === 'lively' ? [45000, 75000] : [70000, 110000]
    this.nextShot = performance.now() + rand(a, b)
  }
  /** Play only when nothing else is going on; otherwise try again shortly. */
  private tryShot(now: number) {
    const lastScroll = this.scrollSamples[this.scrollSamples.length - 1]?.t ?? 0
    const busy = this.reduce || this.game || this.motion === 'docked' || this.anchor || this.excursion || this.dragging || this.asleep || this.lurk
      || this.selection || this.glide || this.hover || this.expr === 'dizzy' || now - this.lastDizzy < 3000 || now < this.talkUntil
      || !this.o.whisper.classList.contains('hide') || now - lastScroll < 1500
    if (this.shots.n >= 6) { this.nextShot = Infinity; return }
    if (busy || !this.startShot(now)) this.nextShot = now + rand(5000, 9000)
  }
  /** Starts the act. `hit` forces the outcome (for testing); returns false if there is no room. */
  private startShot(now: number, hit?: boolean) {
    const small = this.isSmall()
    const left = this.x > innerWidth / 2 // the target appears on the other side, above Zad
    const tx = innerWidth * (left ? rand(0.16, 0.36) : rand(0.64, 0.84))
    const top = this.o.topOffset() + 70
    const low = Math.min(this.y - 90, innerHeight * 0.55)
    const ty = low > top ? rand(top, low) : top + rand(0, 30)
    if (ty > innerHeight - 80 || Math.hypot(tx - this.x, ty - this.y) < 160) return false
    // Better aim after a miss: Zad is determined.
    const odds = this.shots.streak < 0 ? 0.75 : 0.6
    const shard = left ? (Math.random() < 0.7 ? 1 : 0) : (Math.random() < 0.7 ? 2 : 3)
    const p0 = { x: 0, y: 0 }
    this.shot = { phase: 'appear', t0: now, tx, ty, r: small ? 17 : 21, hit: hit ?? Math.random() < odds, shard, p0, p1: p0, p2: p0, dur: 0, proj: null, wobble: 0, gone: 0, poofAt: 0 }
    this.wake(true)
    this.setExpr('surprised', 700)
    this.vy -= 120; this.boopV += 4
    this.glance = { x: tx, y: ty, until: now + 3200 }
    this.emitAt(tx, ty, 6, 90)
    return true
  }
  /** Where a crown shard sits on screen right now. */
  private crownPoint(i: number): Pt {
    const k = UNIT * (this.isSmall() ? 0.7 : 0.9), sh = SHARDS[i]
    return { x: this.x + sh.x * k, y: this.y + sh.y * k }
  }
  /** How the launched crown shard looks: glowing and lifted while aiming, gone, then growing back. */
  private crownShard(i: number): { scale: number; lift: number; glow: number; turn: number } {
    const now = performance.now()
    const g = this.game
    if (g?.used.includes(i)) return { scale: 0, lift: 0, glow: 0, turn: 0 }
    if (g?.glow && g.glow.i === i && now < g.glow.until) {
      const left = (g.glow.until - now) / 1000
      return { scale: 1.4, lift: 12, glow: 1, turn: Math.sin(left * 40) * 0.05 }
    }
    if (g && g.charge === i) {
      const k = (now - g.chargeAt) / 1000, c = Math.min(1, k / 0.9)
      return { scale: 1 + c * 0.25, lift: c * 10, glow: 0.5 + c * 0.5 + Math.sin(k * 30) * 0.15 * c, turn: Math.sin(k * 40) * 0.06 * c }
    }
    const rg = this.regrow
    if (rg && rg.shards.includes(i)) {
      const k = (now - rg.t0) / 1000 - rg.shards.indexOf(i) * 0.12 // one after another
      if (k < 0) return { scale: 0, lift: 0, glow: 0, turn: 0 }
      const p = Math.min(1, k / 0.6)
      if (p >= 1 && rg.shards.every((_, n) => (now - rg.t0) / 1000 - n * 0.12 >= 0.6)) this.regrow = null
      return { scale: Math.max(0, easeOutBack(p)), lift: 0, glow: 1 - p, turn: 0 }
    }
    const sh = this.shot
    if (!sh || sh.shard !== i) return { scale: 1, lift: 0, glow: 0, turn: 0 }
    const k = (performance.now() - sh.t0) / 1000
    if (sh.phase === 'appear') return { scale: 1, lift: 0, glow: Math.min(1, k * 1.5) * 0.4, turn: 0 }
    if (sh.phase === 'aim') { const c = Math.min(1, k / 0.9); return { scale: 1 + c * 0.25, lift: c * 10, glow: 0.5 + c * 0.5 + Math.sin(k * 30) * 0.15 * c, turn: Math.sin(k * 40) * 0.06 * c } }
    if (sh.phase === 'regrow') { const g = Math.min(1, k / 0.6); return { scale: Math.max(0, easeOutBack(g)), lift: 0, glow: 1 - g, turn: 0 } }
    return { scale: 0, lift: 0, glow: 0, turn: 0 }
  }
  private emitAt(x: number, y: number, n: number, speed: number, cols = COLS) {
    if (this.reduce) return
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(speed * 0.4, speed)
      this.particles.push({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, life: 0, max: rand(0.5, 1.1), size: rand(2.5, 5), col: cols[i % cols.length] })
    }
  }
  private floatText(text: string, x: number, y: number, col: string, size = 17) {
    if (this.talkLevel === 'quiet') return
    this.particles.push({ kind: 'text', x, y, vx: 0, vy: -34, life: 0, max: 1.5, size: this.isSmall() ? size - 2 : size, col, text })
  }
  private updateShot(now: number, dt: number) {
    const sh = this.shot!
    const el = now - sh.t0
    const dark = document.documentElement.getAttribute('data-theme') === 'dark'
    // Interrupted (chat opened, dragged, shooed, sent to sleep, guiding): the target poofs and the shard grows back.
    if ((this.anchor || this.dragging || this.excursion || this.asleep || this.lurk) && sh.phase !== 'regrow') {
      if (sh.gone < 1) this.emitAt(sh.tx, sh.ty, 8, 120)
      sh.gone = 1; sh.proj = null; sh.phase = 'regrow'; sh.t0 = now
      return
    }
    sh.wobble = Math.max(0, sh.wobble - dt * 0.9)
    if (sh.phase === 'appear' && el > 650) {
      sh.phase = 'aim'; sh.t0 = now
      this.setExpr('listening', 1200)
      this.tiltV += (sh.tx < this.x ? 1 : -1) * 1.6 // lean back to take aim
    } else if (sh.phase === 'aim') {
      if (!this.reduce && Math.random() < dt * 14) { const c = this.crownPoint(sh.shard); this.particles.push({ kind: 'trail', x: c.x + rand(-10, 10), y: c.y + rand(-10, 10), vx: 0, vy: -30, life: 0, max: 0.45, size: rand(2, 3.5), col: SHARDS[sh.shard].col }) }
      if (el > 950) {
        // Fire along an arc. A miss is aimed past the target, beside it.
        const p0 = this.crownPoint(sh.shard), dir = sh.tx < p0.x ? -1 : 1
        const side = Math.random() < 0.5 ? -1 : 1
        const p2 = sh.hit ? { x: sh.tx, y: sh.ty } : { x: sh.tx + dir * rand(30, 50), y: sh.ty + side * rand(sh.r + 18, sh.r + 34) }
        const dist = Math.hypot(p2.x - p0.x, p2.y - p0.y)
        sh.p0 = p0; sh.p2 = p2; sh.p1 = { x: (p0.x + p2.x) / 2, y: Math.min(p0.y, p2.y) - clamp(dist * 0.35, 60, 160) }
        sh.dur = clamp(dist / 760, 0.5, 0.95) * 1000
        sh.proj = { x: p0.x, y: p0.y, ang: Math.atan2(p2.y - p0.y, p2.x - p0.x), alpha: 1, spin: 0, hist: [] }
        sh.phase = 'fly'; sh.t0 = now
        this.vx -= dir * 170; this.boopV += 6; this.spinV -= dir * 2.5 // recoil
        this.emitAt(p0.x, p0.y, 5, 110, [SHARDS[sh.shard].col, '#f0abfc'])
        this.glance = { x: sh.tx, y: sh.ty, until: now + sh.dur + 600 }
      }
    } else if (sh.phase === 'fly') {
      // A miss keeps flying past the target and fades out.
      const u = Math.max(0, el / sh.dur), end = sh.hit ? 1 : 1.45
      if (sh.proj) {
        const q = bez(sh.p0, sh.p1, sh.p2, Math.min(u, end))
        sh.proj.ang = Math.atan2(q.y - sh.proj.y, q.x - sh.proj.x) || sh.proj.ang
        sh.proj.x = q.x; sh.proj.y = q.y
        sh.proj.alpha = u > 1 ? Math.max(0, 1 - (u - 1) / (end - 1)) : 1
        // Remember the recent path for the streak, and spin the prism on its long axis.
        sh.proj.hist.push({ x: q.x, y: q.y }); if (sh.proj.hist.length > 14) sh.proj.hist.shift()
        sh.proj.spin += dt * 16
        // A little glitter shed along the way.
        if (!this.reduce && Math.random() < 0.3) this.particles.push({ kind: 'spark', x: q.x, y: q.y, vx: rand(-40, 40), vy: rand(-60, 10), life: 0, max: rand(0.35, 0.6), size: rand(1.4, 2.4), col: Math.random() < 0.5 ? SHARDS[sh.shard].col : '#f0abfc' })
      }
      if (sh.hit && u >= 1) {
        // Bullseye: the target shatters.
        sh.proj = null; sh.gone = 1
        this.emitAt(sh.tx, sh.ty, 22, 260)
        this.particles.push({ kind: 'ring', x: sh.tx, y: sh.ty, vx: 0, vy: 0, life: 0, max: 0.6, size: sh.r, col: '#f0abfc' })
        this.particles.push({ kind: 'ring', x: sh.tx, y: sh.ty, vx: 0, vy: 0, life: 0, max: 0.8, size: sh.r * 0.5, col: '#38bdf8' })
        this.shots.n++
        this.shots.streak = Math.max(0, this.shots.streak) + 1
        const hat = this.shots.streak >= 3
        if (hat) { this.shots.streak = 0; this.emitAt(sh.tx, sh.ty, 26, 340, ['#fde68a', '#f472b6', '#38bdf8', '#c084fc']) }
        store.set('zad-shots', this.shots)
        this.floatText(hat ? 'Hat trick!' : HIT_LINES[Math.floor(Math.random() * HIT_LINES.length)], sh.tx, sh.ty - sh.r - 16, dark ? '#f0abfc' : '#9333ea', hat ? 20 : 17)
        this.setExpr('happy', 1800); this.vy -= 240; this.spinV += 9; this.ringPulse = 1; this.emit(8)
        sh.phase = 'result'; sh.t0 = now
        window.dispatchEvent(new CustomEvent('zad:practice', { detail: { hit: true } }))
      } else if (!sh.hit && u >= 0.8 && !sh.poofAt) {
        // Whoosh, right past it.
        sh.wobble = 1; sh.poofAt = now + 1100
        this.shots.n++; this.shots.streak = -1; store.set('zad-shots', this.shots)
        this.floatText(MISS_LINES[Math.floor(Math.random() * MISS_LINES.length)], sh.tx, sh.ty - sh.r - 16, dark ? '#7dd3fc' : '#0369a1')
        this.setExpr('worried', 1700); this.tiltV += (Math.random() < 0.5 ? 1 : -1) * 2.6
        window.setTimeout(() => { if (this.shot === sh) this.spreadV += 3 }, 600) // sheepish shrug
      }
      if (!sh.hit && u >= end) { sh.proj = null; sh.phase = 'result'; sh.t0 = now }
    } else if (sh.phase === 'result') {
      // After a miss the target bounces as if laughing, then poofs away.
      if (sh.poofAt && now > sh.poofAt && sh.gone === 0) { sh.gone = 0.001; this.emitAt(sh.tx, sh.ty, 10, 120) }
      if (sh.gone > 0 && sh.gone < 1) sh.gone = Math.min(1, sh.gone + dt * 3)
      if (el > (sh.hit ? 700 : 1100) && sh.gone >= 1) {
        sh.phase = 'regrow'; sh.t0 = now
        const c = this.crownPoint(sh.shard); this.emitAt(c.x, c.y, 5, 80, [SHARDS[sh.shard].col])
      }
    } else if (sh.phase === 'regrow' && el > 650) {
      this.shot = null
      this.scheduleShot()
    }
  }
  private drawShot(c: CanvasRenderingContext2D, dark: boolean) {
    const sh = this.shot!, now = performance.now()
    // The target: prism rings with a glowing centre, bobbing in place.
    if (sh.gone < 1) {
      const appear = sh.phase === 'appear' ? easeOutElastic(Math.min(1, (now - sh.t0) / 550)) : 1
      const laugh = sh.poofAt && sh.gone === 0 ? Math.abs(Math.sin(now / 70)) * 4 : 0
      const sc = appear * (1 - sh.gone)
      c.save()
      c.translate(sh.tx + Math.sin(now / 45) * sh.wobble * 7, sh.ty + Math.sin(now / 420) * 4 - laugh)
      c.rotate(Math.sin(now / 60) * sh.wobble * 0.35 + Math.sin(now / 900) * 0.08)
      c.scale(sc, sc)
      drawTarget(c, sh.r, dark, now)
      c.restore()
    }
    // The flying shard: the same faceted prism as on Zad's crown, bigger, tip
    // first, spinning on its long axis, with a thin prism streak behind it.
    const pj = sh.proj
    if (pj && pj.alpha > 0) {
      const s = SHARDS[sh.shard], k = this.isSmall() ? 1.05 : 1.3 // canvas units to px: about 30px long
      drawStreak(c, pj.hist, pj, s.col, k, pj.alpha)
      drawPrism(c, { x: pj.x, y: pj.y, ang: pj.ang, spin: pj.spin, k, alpha: pj.alpha }, s)
    }
  }

  // ---------------------------------------------------------------- drawing
  private draw(t: number, speed: number) {
    const ctx = this.ctx
    ctx.clearRect(0, 0, 360, 360)
    ctx.save(); ctx.translate(180, 180)
    const talking = performance.now() < this.talkUntil
    const bob = Math.sin(t * (this.asleep ? 1.3 : 2.6)) * (this.asleep ? 3 : 5) + (talking ? Math.sin(t * 17) * 1.4 : 0)
    // Contact shadow
    ctx.save(); ctx.translate(0, 72); const ss = 1 - bob * 0.018; ctx.scale(ss, ss)
    const dark = document.documentElement.getAttribute('data-theme') === 'dark'
    const sg = ctx.createRadialGradient(0, 0, 4, 0, 0, 48)
    sg.addColorStop(0, dark ? 'rgba(0,0,0,.56)' : 'rgba(15,23,42,.2)'); sg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = sg; ctx.globalAlpha = this.assemble; ctx.beginPath(); ctx.ellipse(0, 0, 48, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore()
    // Body transform: bob, spin, tilt, lean into motion, shake, squash and stretch
    const stretch = Math.min(0.18, speed / 3200) + this.boop * 0.024, va = Math.atan2(this.vy, this.vx)
    ctx.translate(Math.sin(t * 60) * this.shake * 4, bob)
    ctx.rotate(this.spin + this.tilt + this.lean + clamp(this.vx / 3200, -0.22, 0.22))
    if (stretch > 0.004) { ctx.rotate(va); ctx.scale(1 + stretch, 1 - stretch * 0.72); ctx.rotate(-va) }
    this.renderGem(t, this.gx, this.gy, dark)
    if (this.expr === 'dizzy') this.drawStars(t)
    ctx.restore()
  }
  /** Little stars circling the crown while dizzy. */
  private drawStars(t: number) {
    const ctx = this.ctx
    for (let k = 0; k < 3; k++) {
      const a = t * 4.2 + (k * Math.PI * 2) / 3, x = Math.cos(a) * 42, y = -84 + Math.sin(a) * 9
      const front = Math.sin(a) > 0
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 6 + k); ctx.globalAlpha = front ? 1 : 0.55
      const r = front ? 6.5 : 5
      ctx.fillStyle = ['#fde68a', '#f0abfc', '#7dd3fc'][k]; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8
      ctx.beginPath()
      for (let j = 0; j < 8; j++) { const rr = j % 2 ? r * 0.4 : r; const aa = (j * Math.PI) / 4; ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr) }
      ctx.closePath(); ctx.fill(); ctx.restore()
    }
  }

  private poly(pts: number[][], fill: string | null, stroke: string | null = null, lw = 1.2) {
    const ctx = this.ctx
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
    ctx.closePath()
    if (fill) { ctx.fillStyle = fill; ctx.fill() }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke() }
  }

  private renderGem(t: number, gx: number, gy: number, dark: boolean) {
    const ctx = this.ctx, expr = this.expr, a = this.assemble
    const backX = -gx * 12, backY = -gy * 9, faceX = gx * 14, faceY = gy * 10
    const ringSpeed = 2.1 + this.satBoost * 3 - (expr === 'sleep' ? 1.6 : 0)
    const ringR = 68 * (0.6 + 0.4 * a) * (1 + this.ringPulse * 0.12)

    // Ring, back half
    ctx.save(); ctx.globalAlpha = a; ctx.rotate(-0.28 + gx * 0.15)
    ctx.strokeStyle = dark ? 'rgba(56,189,248,.45)' : 'rgba(2,132,199,.45)'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.ellipse(0, 4, ringR, 19, 0, Math.PI, Math.PI * 2); ctx.stroke(); ctx.restore()

    // Crown shards
    ctx.save(); ctx.translate(backX * 0.7, backY * 0.7)
    const shards = SHARDS
    const orbit = expr === 'thinking' ? t * 2.2 : 0
    shards.forEach((s, i) => {
      const bob = Math.sin(t * (expr === 'sleep' ? 1.1 : 3.4) + i * 1.1) * 3.5
      const out = 1 + this.spread * 1.4 + (1 - a) * 4
      let sx = s.x * out, sy = s.y * out
      if (orbit) { // shards circle the head while thinking
        const ang = Math.atan2(s.y, s.x) + orbit, rad = Math.hypot(s.x, s.y) * 1.08
        sx = Math.cos(ang) * rad; sy = Math.sin(ang) * rad * 0.55 - 30
      }
      const cs = this.crownShard(i)
      if (cs.scale < 0.02) return
      ctx.save()
      ctx.translate(sx + gx * 6, sy + bob + gy * 4 + this.droop * 18 - cs.lift)
      ctx.rotate(s.rot + gx * 0.12 + this.spread * (i % 2 ? 2 : -2) + this.droop * (i < 2 ? -0.6 : 0.6) + (orbit ? orbit : 0) + cs.turn)
      ctx.scale(cs.scale, cs.scale)
      ctx.globalAlpha = Math.min(1, a * 1.4)
      if (cs.glow) { ctx.shadowColor = s.col; ctx.shadowBlur = 16 * cs.glow }
      this.poly([[0, -s.h * 0.55], [s.w, 0], [0, s.h * 0.45]], s.col, 'rgba(255,255,255,.35)', 1)
      ctx.shadowBlur = 0
      this.poly([[0, -s.h * 0.55], [0, s.h * 0.45], [-s.w, 0]], '#312e81')
      ctx.restore()
    })
    ctx.restore()

    // Body
    ctx.save(); const bs = 0.4 + 0.6 * a; ctx.scale(bs, bs); ctx.globalAlpha = a
    ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(42, -12); ctx.lineTo(36, 26); ctx.lineTo(0, 46); ctx.lineTo(-36, 26); ctx.lineTo(-42, -12); ctx.closePath()
    const g = ctx.createRadialGradient(-10 + faceX * 0.3, -14 + faceY * 0.3, 5, 0, 0, 56)
    g.addColorStop(0, '#312e81'); g.addColorStop(0.55, '#1b1936'); g.addColorStop(1, '#0f0e1d')
    ctx.fillStyle = g; ctx.fill()
    const rim = ctx.createLinearGradient(-42, -42, 42, 46)
    rim.addColorStop(0, '#38bdf8'); rim.addColorStop(0.5, '#c084fc'); rim.addColorStop(1, '#f472b6')
    ctx.strokeStyle = rim; ctx.lineWidth = 2.1 + this.ringPulse * 1.2; ctx.stroke()
    ctx.strokeStyle = 'rgba(192,132,252,.16)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(faceX * 0.6, 46); ctx.moveTo(-42, -12); ctx.lineTo(42, -12); ctx.stroke()
    const sweep = ((t * 0.3) % 1.8) - 0.3
    if (sweep > 0 && sweep < 1 && expr !== 'sleep') {
      ctx.save(); ctx.clip()
      const sx = -50 + sweep * 100
      const sh = ctx.createLinearGradient(sx - 14, 0, sx + 14, 0)
      sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,255,.16)'); sh.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = sh; ctx.fillRect(sx - 14, -50, 28, 100); ctx.restore()
    }
    ctx.restore()

    // Eyes
    ctx.save(); ctx.translate(faceX, faceY); ctx.globalAlpha = a
    const blinkY = Math.max(0.08, 1 - this.blink)
    ;[-16.5, 16.5].forEach((ex, i) => {
      ctx.save(); ctx.translate(ex, 0)
      const col = i === 0 ? '#38bdf8' : '#e879f9'
      ctx.lineCap = 'round'
      if (expr === 'happy') {
        ctx.strokeStyle = col; ctx.lineWidth = 3.4
        ctx.beginPath(); ctx.moveTo(-7, 3); ctx.lineTo(0, -4); ctx.lineTo(7, 3); ctx.stroke()
      } else if (expr === 'sleep') {
        ctx.strokeStyle = col; ctx.lineWidth = 3
        ctx.beginPath(); ctx.moveTo(-7, 0); ctx.quadraticCurveTo(0, 5, 7, 0); ctx.stroke()
      } else if (expr === 'dizzy') {
        // Spinning spiral eyes, turning in opposite directions.
        ctx.rotate(t * 9 * (i === 0 ? 1 : -1))
        ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.shadowColor = col; ctx.shadowBlur = 8
        ctx.beginPath()
        for (let a = 0; a < Math.PI * 4.2; a += 0.18) { const r = 0.6 + a * 0.68; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y) }
        ctx.stroke(); ctx.shadowBlur = 0
      } else {
        const big = expr === 'surprised' ? 1.35 : this.hover || expr === 'listening' ? 1.12 : 1
        ctx.scale(big, blinkY * big * (expr === 'worried' ? 0.8 : 1))
        if (expr === 'worried') ctx.rotate(i === 0 ? 0.25 : -0.25)
        ctx.shadowColor = col; ctx.shadowBlur = 12
        this.poly([[0, -9.5], [8.5, 0], [0, 9.5], [-8.5, 0]], col); ctx.shadowBlur = 0
        const px = gx * 2.2, py = gy * 1.8 + (expr === 'thinking' ? -2.5 : 0)
        ctx.fillStyle = '#090d16'; ctx.beginPath(); ctx.arc(px, py, expr === 'surprised' ? 2.4 : 3.6, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px - 1.2, py - 1.3, 1.4, 0, Math.PI * 2); ctx.fill()
      }
      ctx.restore()
    })
    ctx.restore()

    // Mouth: a small line, opening and closing while Zad talks; a smile when happy
    ctx.save(); ctx.translate(faceX, faceY + 17); ctx.globalAlpha = a
    const talkingNow = performance.now() < this.talkUntil
    ctx.strokeStyle = '#e9d5ff'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'
    if (talkingNow) {
      const open = 1.5 + Math.abs(Math.sin(t * 14)) * 4 + Math.abs(Math.sin(t * 23)) * 1.5
      ctx.fillStyle = '#e9d5ff'; ctx.beginPath(); ctx.ellipse(0, 0, 5, open / 2, 0, 0, Math.PI * 2); ctx.fill()
    } else if (expr === 'happy' || expr === 'listening') {
      ctx.beginPath(); ctx.moveTo(-6, -1); ctx.quadraticCurveTo(0, 5, 6, -1); ctx.stroke()
    } else if (expr === 'surprised') {
      ctx.beginPath(); ctx.arc(0, 1, 3, 0, Math.PI * 2); ctx.stroke()
    } else if (expr === 'worried') {
      ctx.beginPath(); ctx.moveTo(-5, 2); ctx.quadraticCurveTo(0, -2, 5, 2); ctx.stroke()
    } else if (expr === 'dizzy') {
      ctx.beginPath(); for (let x = -7; x <= 7; x += 1) { const y = Math.sin(x * 0.9 + t * 10) * 1.8; if (x === -7) ctx.moveTo(x, y); else ctx.lineTo(x, y) } ctx.stroke()
    } else if (expr !== 'sleep') {
      ctx.globalAlpha = a * 0.7; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(4, 0); ctx.stroke()
    }
    ctx.restore()

    // Ring, front half, and satellite
    ctx.save(); ctx.globalAlpha = a; ctx.rotate(-0.28 + gx * 0.15)
    ctx.strokeStyle = dark ? 'rgba(192,132,252,.78)' : 'rgba(147,51,234,.72)'; ctx.lineWidth = 2.2 + this.ringPulse
    ctx.beginPath(); ctx.ellipse(0, 4, ringR, 19, 0, 0, Math.PI); ctx.stroke()
    const sa = t * ringSpeed, sx = Math.cos(sa) * ringR, sy = Math.sin(sa) * 19 + 4
    if (Math.sin(sa) > -0.2) { ctx.fillStyle = '#f0abfc'; ctx.shadowColor = '#e879f9'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(sx, sy, 3.8, 0, Math.PI * 2); ctx.fill() }
    ctx.restore()

    if (expr === 'thinking') {
      for (let i = 0; i < 3; i++) {
        const an = t * 4.4 + (i * Math.PI * 2) / 3
        ctx.fillStyle = i % 2 === 0 ? '#c084fc' : '#38bdf8'
        ctx.beginPath(); ctx.arc(Math.cos(an) * 20, -78 + Math.sin(an) * 5, 2.6, 0, Math.PI * 2); ctx.fill()
      }
    }
  }

  private drawFx(dt: number) {
    const c = this.fctx
    // Nothing to show: leave the full-screen layer alone (clearing it every
    // frame makes the browser repaint and re-upload the whole screen).
    if (!this.beam && !this.shot && !this.particles.length) {
      if (!this.fxClean) { c.clearRect(0, 0, innerWidth, innerHeight); this.fxClean = true }
      return
    }
    this.fxClean = false
    c.clearRect(0, 0, innerWidth, innerHeight)
    if (this.beam && performance.now() < this.beam.until) {
      const r = this.beam.el.getBoundingClientRect()
      const toRight = this.x > r.right, ex = toRight ? r.right + 4 : r.left - 4
      const ox = this.x + (toRight ? -22 : 22), oy = this.y - 4
      const fade = Math.min(1, (this.beam.until - performance.now()) / 600), pulse = 0.85 + Math.sin(performance.now() / 120) * 0.15
      const grad = c.createLinearGradient(ox, oy, ex, r.top + r.height / 2)
      grad.addColorStop(0, `rgba(192,132,252,${0.7 * fade * pulse})`); grad.addColorStop(1, `rgba(255,214,102,${0.3 * fade})`)
      c.fillStyle = grad
      c.beginPath(); c.moveTo(ox, oy); c.lineTo(ex, r.top - 4); c.lineTo(ex, r.bottom + 4); c.closePath(); c.fill()
      c.save(); c.shadowColor = '#e879f9'; c.shadowBlur = 10; c.strokeStyle = `rgba(240,171,252,${0.85 * fade})`; c.lineWidth = 1.4
      c.beginPath(); c.moveTo(ox, oy); c.lineTo(ex, r.top - 4); c.moveTo(ox, oy); c.lineTo(ex, r.bottom + 4); c.stroke()
      c.fillStyle = `rgba(255,255,255,${fade})`; c.beginPath(); c.arc(ox, oy, 3.5 * pulse, 0, Math.PI * 2); c.fill(); c.restore()
    } else if (this.beam) { this.beam = null; this.lookEl = null }
    const dark = document.documentElement.getAttribute('data-theme') === 'dark'
    if (this.shot) this.drawShot(c, dark)
    this.particles = this.particles.filter((p) => (p.life += dt) < p.max)
    // Safety cap: on a slow or stalled page, never let effects pile up.
    if (this.particles.length > 220) this.particles.splice(0, this.particles.length - 220)
    for (const p of this.particles) {
      const k = 1 - p.life / p.max
      p.x += p.vx * dt; p.y += p.vy * dt
      if (p.kind === 'spark') {
        p.vy += 380 * dt; c.globalAlpha = k; c.fillStyle = p.col
        c.beginPath(); c.moveTo(p.x, p.y - p.size); c.lineTo(p.x + p.size * 0.6, p.y); c.lineTo(p.x, p.y + p.size); c.lineTo(p.x - p.size * 0.6, p.y); c.fill()
      } else if (p.kind === 'trail') { c.globalAlpha = k * 0.6; c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.size * k, 0, Math.PI * 2); c.fill() }
      else if (p.kind === 'ring') {
        c.globalAlpha = k * 0.9; c.strokeStyle = p.col; c.lineWidth = 2.5 * k + 0.5
        c.beginPath(); c.arc(p.x, p.y, p.size + (1 - k) * 46, 0, Math.PI * 2); c.stroke()
      } else if (p.kind === 'text') {
        // Pops in, floats up and fades.
        const pop = Math.min(1, p.life / 0.18), sc = 0.6 + 0.4 * easeOutBack(pop)
        c.font = `800 ${p.size}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'
        const half = c.measureText(p.text ?? '').width / 2 + 10 // keep the words on screen
        c.save(); c.translate(clamp(p.x, half, innerWidth - half), Math.max(p.y, this.o.topOffset() + 16)); c.scale(sc, sc); c.globalAlpha = Math.min(1, k * 1.6)
        c.lineWidth = 4; c.strokeStyle = dark ? 'rgba(9,13,18,.85)' : 'rgba(255,255,255,.9)'; c.strokeText(p.text ?? '', 0, 0)
        c.fillStyle = p.col; c.fillText(p.text ?? '', 0, 0); c.restore()
      }
      else { c.globalAlpha = k; c.fillStyle = dark ? '#c7d2fe' : '#4f46e5'; c.font = `600 ${12 + (1 - k) * 8}px system-ui`; c.fillText('z', p.x, p.y) }
    }
    c.globalAlpha = 1
  }
}
