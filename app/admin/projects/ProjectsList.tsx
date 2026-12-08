'use client'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { move } from '@/components/admin/ui'
import { reorderProjects, setProjectPublished } from '../content-actions'

type Row = { id: string; slug: string; title: string; year: number; depth: string; has_page: boolean; published: boolean }

export function ProjectsList({ projects }: { projects: Row[] }) {
  const [rows, setRows] = useState(projects)
  const [msg, setMsg] = useState('')
  const [pending, start] = useTransition()

  if (!rows.length) return <p className="muted">No projects yet.</p>

  const reorder = (from: number, to: number) => {
    const next = move(rows, from, to)
    setRows(next)
    start(async () => setMsg((await reorderProjects(next.map((r) => r.id)))?.message ?? ''))
  }
  const toggle = (id: string, value: boolean) => {
    setRows((l) => l.map((r) => (r.id === id ? { ...r, published: value } : r)))
    start(async () => setMsg((await setProjectPublished(id, value))?.message ?? ''))
  }

  return (
    <div className="panel" style={{ overflow: 'hidden', marginTop: 16 }}>
      <table className="admin-table">
        <thead>
          <tr><th scope="col">Project</th><th scope="col">Year</th><th scope="col">Status</th><th scope="col">Order</th><th scope="col"><span className="sr-only">Actions</span></th></tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id}>
              <td>
                <strong>{r.title}</strong>
                <span className="muted" style={{ display: 'block', fontSize: '0.85rem' }}>
                  {r.depth === 'case_study' ? 'Case study' : 'Short'}{r.has_page ? `, page at /work/${r.slug}` : ', no page'}
                </span>
              </td>
              <td>{r.year}</td>
              <td>
                <label className="check">
                  <input type="checkbox" checked={r.published} disabled={pending} onChange={(e) => toggle(r.id, e.target.checked)} />
                  <span className={'status ' + (r.published ? 'live' : 'draft')}>{r.published ? 'Live' : 'Draft'}</span>
                </label>
              </td>
              <td>
                <div className="item-tools">
                  <button type="button" className="icon-btn" disabled={i === 0 || pending} onClick={() => reorder(i, i - 1)} aria-label={`Move ${r.title} up`}>↑</button>
                  <button type="button" className="icon-btn" disabled={i === rows.length - 1 || pending} onClick={() => reorder(i, i + 1)} aria-label={`Move ${r.title} down`}>↓</button>
                </div>
              </td>
              <td><Link href={'/admin/projects/' + r.id}>Edit</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted" role="status" aria-live="polite" style={{ padding: '8px 12px', margin: 0, fontSize: '0.88rem' }}>{pending ? 'Saving...' : msg}</p>
    </div>
  )
}
