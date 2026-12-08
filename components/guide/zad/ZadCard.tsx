'use client'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { askGuide } from '../GuideButton'
import { zad } from './Zad'

const INTRO = "Hi, I'm Zad, Mayaz's guide. I answer from what he's written here and show you exactly where."
const QUESTIONS = [
  { q: 'Which project should I look at first?', label: 'Which project should I look at first?' },
  { q: 'What kind of role is he looking for?', label: 'What kind of role is he looking for?' },
  { q: 'What does Mayaz build?', label: 'What does he build?' },
]

/**
 * The home page "Ask Zad" card as Zad's speech bubble. The full text is in the
 * page from the start (search engines, no-JS, screen readers); on a first visit
 * the intro types out while Zad talks and the questions pop in. Zad sits above
 * the top-right corner while the card is in view and hops off when you scroll.
 */
export function ZadCard() {
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(INTRO.length)
  const [phase, setPhase] = useState<'static' | 'typing' | 'popped'>('static')
  const [perched, setPerched] = useState(false)

  // Zad tells us when it sits on the card or hops off.
  useEffect(() => {
    const on = (e: Event) => setPerched(Boolean((e as CustomEvent<boolean>).detail))
    window.addEventListener('zad:seat', on)
    const t = setTimeout(() => setPerched(Boolean(zad.current?.isSeated)), 0)
    return () => { window.removeEventListener('zad:seat', on); clearTimeout(t) }
  }, [])

  // First visit: play the intro once the card is actually on screen.
  useEffect(() => {
    const root = document.documentElement
    if (!root.hasAttribute('data-zad-intro') || !ref.current) return
    let iv = 0
    let done = 0
    const io = new IntersectionObserver((entries) => {
      if (!entries[0]?.isIntersecting) return
      io.disconnect()
      const step = 22
      setShown(0)
      setPhase('typing')
      zad.current?.speak(step * INTRO.length + 200)
      let n = 0
      iv = window.setInterval(() => {
        n += 1
        setShown(n)
        if (n >= INTRO.length) {
          clearInterval(iv)
          setPhase('popped')
          done = window.setTimeout(() => {
            root.removeAttribute('data-zad-intro')
            try { sessionStorage.setItem('zad-card-intro', '1'); sessionStorage.setItem('zad-greeted', '1') } catch { /* private mode */ }
          }, 900)
        }
      }, step)
    }, { threshold: 0.55 })
    io.observe(ref.current)
    return () => { io.disconnect(); clearInterval(iv); clearTimeout(done) }
  }, [])

  return (
    <div ref={ref} className={'ask-card zad-card' + (perched ? ' perched' : '') + (phase !== 'static' ? ' playing' : '') + (phase === 'popped' ? ' popped' : '')} aria-label="Ask Zad" data-zad-seat="">
      <h2 className="no-perch">Ask Zad</h2>
      <p className="zc-intro zc-anim">
        <span className="sr-only">{INTRO}</span>
        <span aria-hidden="true">{INTRO.slice(0, shown)}<span className="zc-rest">{INTRO.slice(shown)}</span></span>
      </p>
      <div className="qs">
        {QUESTIONS.map((x, i) => (
          <button key={x.q} type="button" className="zc-anim" style={{ '--i': i } as CSSProperties} onClick={() => askGuide(x.q)}>
            {x.label} <span aria-hidden="true">→</span>
          </button>
        ))}
      </div>
      <p className="zc-foot zc-anim">I cite my sources · I&apos;ll say when I don&apos;t know · I fly over to show you</p>
    </div>
  )
}
