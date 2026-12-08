import type { Metadata, Viewport } from 'next'
import { SITE_URL } from '@/lib/site'
import { getSettings } from '@/lib/content'
import { fontVariables } from './fonts'
import './globals.css'
import './night.css'

const DESCRIPTION = 'Software and AI engineering student in Dhaka building AI-powered apps, from desktop LLM tools to full-stack web platforms. Ask Zad, the guide, anything about his work.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Md Adnan Hossain Mayaz', template: '%s | Md Adnan Hossain Mayaz' },
  description: DESCRIPTION,
  applicationName: 'Mayaz',
  authors: [{ name: 'Md Adnan Hossain Mayaz', url: SITE_URL }],
  openGraph: { type: 'website', siteName: 'Md Adnan Hossain Mayaz', locale: 'en_US', title: 'Md Adnan Hossain Mayaz', description: DESCRIPTION, url: '/' },
  twitter: { card: 'summary_large_image', title: 'Md Adnan Hossain Mayaz', description: DESCRIPTION },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f7f9' },
    { media: '(prefers-color-scheme: dark)', color: '#090d12' },
  ],
}

// Runs before first paint: applies the visitor's saved light/dark choice (if the
// admin allows switching) or the system preference when the default is "system".
// On a first visit it also flags the home "Ask Zad" card to type itself out, so
// its text never flashes before the animation starts.
const THEME_SCRIPT = `(function(){try{var d=document.documentElement;var def=d.getAttribute('data-theme-default');var allow=d.getAttribute('data-allow-toggle')==='true';var saved=allow?localStorage.getItem('theme'):null;var t=(saved==='light'||saved==='dark')?saved:def;if(t==='system'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}d.setAttribute('data-theme',t);if(d.getAttribute('data-guide')==='zad'&&!sessionStorage.getItem('zad-card-intro')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)d.setAttribute('data-zad-intro','')}catch(e){}})();`

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const s = await getSettings()
  return (
    <html
      lang="en"
      className={fontVariables}
      data-style={s.style}
      data-palette={s.palette}
      data-font={s.font}
      data-theme={s.theme_default === 'dark' ? 'dark' : 'light'}
      data-theme-default={s.theme_default}
      data-allow-toggle={String(s.allow_theme_toggle)}
      data-guide={s.guide_character}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
