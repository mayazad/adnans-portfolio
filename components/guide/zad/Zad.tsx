'use client'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { ZadEngine, type Motion, type Talk } from './engine'

/** The live engine, so the guide panel can drive Zad's reactions. */
export const zad: { current: ZadEngine | null } = { current: null }

const headerBottom = () => document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 64
const pick = (xs: string[]) => xs[Math.floor(Math.random() * xs.length)]

/** What Zad says after swooping onto a new page: once per kind of page per visit. */
function arrivalLine(pathname: string) {
  const kind = document.querySelector('main .lost') ? '404' : pathname.startsWith('/work/') ? 'project' : pathname
  try {
    const seen = JSON.parse(sessionStorage.getItem('zad-hello') ?? '[]') as string[]
    if (seen.includes(kind)) return undefined
    sessionStorage.setItem('zad-hello', JSON.stringify([...seen, kind]))
  } catch { /* private mode: say it */ }
  if (kind === '404') {
    return pick(["Oops! This page flew off before I got here. Let's find you something better.", "Huh, nothing here. Even I can't fly to a page that doesn't exist."])
  }
  const title = document.querySelector('main h1')?.textContent?.trim()
  if (pathname.startsWith('/work/') && title) {
    return pick([
      `${title}: Want the 30-second version? Click me.`,
      `${title}: I've read every line of this page. Ask me anything.`,
      `${title}: Nice pick! I can show you the best part.`,
    ])
  }
  if (pathname === '/cv') return pick(['CV: His latest CV, straight from the PDF. Click me for the highlights.', 'CV: Want the short version? Ask me to sum it up.'])
  if (pathname === '/privacy') return 'Privacy: Short version: your questions are stored without your identity.'
  if (pathname === '/') return pick(['Back home! Where to next?', 'Home sweet home. Click me if you want a tour.'])
  return undefined
}

type Props = {
  motion: Motion
  talk: Talk
  onActivate: () => void
  onWhisperClick: () => void
  onAskSelection: (text: string) => void
  sectionLine: (ctx: string) => string | undefined
  tips: string[]
}

export function Zad({ motion, talk, onActivate, onWhisperClick, onAskSelection, sectionLine, tips }: Props) {
  const pathname = usePathname()
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const fx = useRef<HTMLCanvasElement>(null)
  const whisper = useRef<HTMLDivElement>(null)
  const whisperText = useRef<HTMLParagraphElement>(null)
  const handlers = useRef({ onActivate, onWhisperClick, onAskSelection, sectionLine })
  useEffect(() => {
    handlers.current = { onActivate, onWhisperClick, onAskSelection, sectionLine }
  }, [onActivate, onWhisperClick, onAskSelection, sectionLine])

  useEffect(() => {
    const engine = new ZadEngine({
      stage: stage.current!, canvas: canvas.current!, fx: fx.current!, whisper: whisper.current!, whisperText: whisperText.current!,
      motion, talk, topOffset: headerBottom,
      onActivate: () => handlers.current.onActivate(),
      onWhisperClick: () => handlers.current.onWhisperClick(),
      onAskSelection: (t) => handlers.current.onAskSelection(t),
      sectionLine: (c) => handlers.current.sectionLine(c),
      tips,
    })
    zad.current = engine
    if (process.env.NODE_ENV !== 'production') (window as unknown as { __zad?: ZadEngine }).__zad = engine
    return () => { engine.destroy(); if (zad.current === engine) zad.current = null }
    // The engine lives for the page; motion changes are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => { zad.current?.setMotion(motion) }, [motion])
  useEffect(() => { zad.current?.setTalk(talk) }, [talk])
  // New page (client navigation): let Zad rescan sections and project rows once it has rendered.
  const firstPath = useRef(pathname)
  useEffect(() => {
    if (firstPath.current === pathname) return
    firstPath.current = pathname
    const t = setTimeout(() => zad.current?.pageChanged(arrivalLine(pathname)), 400)
    return () => clearTimeout(t)
  }, [pathname])

  return (
    <>
      <canvas ref={fx} className="zad-fx" aria-hidden="true" />
      <div ref={stage} className="zad-stage" role="button" tabIndex={0} aria-label="Zad, Mayaz's guide. Press Enter to ask a question.">
        <canvas ref={canvas} width={360} height={360} />
      </div>
      <div ref={whisper} className="zad-whisper hide" role="status">
        <div className="zw-head">
          <span className="zw-name" aria-hidden="true">Zad</span>
          <span className="zw-eq" aria-hidden="true"><i /><i /><i /><i /></span>
          <span className="zw-ask" aria-hidden="true">Ask me →</span>
          <button type="button" className="zw-shoo" aria-label="Shoo Zad to the edge of the screen" title="Send Zad to lurk at the edge of the screen. Click Zad to bring it back.">Shoo</button>
        </div>
        <p ref={whisperText} className="zw-text" />
        <span className="zw-tail" aria-hidden="true"><i /><i /></span>
      </div>
    </>
  )
}
