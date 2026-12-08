import Link from 'next/link'
import { GuideButton } from '@/components/guide/GuideButton'
import { ZadIcon } from '@/components/guide/zad/ZadIcon'
import { getContent, getSettings } from '@/lib/content'

/** The 404 body, shared by the site-wide and in-site not-found pages. */
export async function NotFoundView() {
  const [content, settings] = await Promise.all([getContent(), getSettings()])
  const zad = settings.guide_character === 'zad'
  const projects = content.projects.filter((p) => p.has_page).slice(0, 4)
  return (
  <section className="lost" data-ctx="Introduction">
    <div className="wrap">
      <div className="lost-art" aria-hidden="true">
        <span className="lost-code">404</span>
        {zad && <ZadIcon size={132} className="lost-zad" />}
      </div>
      <div className="lost-copy">
        <p className="mono-label">Page not found</p>
        <h1 data-perch="end">This page flew off somewhere.</h1>
        <p className="lost-lede">The link may be old, or the address has a typo. Nothing here, but plenty elsewhere:</p>
        <div className="cta">
          <Link className="btn btn-light" href="/">Go to the home page</Link>
          <Link className="btn btn-ghost-light" href="/#work">See my work</Link>
          {zad && <GuideButton className="btn btn-ghost-light" q="What can I find on this site?">Ask Zad</GuideButton>}
        </div>
        {projects.length > 0 && (
          <nav className="lost-links" aria-label="Projects">
            <p className="mono-label">Projects</p>
            <ul>
              {projects.map((p) => (
                <li key={p.slug}><Link href={`/work/${p.slug}`}>{p.title}</Link><span>{p.what}</span></li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </div>
  </section>
  )
}
