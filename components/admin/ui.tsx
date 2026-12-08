'use client'
import type { ReactNode } from 'react'
import type { ActionState } from '@/app/admin/actions'

export function Field({ label, id, hint, full, children }: { label: string; id: string; hint?: string; full?: boolean; children: ReactNode }) {
  return (
    <div className={full ? 'full' : undefined}>
      <label className="field" htmlFor={id}>{label}</label>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  )
}

export function SaveBar({ pending, state, dirty, label = 'Save changes' }: { pending: boolean; state: ActionState; dirty: boolean; label?: string }) {
  return (
    <div className="save-bar">
      <button className="btn btn-primary" type="submit" disabled={pending || !dirty}>{pending ? 'Saving...' : label}</button>
      <span role="status" aria-live="polite" className={state ? (state.ok ? 'msg-ok' : 'msg-err') : 'muted'}>
        {state && !dirty ? state.message : state && !state.ok ? state.message : dirty ? 'Unsaved changes' : 'No changes'}
      </span>
    </div>
  )
}

export function ItemTools({ index, length, onMove, onRemove, name }: { index: number; length: number; onMove: (from: number, to: number) => void; onRemove: () => void; name: string }) {
  return (
    <div className="item-tools">
      <button type="button" className="icon-btn" disabled={index === 0} onClick={() => onMove(index, index - 1)} aria-label={`Move ${name} up`}>↑</button>
      <button type="button" className="icon-btn" disabled={index === length - 1} onClick={() => onMove(index, index + 1)} aria-label={`Move ${name} down`}>↓</button>
      <button type="button" className="icon-btn danger" onClick={onRemove} aria-label={`Remove ${name}`}>Remove</button>
    </div>
  )
}

export function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

/**
 * Next stable ID such as "about.5". Considers IDs seen at load time too, so a
 * deleted paragraph's ID is never reused (old citations would point at new text).
 */
export function nextKey(prefix: string, keys: string[]): string {
  const nums = keys.filter((k) => k.startsWith(prefix + '.')).map((k) => Number(k.slice(prefix.length + 1))).filter(Number.isFinite)
  return `${prefix}.${(nums.length ? Math.max(...nums) : 0) + 1}`
}
