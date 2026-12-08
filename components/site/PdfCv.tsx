'use client'
import { useEffect, useRef, useState } from 'react'

/**
 * Shows the CV PDF itself on the page, page by page, so /cv is always exactly
 * the file in the "Download CV" button (the bundled one, or the one uploaded
 * in admin). Drawn with PDF.js because phone browsers won't show a PDF inside
 * a page. PDF.js loads only here. The PDF's text is also in the page for
 * screen readers and search.
 */
export function PdfCv({ url, title }: { url: string; title: string }) {
  const host = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [pages, setPages] = useState(0)
  const [text, setText] = useState<string[]>([])

  useEffect(() => {
    let cancelled = false
    let doc: import('pdfjs-dist').PDFDocumentProxy | null = null
    let task: import('pdfjs-dist').PDFDocumentLoadingTask | null = null
    let lastWidth = 0
    let renderId = 0

    const render = async () => {
      const el = host.current
      if (!el || !doc) return
      const width = Math.min(el.clientWidth, 900)
      if (!width || Math.abs(width - lastWidth) < 2) return
      lastWidth = width
      const id = ++renderId
      // Extra resolution so it stays sharp when pinch-zoomed on a phone.
      const dpr = Math.min(3, Math.max(2.5, devicePixelRatio || 1))
      for (let n = 1; n <= doc.numPages; n++) {
        const page = await doc.getPage(n)
        if (cancelled || id !== renderId) return
        const base = page.getViewport({ scale: 1 })
        const scale = width / base.width
        const viewport = page.getViewport({ scale: scale * dpr })
        const canvas = el.querySelector<HTMLCanvasElement>(`canvas[data-page="${n}"]`)
        if (!canvas) continue
        canvas.width = Math.floor(viewport.width); canvas.height = Math.floor(viewport.height)
        canvas.style.aspectRatio = `${base.width} / ${base.height}`
        await page.render({ canvas, viewport }).promise.catch(() => {})
      }
    }

    ;(async () => {
      try {
        const pdfjs = await import('pdfjs-dist')
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
        task = pdfjs.getDocument({ url })
        doc = await task.promise
        if (cancelled) return
        setPages(doc.numPages)
        setState('ready')
        requestAnimationFrame(() => { render() })
        // The text, for screen readers and search (the pages themselves are pictures).
        const all: string[] = []
        for (let n = 1; n <= doc.numPages; n++) {
          const tc = await (await doc.getPage(n)).getTextContent()
          all.push(tc.items.map((i) => ('str' in i ? i.str + (i.hasEOL ? '\n' : ' ') : '')).join('').replace(/[ \t]+/g, ' ').trim())
        }
        if (!cancelled) setText(all)
      } catch {
        if (!cancelled) setState('error')
      }
    })()

    const ro = new ResizeObserver(() => { render() })
    if (host.current) ro.observe(host.current)
    return () => { cancelled = true; ro.disconnect(); task?.destroy() }
  }, [url])

  return (
    <div className="pdf-cv" ref={host} aria-busy={state === 'loading'}>
      {state === 'loading' && (
        <div className="pdf-cv-loading" aria-hidden="true"><span /><span /><span /></div>
      )}
      {state === 'error' && (
        <div className="pdf-cv-error">
          <p>The CV couldn&apos;t be shown here, but you can still open or download it.</p>
          <p><a href={url} target="_blank" rel="noopener noreferrer">Open the PDF</a></p>
        </div>
      )}
      {Array.from({ length: pages }, (_, i) => (
        <canvas key={i} data-page={i + 1} className="pdf-cv-page" role="img" aria-label={`${title}, page ${i + 1} of ${pages}`} />
      ))}
      {text.length > 0 && (
        <div className="sr-only">
          {text.map((t, i) => <p key={i}>{t}</p>)}
        </div>
      )}
    </div>
  )
}
