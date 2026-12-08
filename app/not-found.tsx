import type { Metadata } from 'next'
import { Guide } from '@/components/guide/Guide'
import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { NotFoundView } from '@/components/site/NotFoundView'
import { getContent, getSettings } from '@/lib/content'

export const metadata: Metadata = { title: 'Page not found' }

/** Addresses that match no route render here, outside the site layout, so it brings its own header and footer. */
export default async function NotFound() {
  const [content, settings] = await Promise.all([getContent(), getSettings()])
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Header name={content.profile.full_name} allowThemeToggle={settings.allow_theme_toggle} cvUrl={content.profile.cv_url} />
      <main id="main">
        <NotFoundView />
      </main>
      <Footer content={content} />
      <Guide character={settings.guide_character} motion={settings.guide_motion} talk={settings.guide_talk} />
    </>
  )
}
