'use client'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { SHARDS, type Pt } from './prism'
import { zad } from './Zad'
import type { GameId } from './ZadGame'

/**
 * Shard Echo: a memory game played on Zad's own crown. Zad lights its four
 * crown shards in a sequence (the big shards below mirror them); the visitor
 * repeats it. Every round adds one step and plays a little faster. One wrong
 * tap ends the run, and Zad replays the right sequence slowly.
 */

const KEY = 'zad-echo'
const SOUND_KEY = 'zad-echo-sound'
type Rec = { played: number; best: number }
const readRec = (): Rec => { try { return { played: 0, best: 0, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return { played: 0, best: 0 } } }
const pick = (xs: string[]) => xs[Math.floor(Math.random() * xs.length)]
const chance = (p: number) => Math.random() < p
const randomShard = () => Math.floor(Math.random() * 4)
const NAMES = ['purple', 'blue', 'pink', 'violet']
// A soft note per shard (E, G, B, D), so the sequence can be heard as well as seen.
const NOTES = [329.6, 392.0, 493.9, 587.3]

const LINES = {
  start: ['Watch my shards, then copy me!', 'Memory time! Watch closely.', 'I light them up, you repeat. Ready?'],
  good: ['Nice! One more.', "You're good at this!", 'Okay, now it gets harder.', 'Still with me?', 'Show-off.'],
  wrong: ['Oops! Not that one.', 'So close!', 'Ooh, my shards got tangled.'],
}
const milestone: Record<number, string> = { 5: 'Five! Impressive memory.', 8: 'Eight?! My shards are getting dizzy.', 12: 'Twelve. Are you secretly a computer?' }

export default function Echo({ onExit, onSwitch }: { onExit: () => void; onSwitch: (g: GameId) => void }) {
  const [seq, setSeq] = useState<number[]>([])
  const [phase, setPhase] = useState<'intro' | 'show' | 'input' | 'over'>('intro')
  const [lit, setLit] = useState<number | null>(null)
  const [wrong, setWrong] = useState<number | null>(null)
  const [step, setStep] = useState(0)
  const [best, setBest] = useState(0)
  const [result, setResult] = useState<{ score: number; best: number; newBest: boolean } | null>(null)
  const [caption, setCaption] = useState('Watch closely')
  const [announce, setAnnounce] = useState('Shard Echo. Watch the shards light up, then repeat the sequence.')
  const [sound, setSound] = useState(false)
  const btns = useRef<(HTMLButtonElement | null)[]>([])
  const ring = useRef<HTMLDivElement>(null)
  const timers = useRef<number[]>([])
  const audio = useRef<AudioContext | null>(null)
  const seqRef = useRef<number[]>([])
  const againBtn = useRef<HTMLButtonElement>(null)

  const after = useCallback((ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, ms)) }, [])
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  const center = useCallback((i: number): Pt => { const r = btns.current[i]?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 } }, [])
  const soundOn = useRef(false)
  useEffect(() => { soundOn.current = sound }, [sound])

  /** Light one shard: the big button and Zad's matching crown shard, with its note. */
  const flash = useCallback((i: number, ms: number) => {
    setLit(i)
    zad.current?.gameGlow(i, ms)
    zad.current?.gameLook(() => center(i))
    if (soundOn.current) {
      try {
        const ctx = audio.current ?? (audio.current = new AudioContext())
        const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime
        o.type = 'sine'; o.frequency.value = NOTES[i]
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.14, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000 + 0.15)
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + ms / 1000 + 0.2)
      } catch { /* no audio: the lights are enough */ }
    }
    after(ms, () => setLit((x) => (x === i ? null : x)))
  }, [after, center])

  /** Zad plays the sequence, a little faster each round. */
  const play = useCallback((s: number[], slow = false) => {
    setPhase('show'); setStep(0); setCaption(slow ? 'This was the sequence' : 'Watch closely'); setAnnounce(slow ? 'Here is the sequence again.' : `Round ${s.length}. Watch.`)
    zad.current?.gameThink(false)
    const on = slow ? 520 : Math.max(240, 520 - s.length * 22)
    const gap = slow ? 260 : Math.max(100, 220 - s.length * 9)
    s.forEach((i, n) => after(450 + n * (on + gap), () => flash(i, on)))
    const done = 450 + s.length * (on + gap)
    if (!slow) after(done, () => { setPhase('input'); setCaption('Your turn'); setAnnounce(`Your turn. Repeat ${s.length} ${s.length === 1 ? 'shard' : 'shards'}.`); zad.current?.gameLook(null); zad.current?.gameReact('your-turn') })
    return done
  }, [after, flash])

  const nextRound = useCallback((prev: number[]) => {
    const s = [...prev, randomShard()]
    seqRef.current = s; setSeq(s)
    play(s)
  }, [play])

  const start = useCallback(() => {
    clearTimers(); setResult(null); setWrong(null); setSeq([]); seqRef.current = []
    setPhase('intro'); setCaption('Watch closely')
    zad.current?.regrowCrown()
    after(500, () => zad.current?.gameSay(pick(LINES.start), 2400))
    after(1500, () => nextRound([]))
  }, [after, nextRound])

  // Setup: Zad floats above the shards; the best score and sound choice come from this browser.
  useEffect(() => {
    const engine = zad.current
    if (!engine) return
    const home = (): Pt => { const r = ring.current?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top - (innerWidth < 700 ? 70 : 96) } : { x: innerWidth / 2, y: innerHeight * 0.3 } }
    engine.enterGame(home())
    const onResize = () => engine.setGameHome(home())
    window.addEventListener('resize', onResize)
    const t = timers.current
    return () => { window.removeEventListener('resize', onResize); t.forEach(clearTimeout); audio.current?.close().catch(() => {}); engine.exitGame() }
  }, [])
  useEffect(() => {
    // Saved settings, read once the game is on screen (timers only, never during render).
    after(0, () => { setBest(readRec().best); try { setSound(localStorage.getItem(SOUND_KEY) === '1') } catch { /* private mode */ } })
    after(0, start)
  }, [after, start])

  /** The visitor taps a shard. */
  const tap = (i: number) => {
    if (phase !== 'input') return
    flash(i, 260)
    const s = seqRef.current
    if (s[step] !== i) {
      // Wrong: shake, a worried Zad, then the right sequence slowly.
      setWrong(i); setPhase('show'); setCaption('Oops!')
      zad.current?.gameReact('zad-miss'); zad.current?.gameSay(pick(LINES.wrong), 2000)
      const score = s.length - 1
      setAnnounce(`Wrong shard. You remembered ${score}.`)
      after(900, () => { setWrong(null); const t = play(s, true); after(t + 300, () => finish(score)) })
      return
    }
    if (step + 1 < s.length) { setStep(step + 1); return }
    // Round complete.
    setPhase('show'); setCaption('Nice!')
    const n = s.length
    zad.current?.gameReact(n % 4 === 0 ? 'zad-bullseye' : 'you-hit')
    const line = milestone[n] ?? (chance(0.35) ? pick(LINES.good) : null)
    if (line) after(200, () => zad.current?.gameSay(line, 2200))
    after(900, () => nextRound(s))
  }

  const finish = (score: number) => {
    const rec = readRec()
    const newBest = score > rec.best
    const next = { played: rec.played + 1, best: Math.max(rec.best, score) }
    try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* private mode */ }
    setBest(next.best)
    setResult({ score, best: next.best, newBest })
    setPhase('over'); setCaption(newBest ? 'New record!' : 'Game over')
    zad.current?.gameReact(newBest && score > 0 ? 'you-win' : 'draw')
    zad.current?.gameSay(newBest && score > 0 ? `New record: ${score}! Can you beat it?` : `You remembered ${score}. Again?`, 2800)
    after(300, () => againBtn.current?.focus())
  }

  // Keys 1-4 play the shards.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = ['1', '2', '3', '4'].indexOf(e.key)
      if (n >= 0 && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); btns.current[n]?.click() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const toggleSound = () => { const v = !sound; setSound(v); try { localStorage.setItem(SOUND_KEY, v ? '1' : '0') } catch { /* private mode */ } }

  return (
    <>
      <div className="duel-hud">
        <div className="duel-side zad"><span className="who">Round</span><b key={'r' + seq.length}>{Math.max(1, seq.length)}</b></div>
        <div className="duel-mid">Shard Echo</div>
        <div className="duel-side you"><b>{best}</b><span className="who">Best</span></div>
      </div>
      {caption && <p className="duel-caption" key={caption}>{caption}</p>}
      <button type="button" className="echo-sound" onClick={toggleSound} aria-pressed={sound} aria-label={sound ? 'Turn sound off' : 'Turn sound on'}>
        <span aria-hidden="true">{sound ? '♪ On' : '♪ Off'}</span>
      </button>

      <div className={'echo ' + phase} ref={ring}>
        <div className="echo-crown" role="group" aria-label="Zad's crown shards">
          {SHARDS.map((s, i) => (
            <button
              key={i}
              ref={(el) => { btns.current[i] = el }}
              type="button"
              className={'echo-shard' + (lit === i ? ' lit' : '') + (wrong === i ? ' wrong' : '')}
              style={{ '--c': s.col, '--r': `${s.rot}rad`, '--y': `${(Math.abs(s.x) > 20 ? 1 : 0) * 26}px` } as CSSProperties}
              aria-label={`${NAMES[i]} shard (${i + 1})`}
              aria-disabled={phase !== 'input'}
              onClick={() => tap(i)}
            >
              <svg viewBox="0 0 60 120" aria-hidden="true">
                <polygon className="face" points="30,4 56,62 30,116" />
                <polygon className="side" points="30,4 30,116 4,62" />
                <polygon className="glint" points="30,12 42,40 30,34" />
              </svg>
              <span className="echo-key" aria-hidden="true">{i + 1}</span>
            </button>
          ))}
        </div>
        {phase === 'input' && seq.length > 0 && (
          <div className="echo-progress" aria-hidden="true">
            {seq.map((_, n) => <i key={n} className={n < step ? 'done' : ''} />)}
          </div>
        )}
        {result && (
          <div className="ttt-end" role="group" aria-label="Game over">
            <p className="ttt-end-title">{result.newBest && result.score > 0 ? `New record: ${result.score}!` : `You remembered ${result.score}`}</p>
            {!result.newBest && result.best > 0 && <p className="duel-record">Your best: {result.best}</p>}
            <div className="duel-actions">
              <button ref={againBtn} type="button" className="btn btn-primary" onClick={start}>Play again</button>
              <button type="button" className="btn btn-outline" onClick={() => onSwitch('duel')}>Prism Duel</button>
              <button type="button" className="duel-link" onClick={onExit}>Back to the site</button>
            </div>
          </div>
        )}
      </div>
      <p className="sr-only" aria-live="polite">{announce}</p>
    </>
  )
}

