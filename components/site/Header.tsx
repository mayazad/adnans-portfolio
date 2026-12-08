'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ThemeToggle } from './ThemeToggle'
import { Wordmark } from './Wordmark'

const LINKS = [
  { href: '/#work', label: 'Work' },
  { href: '/#about', label: 'About' },
  { href: '/cv', label: 'CV' },
  { href: '/#contact', label: 'Contact' },
]

export function Header({ name, allowThemeToggle, cvUrl }: { name: string; allowThemeToggle: boolean; cvUrl: string }) {
  const pathname = usePathname()
  return (
    <header className="site-header">
      <div className="wrap">
        <Link className="brand-link" href="/" aria-label={`${name}, home`}>
          <Wordmark name={name} />
        </Link>
        <nav aria-label="Main">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={pathname === l.href ? 'page' : undefined}>
              {l.label}
            </Link>
          ))}
          {allowThemeToggle && <ThemeToggle />}
          <a className="btn btn-primary" href={cvUrl} download={cvUrl.startsWith('/') ? 'Md-Adnan-Hossain-Mayaz-CV.pdf' : undefined} target="_blank" rel="noopener noreferrer">Download CV</a>
        </nav>
      </div>
    </header>
  )
}
