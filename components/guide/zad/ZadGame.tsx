'use client'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { PrismDuel, type DuelView } from './duel'
import { SHARDS } from './prism'
import { zad } from './Zad'

/**
 * Prism Duel's overlay: the play area (a full-screen canvas), the scoreboard,
 * round banners and the result card. Loaded only when a visitor chooses to
 * play. While it is open the page behind is inert and does not scroll, and
 * everything goes back exactly as it was on exit.
 */
export default function ZadGame({ onExit }: { onExit: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const duel = useRef<PrismDuel | null>(null)
  const rematchBtn = useRef<HTMLButtonElement>(null)
  const area = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<DuelView | null>(null)
  const exit = useRef(onExit)
  useEffect(() => { exit.current = onExit }, [onExit])

  useEffect(() => {
    const engine = zad.current
    if (!engine || !canvas.current) { exit.current(); return }
    const root = document.documentElement
    const before = { overflow: root.style.overflow, scroll: scrollY, focus: document.activeElement as HTMLElement | null }
    root.style.overflow = 'hidden'
    // Everything behind the game is inert (no clicks, no keyboard focus).
    const host = document.getElementById('zad-duel-root')
    const others = [...document.body.children].filter((el) => el !== host && !el.hasAttribute('inert')) as HTMLElement[]
    others.forEach((el) => el.setAttribute('inert', ''))
    const d = new PrismDuel(canvas.current, engine, setView)
    duel.current = d
    if (process.env.NODE_ENV !== 'production') (window as unknown as { __duel?: PrismDuel }).__duel = d
    d.start()
    area.current?.focus({ preventScroll: true })
    return () => {
      d.destroy(); duel.current = null
      others.forEach((el) => el.removeAttribute('inert'))
      root.style.overflow = before.overflow
      scrollTo({ top: before.scroll, behavior: 'instant' as ScrollBehavior })
      before.focus?.focus?.({ preventScroll: true })
    }
  }, [])

  // Esc quits; arrows and Space aim and fire on the visitor's turn.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); exit.current(); return }
      if ((e.target as Element | null)?.closest('button')) return
      if (duel.current?.key(e)) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const result = view?.phase === 'result' ? view.result : null
  useEffect(() => { if (result) rematchBtn.current?.focus() }, [result])

  const pips = (who: 'zad' | 'you') => {
    if (!view) return null
    return (
      <span className="duel-pips" aria-hidden="true">
        {Array.from({ length: view.of }, (_, i) => (
          <i key={i} className={i < view.left[who] ? 'on' : ''} style={{ '--c': who === 'zad' ? SHARDS[(i + 1) % 4].col : '#fbbf24' } as CSSProperties} />
        ))}
      </span>
    )
  }

  const node = (
    <div className="duel" role="dialog" aria-modal="true" aria-label="Prism Duel with Zad">
      <canvas ref={canvas} className="duel-canvas" aria-hidden="true" />
      <div
        ref={area}
        className="duel-area"
        role="application"
        tabIndex={-1}
        aria-label="Play area. On your turn, drag back and release to fire, or aim with the arrow keys and press Space."
      />
      {view && (
        <>
          <div className="duel-hud">
            <div className={'duel-side zad' + (view.phase === 'zad' ? ' turn' : '')}>
              <span className="who">Zad</span>
              <b key={'z' + view.scores.zad}>{view.scores.zad}</b>
              {pips('zad')}
            </div>
            <div className="duel-mid">{view.suddenDeath ? 'Sudden death' : `Round ${view.round} of 3`}</div>
            <div className={'duel-side you' + (view.phase === 'you' ? ' turn' : '')}>
              {pips('you')}
              <b key={'y' + view.scores.you}>{view.scores.you}</b>
              <span className="who">You</span>
            </div>
          </div>
          <button type="button" className="duel-quit" onClick={() => exit.current()} aria-label="Quit Prism Duel">
            <span aria-hidden="true">×</span>
          </button>
          {view.caption && <p className="duel-caption" key={view.caption}>{view.caption}</p>}
          {view.banner && !result && (
            <div className="duel-banner" key={view.banner.id} aria-hidden="true">
              <b>{view.banner.text}</b>
              {view.banner.sub && <span>{view.banner.sub}</span>}
            </div>
          )}
          {result && (
            <div className="duel-result" role="group" aria-labelledby="duel-result-title">
              <h2 id="duel-result-title">{result.winner === 'you' ? 'You win!' : result.winner === 'zad' ? 'Zad wins!' : "It's a draw!"}</h2>
              <p className="duel-final">
                <span>You <b>{result.scores.you}</b></span>
                <span className="vs">vs</span>
                <span>Zad <b>{result.scores.zad}</b></span>
              </p>
              <p className="duel-line">
                {result.winner === 'you' ? 'Well played. Zad demands a rematch.' : result.winner === 'zad' ? 'Good game! Zad is already polishing its crown.' : 'Perfectly matched. Again?'}
              </p>
              <p className="duel-record">
                {result.newBest ? 'New personal best! ' : result.record.best > 0 ? `Your best: ${result.record.best}. ` : ''}
                {result.record.played > 1 && `Games: ${result.record.played}, won ${result.record.wins}.`}
              </p>
              <div className="duel-actions">
                <button ref={rematchBtn} type="button" className="btn btn-primary" onClick={() => duel.current?.rematch()}>Rematch</button>
                <button type="button" className="btn btn-outline" onClick={() => exit.current()}>Back to the site</button>
              </div>
            </div>
          )}
          <p className="sr-only" aria-live="polite">{view.announce}</p>
        </>
      )}
    </div>
  )
  return typeof document === 'undefined' ? null : createPortal(<div id="zad-duel-root">{node}</div>, document.body)
}
