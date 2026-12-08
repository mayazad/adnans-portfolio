'use client'
import { useActionState, useMemo, useState } from 'react'
import { Field, ItemTools, move, nextKey, SaveBar } from '@/components/admin/ui'
import type { AdminProfile } from '@/lib/admin/load'
import { browserClient } from '@/lib/supabase/browser'
import type { ActionState } from '../actions'
import { saveProfile } from '../content-actions'

const EMPTY: AdminProfile = { full_name: '', positioning: '', open_to: '', currently: '', location: '', email: '', reply_time: '', github_url: '', linkedin_url: '', photo_url: '', cv_url: '' }
type Para = { key: string; body: string }

export function ProfileEditor({ initial, about }: { initial: AdminProfile | null; about: Para[] }) {
  const start = useMemo(() => {
    const p = { ...EMPTY, ...(initial ?? {}) }
    return { ...p, currently: p.currently ?? '', github_url: p.github_url ?? '', linkedin_url: p.linkedin_url ?? '', photo_url: p.photo_url ?? '', cv_url: p.cv_url ?? '' }
  }, [initial])
  const [form, setForm] = useState(start)
  const [paras, setParas] = useState<Para[]>(about)
  const [baseline, setBaseline] = useState(() => JSON.stringify({ form: start, paras: about }))
  const [upload, setUpload] = useState('')
  const [cvUpload, setCvUpload] = useState('')
  const seenKeys = useMemo(() => about.map((a) => a.key), [about])

  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => {
    const r = await saveProfile(prev, fd)
    if (r?.ok) setBaseline(JSON.stringify({ form, paras }))
    return r
  }, null)

  const dirty = JSON.stringify({ form, paras }) !== baseline
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const payload = JSON.stringify({ ...form, about: paras })

  async function onPhoto(file: File | undefined) {
    if (!file) return
    const sb = browserClient()
    if (!sb) return setUpload('Supabase is not connected.')
    if (file.size > 5 * 1024 * 1024) return setUpload('That file is over 5 MB. Use a smaller image.')
    setUpload('Uploading...')
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const path = `profile/photo-${Date.now()}.${ext}`
    const { error } = await sb.storage.from('media').upload(path, file, { contentType: file.type, upsert: false })
    if (error) return setUpload('Upload failed: ' + error.message)
    const { data } = sb.storage.from('media').getPublicUrl(path)
    setForm((f) => ({ ...f, photo_url: data.publicUrl }))
    setUpload('Uploaded. Save to put it on the site.')
  }

  async function onCv(file: File | undefined) {
    if (!file) return
    const sb = browserClient()
    if (!sb) return setCvUpload('Supabase is not connected.')
    if (file.type !== 'application/pdf') return setCvUpload('Choose a PDF file.')
    if (file.size > 5 * 1024 * 1024) return setCvUpload('That file is over 5 MB.')
    setCvUpload('Uploading...')
    const path = `cv/cv-${Date.now()}.pdf`
    const { error } = await sb.storage.from('media').upload(path, file, { contentType: 'application/pdf', upsert: false })
    if (error) return setCvUpload(/mime|type/i.test(error.message) ? 'Upload refused: run supabase/migrations/0006_cv_file.sql first, then try again.' : 'Upload failed: ' + error.message)
    const { data } = sb.storage.from('media').getPublicUrl(path)
    setForm((f) => ({ ...f, cv_url: data.publicUrl }))
    setCvUpload('Uploaded. Save to make Download CV use it.')
  }

  return (
    <form action={action} className="editor">
      <input type="hidden" name="payload" value={payload} />
      {!initial && <div className="notice">No profile yet. Fill this in and save, or copy the sample content from the Overview page.</div>}

      <section className="panel">
        <h2>Introduction</h2>
        <p className="hint">The first thing visitors read.</p>
        <div className="field-grid">
          <Field label="Full name" id="full_name"><input id="full_name" type="text" value={form.full_name} onChange={set('full_name')} required /></Field>
          <Field label="Location" id="location"><input id="location" type="text" value={form.location} onChange={set('location')} placeholder="Dhaka, open to remote" /></Field>
          <Field label="Positioning line" id="positioning" full hint="One plain sentence on what you build."><input id="positioning" type="text" value={form.positioning} onChange={set('positioning')} required /></Field>
          <Field label="Open to" id="open_to" full hint="What you are looking for and from when."><input id="open_to" type="text" value={form.open_to} onChange={set('open_to')} /></Field>
          <Field label="Currently (optional)" id="currently" full hint='Shown after "Currently". Leave empty to hide.'><input id="currently" type="text" value={form.currently ?? ''} onChange={set('currently')} /></Field>
        </div>
      </section>

      <section className="panel">
        <h2>Contact and links</h2>
        <div className="field-grid">
          <Field label="Public email" id="email"><input id="email" type="email" value={form.email} onChange={set('email')} required /></Field>
          <Field label="Reply time" id="reply_time"><input id="reply_time" type="text" value={form.reply_time} onChange={set('reply_time')} placeholder="I reply within two working days." /></Field>
          <Field label="GitHub URL" id="github_url"><input id="github_url" type="text" inputMode="url" value={form.github_url ?? ''} onChange={set('github_url')} placeholder="https://github.com/..." /></Field>
          <Field label="LinkedIn URL" id="linkedin_url"><input id="linkedin_url" type="text" inputMode="url" value={form.linkedin_url ?? ''} onChange={set('linkedin_url')} placeholder="https://www.linkedin.com/in/..." /></Field>
        </div>
      </section>

      <section className="panel">
        <h2>Photo</h2>
        <p className="hint">JPEG, PNG or WebP, up to 5 MB. A portrait crop (4:5) works best.</p>
        <div className="photo-edit">
          {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of an uploaded file */}
          {form.photo_url ? <img src={form.photo_url} alt="Current photo" /> : <span className="muted">No photo yet.</span>}
          <div>
            <label className="field" htmlFor="photo">Upload a new photo</label>
            <input id="photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onPhoto(e.target.files?.[0])} />
            {form.photo_url && <button type="button" className="icon-btn danger" style={{ marginLeft: 8 }} onClick={() => setForm((f) => ({ ...f, photo_url: '' }))}>Remove photo</button>}
            <p className="field-hint" aria-live="polite">{upload}</p>
          </div>
        </div>
      </section>

      <section className="panel">
        <h2>CV (PDF)</h2>
        <p className="hint">What the Download CV buttons give visitors. PDF, up to 5 MB. Until you upload one, the site serves the CV bundled with it.</p>
        <p className="muted" style={{ margin: '0 0 10px' }}>
          {form.cv_url ? <>Using your uploaded CV. <a href={form.cv_url} target="_blank" rel="noopener noreferrer">Open it</a></> : <>Using the bundled CV. <a href="/Md-Adnan-Hossain-Mayaz-CV.pdf" target="_blank" rel="noopener noreferrer">Open it</a></>}
        </p>
        <label className="field" htmlFor="cv">Upload a new CV</label>
        <input id="cv" type="file" accept="application/pdf" onChange={(e) => onCv(e.target.files?.[0])} />
        {form.cv_url && <button type="button" className="icon-btn danger" style={{ marginLeft: 8 }} onClick={() => setForm((f) => ({ ...f, cv_url: '' }))}>Use the bundled CV</button>}
        <p className="field-hint" aria-live="polite">{cvUpload}</p>
      </section>

      <section className="panel">
        <h2>About paragraphs</h2>
        <p className="hint">Three to five short paragraphs. Each keeps its ID forever, so old guide citations never point at different text.</p>
        {paras.map((p, i) => (
          <div className="list-item" key={p.key}>
            <div>
              <label className="key" htmlFor={'para-' + p.key}>{p.key}</label>
              <textarea id={'para-' + p.key} value={p.body} onChange={(e) => setParas((l) => l.map((x) => (x.key === p.key ? { ...x, body: e.target.value } : x)))} />
            </div>
            <ItemTools index={i} length={paras.length} name={p.key} onMove={(a, b) => setParas((l) => move(l, a, b))} onRemove={() => setParas((l) => l.filter((x) => x.key !== p.key))} />
          </div>
        ))}
        <button type="button" className="btn btn-outline" onClick={() => setParas((l) => [...l, { key: nextKey('about', [...seenKeys, ...l.map((x) => x.key)]), body: '' }])}>Add paragraph</button>
      </section>

      <SaveBar pending={pending} state={state} dirty={dirty} />
    </form>
  )
}
