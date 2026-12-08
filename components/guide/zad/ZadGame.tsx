'use client'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import DuelGame from './DuelGame'
import Echo from './Echo'
import TicTacToe from './TicTacToe'
import { zad } from './Zad'

export type GameId = 'duel' | 'ttt' | 'echo'
export const GAME_NAMES: Record<GameId, string> = { duel: 'Prism Duel', ttt: 'Tic-tac-toe', echo: 'Shard Echo' }

/**
 * The games' shell: an arena backdrop over the page, the quit button and Esc,
 * and the house rules every game follows. While a game is open the page behind
 * is inert and does not scroll; on exit everything goes back exactly as it
 * was, including scroll position and keyboard focus. Loaded only when a
 * visitor chooses to play.
 */
export default function ZadGame({ game, onExit, onSwitch }: { game: GameId; onExit: () => void; onSwitch: (g: GameId) => void }) {
  const exit = useRef(onExit)
  useEffect(() => { exit.current = onExit }, [onExit])

  useEffect(() => {
    if (!zad.current) { exit.current(); return }
    const root = document.documentElement
    const before = { overflow: root.style.overflow, scroll: scrollY, focus: document.activeElement as HTMLElement | null }
    root.style.overflow = 'hidden'
    // Everything behind the game is inert (no clicks, no keyboard focus).
    const host = document.getElementById('zad-game-root')
    const others = [...document.body.children].filter((el) => el !== host && !el.hasAttribute('inert')) as HTMLElement[]
    others.forEach((el) => el.setAttribute('inert', ''))
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); exit.current() } }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      others.forEach((el) => el.removeAttribute('inert'))
      root.style.overflow = before.overflow
      scrollTo({ top: before.scroll, behavior: 'instant' as ScrollBehavior })
      before.focus?.focus?.({ preventScroll: true })
    }
  }, [])

  const node = (
    <div className="zad-games" role="dialog" aria-modal="true" aria-label={`${GAME_NAMES[game]} with Zad`}>
      <div className="zad-arena" aria-hidden="true" />
      {game === 'duel' ? <DuelGame key="duel" onExit={() => exit.current()} onSwitch={onSwitch} /> : game === 'ttt' ? <TicTacToe key="ttt" onExit={() => exit.current()} onSwitch={onSwitch} /> : <Echo key="echo" onExit={() => exit.current()} onSwitch={onSwitch} />}
      <button type="button" className="duel-quit" onClick={() => exit.current()} aria-label={`Quit ${GAME_NAMES[game]}`}>
        <span aria-hidden="true">×</span>
      </button>
    </div>
  )
  return typeof document === 'undefined' ? null : createPortal(<div id="zad-game-root">{node}</div>, document.body)
}
