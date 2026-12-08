import { cacheLife } from 'next/cache'
import { ImageResponse } from 'next/og'
import { SITE_URL, zadDataUri } from './site'

export const OG_SIZE = { width: 1200, height: 630 }

/**
 * Fetches a Google font as TTF for the share images. If the network is not
 * available (offline builds), the image falls back to the built-in font.
 */
async function googleFont(family: string, weight: number, text: string) {
  'use cache'
  cacheLife('days')
  try {
    const css = await fetch(
      `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, '+')}:wght@${weight}&text=${encodeURIComponent(text)}`,
      { signal: AbortSignal.timeout(4000) },
    ).then((r) => r.text())
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1]
    if (!url) return null
    const data = await fetch(url, { signal: AbortSignal.timeout(4000) }).then((r) => r.arrayBuffer())
    return { name: family, data, weight: weight as 400 | 700, style: 'normal' as const }
  } catch {
    return null
  }
}

type Card = {
  /** Small label above the title, such as "Project" or "Portfolio". */
  kicker: string
  title: string
  line: string
  chips?: string[]
}

/** The Night lab share card: wordmark, title, one line, chips and Zad. */
export async function shareImage({ kicker, title, line, chips = [] }: Card) {
  const host = SITE_URL.replace(/^https?:\/\//, '')
  const text = [kicker, title, line, ...chips, host, 'Ask Zad about this'].join(' ')
  const fonts = (
    await Promise.all([
      googleFont('Schibsted Grotesk', 700, text),
      googleFont('Schibsted Grotesk', 400, text),
      googleFont('Marck Script', 400, 'Mayaz'),
    ])
  ).filter((f) => f !== null)
  const sans = fonts.some((f) => f.name === 'Schibsted Grotesk') ? 'Schibsted Grotesk' : undefined
  const script = fonts.some((f) => f.name === 'Marck Script') ? 'Marck Script' : sans

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
          padding: '56px 72px', background: '#090d12', color: '#e6edf3', fontFamily: sans,
          backgroundImage: 'radial-gradient(circle at 82% 30%, rgba(192,132,252,0.22), transparent 42%), radial-gradient(circle at 8% 110%, rgba(227,163,90,0.18), transparent 40%)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', fontFamily: script, fontSize: 64, lineHeight: 1 }}>
            Mayaz
            <div style={{ width: 16, height: 16, borderRadius: 8, background: '#e3a35a', marginLeft: 6, marginBottom: 12 }} />
          </div>
          <div style={{ fontSize: 24, color: '#93a4b6' }}>{host}</div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 48 }}>
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            <div style={{ fontSize: 26, color: '#e3a35a', marginBottom: 14 }}>{kicker}</div>
            <div style={{ fontSize: title.length > 26 ? 64 : 80, fontWeight: 700, lineHeight: 1.04, letterSpacing: -1 }}>{title}</div>
            <div style={{ fontSize: 32, color: '#c3cfdb', marginTop: 22, lineHeight: 1.3, maxWidth: 780 }}>{line}</div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zadDataUri()} width={250} height={267} alt="" />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 12 }}>
            {chips.slice(0, 4).map((c) => (
              <div key={c} style={{ fontSize: 22, color: '#93a4b6', border: '1px solid #1d2833', borderRadius: 8, padding: '6px 14px' }}>{c}</div>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 22, color: '#c084fc' }}>
            <div style={{ width: 10, height: 10, borderRadius: 5, background: '#c084fc' }} />
            Ask Zad about this
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts },
  )
}
