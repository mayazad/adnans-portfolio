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
  // Tells browsers with a forced dark mode (Samsung Internet, Chrome's auto
  // dark) that the site has its own light and dark themes, so they don't
  // re-darken the light theme after a visitor picks it.
  colorScheme: 'light dark',
  // No themeColor here: Next and React re-insert those tags after load, which
  // would undo the visitor's choice. The theme script adds one theme-color tag
  // itself, and the toggle keeps it in step with the chosen theme.
}

// Runs before first paint: applies the visitor's saved light/dark choice (if the
// admin allows switching) or the system preference when the default is "system".
// On a first visit it also flags the home "Ask Zad" card to type itself out, so
// its text never flashes before the animation starts.
const THEME_SCRIPT = `(function(){try{var d=document.documentElement;var def=d.getAttribute('data-theme-default');var allow=d.getAttribute('data-allow-toggle')==='true';var saved=allow?localStorage.getItem('theme'):null;var t=(saved==='light'||saved==='dark')?saved:def;if(t==='system'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}d.setAttribute('data-theme',t);d.style.colorScheme=t==='dark'?'only dark':'only light';var bg=getComputedStyle(d).getPropertyValue('--bg').trim();if(bg){var m=document.createElement('meta');m.name='theme-color';m.content=bg;document.head.appendChild(m)}if(d.getAttribute('data-guide')==='zad'&&!sessionStorage.getItem('zad-card-intro')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)d.setAttribute('data-zad-intro','')}catch(e){}})();`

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
