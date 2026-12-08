import Link from 'next/link'
import type { SiteContent } from '@/lib/content/types'
import { Wordmark } from './Wordmark'

export function Footer({ content }: { content: SiteContent }) {
  const p = content.profile
  const year = content.updated_label.slice(-4)
  const elsewhere = [
    { label: 'Email', href: 'mailto:' + p.email },
    p.github_url && { label: 'GitHub', href: p.github_url },
    p.linkedin_url && { label: 'LinkedIn', href: p.linkedin_url },
  ].filter(Boolean) as { label: string; href: string }[]

  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        <div className="footer-brand">
          <Link href="/" aria-label={`${p.full_name}, home`}><Wordmark name={p.full_name} className="on-dark" /></Link>
          <p className="footer-line">{p.positioning}</p>
          {p.open_to && (
            <p className="footer-status">
              <span className="pulse" aria-hidden="true" />
              {p.open_to}
            </p>
          )}
          <Link className="btn btn-light" href="/#contact">Get in touch</Link>
        </div>

        <nav className="footer-col" aria-label="Footer: pages">
          <h2>Navigate</h2>
          <Link href="/#work">Work</Link>
          <Link href="/#about">About</Link>
          <Link href="/cv">CV</Link>
          <Link href="/#contact">Contact</Link>
        </nav>

        <nav className="footer-col" aria-label="Footer: elsewhere">
          <h2>Elsewhere</h2>
          {elsewhere.map((l) => (
            <a key={l.label} href={l.href} {...(l.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{l.label}</a>
          ))}
        </nav>

        <nav className="footer-col" aria-label="Footer: site">
          <h2>Site</h2>
          <a href={content.profile.cv_url} target="_blank" rel="noopener noreferrer">Download CV (PDF)</a>
          <Link href="/cv">CV on the web</Link>
          <Link href="/privacy">Privacy</Link>
        </nav>
      </div>

      <div className="wrap footer-bottom">
        <span>© {year} {p.full_name}</span>
        <span>Last updated {content.updated_label}</span>
        <span>Built with Next.js, Supabase and Groq</span>
        <a href="#main" className="to-top">Back to top ↑</a>
      </div>
    </footer>
  )
}
