'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const LINKS = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/profile', label: 'Profile' },
  { href: '/admin/projects', label: 'Projects' },
  { href: '/admin/skills', label: 'Skills' },
  { href: '/admin/experience', label: 'Education and experience' },
  { href: '/admin/inbox', label: 'Inbox' },
  { href: '/admin/appearance', label: 'Appearance' },
]
const SOON = ['Guide questions and evals']

export function AdminNav() {
  const pathname = usePathname()
  if (pathname === '/admin/login') return <div />
  return <NavList pathname={pathname} />
}

/** Rendered before the current address is known (and as the Suspense fallback). */
export function AdminNavStatic() {
  return <NavList pathname="" />
}

function NavList({ pathname }: { pathname: string }) {
  return (
    <nav className="admin-side" aria-label="Admin">
      <strong style={{ padding: '4px 10px 12px' }}>Admin</strong>
      {LINKS.map((l) => {
        const active = l.href === '/admin' ? pathname === '/admin' : pathname.startsWith(l.href)
        return <Link key={l.href} href={l.href} aria-current={active ? 'page' : undefined}>{l.label}</Link>
      })}
      {SOON.map((s) => <span key={s} className="soon">{s} (next)</span>)}
      <Link href="/" style={{ marginTop: 16 }}>View site</Link>
    </nav>
  )
}
