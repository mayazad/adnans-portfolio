import type { ReactNode } from 'react'
import { Guide } from '@/components/guide/Guide'
import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { getContent, getSettings } from '@/lib/content'

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [content, settings] = await Promise.all([getContent(), getSettings()])
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      {content.is_sample && (
        <div className="sample-note">Sample content: names, projects and numbers here are placeholders until real content is added in admin.</div>
      )}
      <Header name={content.profile.full_name} allowThemeToggle={settings.allow_theme_toggle} cvUrl={content.profile.cv_url} />
      <main id="main">{children}</main>
      <Footer content={content} />
      <Guide character={settings.guide_character} motion={settings.guide_motion} talk={settings.guide_talk} />
    </>
  )
}
