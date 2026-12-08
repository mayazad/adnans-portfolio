'use client'
import { useActionState, useMemo, useState } from 'react'
import { ItemTools, move, nextKey } from '@/components/admin/ui'
import type { ActionState } from '../actions'
import { saveTimeline } from '../content-actions'

type Entry = { key: string; when_label: string; title: string; detail: string; verify_url: string | null }

// Each list has its own inline save button (two lists on one page).
export function TimelineEditor({ kind, entries }: { kind: 'education' | 'experience'; entries: Entry[] }) {
  const prefix = kind === 'education' ? 'edu' : 'exp'
  const [list, setList] = useState<Entry[]>(entries.map((e) => ({ ...e, verify_url: e.verify_url ?? '' })))
  const [baseline, setBaseline] = useState(() => JSON.stringify(list))
  const seen = useMemo(() => entries.map((e) => e.key), [entries])
  const dirty = JSON.stringify(list) !== baseline

  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => {
    const r = await saveTimeline(prev, fd)
    if (r?.ok) setBaseline(JSON.stringify(list))
    return r
  }, null)

  const update = (key: string, patch: Partial<Entry>) => setList((l) => l.map((e) => (e.key === key ? { ...e, ...patch } : e)))
  const title = kind === 'education' ? 'Education' : 'Experience, awards and certificates'

  return (
    <form action={action} className="panel" style={{ padding: 20 }}>
      <h2 style={{ fontSize: '1.15rem', marginBottom: 12 }}>{title}</h2>
      <input type="hidden" name="payload" value={JSON.stringify({ kind, entries: list })} />
      {list.length === 0 && <p className="muted">Nothing yet. The section stays hidden on the site until it has an entry.</p>}
      {list.map((e, i) => (
        <div className="list-item" key={e.key}>
          <div className="field-grid">
            <div><label className="field" htmlFor={e.key + '-t'}>Title</label><input id={e.key + '-t'} type="text" value={e.title} onChange={(x) => update(e.key, { title: x.target.value })} placeholder={kind === 'education' ? 'BSc in Software Engineering' : 'Research assistant'} /></div>
            <div><label className="field" htmlFor={e.key + '-w'}>When</label><input id={e.key + '-w'} type="text" value={e.when_label} onChange={(x) => update(e.key, { when_label: x.target.value })} placeholder="2023 to 2027" /></div>
            <div className="full"><label className="field" htmlFor={e.key + '-d'}>Detail</label><input id={e.key + '-d'} type="text" value={e.detail} onChange={(x) => update(e.key, { detail: x.target.value })} /></div>
            {kind === 'experience' && (
              <div className="full"><label className="field" htmlFor={e.key + '-v'}>Verify link (optional)</label><input id={e.key + '-v'} type="text" inputMode="url" value={e.verify_url ?? ''} onChange={(x) => update(e.key, { verify_url: x.target.value })} placeholder="https://..." /></div>
            )}
          </div>
          <ItemTools index={i} length={list.length} name={e.title || e.key} onMove={(a, b) => setList((l) => move(l, a, b))} onRemove={() => setList((l) => l.filter((x) => x.key !== e.key))} />
        </div>
      ))}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginTop: 12 }}>
        <button type="button" className="btn btn-outline" onClick={() => setList((l) => [...l, { key: nextKey(prefix, [...seen, ...l.map((x) => x.key)]), when_label: '', title: '', detail: '', verify_url: '' }])}>Add entry</button>
        <button type="submit" className="btn btn-primary" disabled={pending || !dirty}>{pending ? 'Saving...' : 'Save ' + title.split(',')[0].toLowerCase()}</button>
        <span role="status" aria-live="polite" className={state ? (state.ok ? 'msg-ok' : 'msg-err') : undefined}>{state && (!dirty || !state.ok) ? state.message : dirty ? 'Unsaved changes' : ''}</span>
      </div>
    </form>
  )
}
