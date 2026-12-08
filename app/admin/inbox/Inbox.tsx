'use client'
import { useState, useTransition } from 'react'
import type { InboxMessage } from '@/lib/admin/load'
import { deleteMessage, setMessageRead } from '../content-actions'

const when = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dhaka' }).format(new Date(iso))

export function Inbox({ initial }: { initial: InboxMessage[] }) {
  const [list, setList] = useState(initial)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const [pending, start] = useTransition()

  const unread = list.filter((m) => !m.is_read).length
  const shown = filter === 'unread' ? list.filter((m) => !m.is_read) : list

  const setRead = (id: string, value: boolean) => {
    setList((l) => l.map((m) => (m.id === id ? { ...m, is_read: value } : m)))
    start(async () => {
      const r = await setMessageRead(id, value)
      if (!r?.ok) setMsg(r?.message ?? 'Update failed.')
    })
  }
  const open = (m: InboxMessage) => {
    setOpenId(openId === m.id ? null : m.id)
    if (!m.is_read) setRead(m.id, true)
  }
  const remove = (m: InboxMessage) => {
    if (!confirm(`Delete the message from ${m.name}? This cannot be undone.`)) return
    start(async () => {
      const r = await deleteMessage(m.id)
      if (r?.ok) setList((l) => l.filter((x) => x.id !== m.id))
      setMsg(r?.message ?? '')
    })
  }

  if (!list.length) return <p className="muted" style={{ marginTop: 16 }}>No messages yet. They appear here when someone uses the contact form.</p>

  return (
    <div style={{ marginTop: 16 }}>
      <div className="seg" role="group" aria-label="Filter messages">
        <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All ({list.length})</button>
        <button type="button" aria-pressed={filter === 'unread'} onClick={() => setFilter('unread')}>Unread ({unread})</button>
      </div>
      <div className="panel" style={{ overflow: 'hidden' }}>
        {shown.length === 0 && <p className="muted" style={{ padding: 16, margin: 0 }}>Nothing unread.</p>}
        {shown.map((m) => {
          const isOpen = openId === m.id
          const subject = encodeURIComponent('Re: your message on my portfolio')
          const body = encodeURIComponent(`\n\n---\nOn ${when(m.created_at)}, ${m.name} wrote:\n${m.message}`)
          return (
            <article key={m.id} className="inbox-item" data-unread={!m.is_read}>
              <button type="button" className="inbox-head" aria-expanded={isOpen} onClick={() => open(m)}>
                <span className="inbox-from">{!m.is_read && <span className="dot" aria-label="Unread" />}{m.name}</span>
                <span className="inbox-preview">{m.message.slice(0, 90)}{m.message.length > 90 ? '...' : ''}</span>
                <span className="inbox-when">{when(m.created_at)}</span>
              </button>
              {isOpen && (
                <div className="inbox-body">
                  <p className="muted" style={{ margin: '0 0 8px' }}>{m.email}</p>
                  <p style={{ whiteSpace: 'pre-wrap' }}>{m.message}</p>
                  <div className="item-tools" style={{ flexWrap: 'wrap', gap: 8 }}>
                    <a className="btn btn-primary" href={`mailto:${m.email}?subject=${subject}&body=${body}`}>Reply by email</a>
                    <button type="button" className="btn btn-outline" onClick={() => setRead(m.id, !m.is_read)} disabled={pending}>Mark as {m.is_read ? 'unread' : 'read'}</button>
                    <button type="button" className="icon-btn danger" onClick={() => remove(m)} disabled={pending}>Delete</button>
                  </div>
                </div>
              )}
            </article>
          )
        })}
      </div>
      <p className="muted" role="status" aria-live="polite" style={{ fontSize: '0.88rem' }}>{pending ? 'Saving...' : msg}</p>
    </div>
  )
}
