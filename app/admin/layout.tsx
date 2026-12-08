import type { Metadata } from 'next'
import { Suspense, type ReactNode } from 'react'
import { AdminNav, AdminNavStatic } from './AdminNav'

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } }

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="admin-shell">
      <Suspense fallback={<AdminNavStatic />}>
        <AdminNav />
      </Suspense>
      <main className="admin-main" id="main">{children}</main>
    </div>
  )
}
