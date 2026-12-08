'use client'
import { useActionState, useMemo, useState } from 'react'
import { Field, ItemTools, move, nextKey, SaveBar } from '@/components/admin/ui'
import type { AdminProjectRow } from '@/lib/admin/load'
import { SECTION_TITLES, SECTIONS } from '@/lib/content/schemas'
import type { ActionState } from '../../actions'
import { deleteProject, saveProject } from '../../content-actions'

type Section = (typeof SECTIONS)[number]
type Para = { key: string; section: Section; body: string }
type Stat = { label: string; value: string; note?: string }
type LinkItem = { label: string; href: string }

const asArray = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
const pretty = (v: unknown) => (v == null ? '' : JSON.stringify(v, null, 2))

function parseJson(text: string): { ok: true; value: unknown } | { ok: false; error: string } {
  if (!text.trim()) return { ok: true, value: null }
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

export function ProjectEditor({ project, paragraphs }: { project: AdminProjectRow; paragraphs: { key: string; section: string; body: string }[] }) {
  const initial = useMemo(
    () => ({
      slug: project.slug, title: project.title, kind: project.kind, depth: project.depth, year: project.year, what: project.what,
      stack: (project.stack ?? []).join(', '), outcome: project.outcome, role: project.role, lede: project.lede,
      summary_short: project.summary_short, summary_tech: project.summary_tech, has_page: project.has_page, published: project.published,
    }),
    [project],
  )
  const [f, setF] = useState(initial)
  const [stats, setStats] = useState<Stat[]>(asArray<Stat>(project.stats))
  const [links, setLinks] = useState<LinkItem[]>(asArray<LinkItem>(project.links))
  const [paras, setParas] = useState<Para[]>(paragraphs as Para[])
  const [diagramText, setDiagramText] = useState(pretty(project.diagram))
  const [tourText, setTourText] = useState(pretty(project.tour))
  const seenKeys = useMemo(() => paragraphs.map((p) => p.key), [paragraphs])

  const snapshot = () => JSON.stringify({ f, stats, links, paras, diagramText, tourText })
  const [baseline, setBaseline] = useState(snapshot)
  const dirty = snapshot() !== baseline

  const diagram = parseJson(diagramText)
  const tour = parseJson(tourText)
  const jsonError = !diagram.ok ? 'Diagram JSON: ' + diagram.error : !tour.ok ? 'Tour JSON: ' + tour.error : ''

  const payload = JSON.stringify({
    id: project.id,
    ...f,
    year: Number(f.year),
    stack: f.stack.split(',').map((s) => s.trim()).filter(Boolean),
    stats: stats.map((s) => (s.note ? s : { label: s.label, value: s.value })),
    links,
    diagram: diagram.ok ? diagram.value : null,
    tour: tour.ok ? tour.value : null,
    paragraphs: SECTIONS.flatMap((sec) => paras.filter((p) => p.section === sec)),
  })

  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => {
    if (jsonError) return { ok: false, message: jsonError }
    const r = await saveProject(prev, fd)
    if (r?.ok) setBaseline(snapshot())
    return r
  }, null)

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))
  const setBool = (k: 'has_page' | 'published') => (e: { target: { checked: boolean } }) => setF((x) => ({ ...x, [k]: e.target.checked }))

  return (
    <>
      <h1 style={{ marginTop: 12 }}>{f.title || 'Untitled project'}</h1>
      <form action={action} className="editor">
        <input type="hidden" name="payload" value={payload} />

        <section className="panel">
          <h2>Basics</h2>
          <p className="hint">Shown as a row in Selected work and on the CV.</p>
          <div className="field-grid">
            <Field label="Title" id="title"><input id="title" type="text" value={f.title} onChange={set('title')} required /></Field>
            <Field label="Slug" id="slug" hint={'Page address: /work/' + (f.slug || '...')}><input id="slug" type="text" value={f.slug} onChange={set('slug')} required /></Field>
            <Field label="What it is" id="what" full hint="One line, for example: Retrieval over lecture PDFs with page-level citations."><input id="what" type="text" value={f.what} onChange={set('what')} /></Field>
            <Field label="Stack" id="stack" hint="Comma separated."><input id="stack" type="text" value={f.stack} onChange={set('stack')} /></Field>
            <Field label="Year" id="year"><input id="year" type="text" inputMode="numeric" value={String(f.year)} onChange={set('year')} /></Field>
            <Field label="Outcome" id="outcome" full hint="A measured result. Wrap the key number in **double asterisks** to bold it."><input id="outcome" type="text" value={f.outcome} onChange={set('outcome')} /></Field>
            <Field label="Kind" id="kind">
              <select id="kind" value={f.kind} onChange={set('kind')}>
                <option value="personal">Personal</option><option value="course">Course</option><option value="research">Research</option>
                <option value="competition">Competition</option><option value="work">Work</option>
              </select>
            </Field>
            <Field label="Depth" id="depth">
              <select id="depth" value={f.depth} onChange={set('depth')}>
                <option value="short">Short page</option><option value="case_study">Case study</option>
              </select>
            </Field>
            <div className="full" style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
              <label className="check"><input type="checkbox" checked={f.published} onChange={setBool('published')} />Published (shown on the site)</label>
              <label className="check"><input type="checkbox" checked={f.has_page} onChange={setBool('has_page')} />Has its own page</label>
            </div>
          </div>
        </section>

        {f.has_page && (
          <>
            <section className="panel">
              <h2>Page header</h2>
              <div className="field-grid">
                <Field label="Your role" id="role"><input id="role" type="text" value={f.role} onChange={set('role')} placeholder="Sole developer" /></Field>
                <div />
                <Field label="Lede" id="lede" full hint="One or two sentences under the title."><textarea id="lede" value={f.lede} onChange={set('lede')} style={{ minHeight: 70 }} /></Field>
                <Field label="Short version" id="summary_short" full hint="For recruiters: what it does and why it matters."><textarea id="summary_short" value={f.summary_short} onChange={set('summary_short')} /></Field>
                <Field label="Technical version" id="summary_tech" full hint="For engineers: how it works."><textarea id="summary_tech" value={f.summary_tech} onChange={set('summary_tech')} /></Field>
              </div>
            </section>

            <section className="panel">
              <h2>Key numbers</h2>
              <p className="hint">Up to four tiles. The first two are shown large. Real, measured numbers only.</p>
              {stats.map((s, i) => (
                <div className="inline-row" key={i}>
                  <input aria-label={`Tile ${i + 1} label`} type="text" placeholder="Label" value={s.label} onChange={(e) => setStats((l) => l.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                  <input aria-label={`Tile ${i + 1} value`} type="text" placeholder="Value" value={s.value} onChange={(e) => setStats((l) => l.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
                  <input aria-label={`Tile ${i + 1} note`} type="text" placeholder="Note (optional)" value={s.note ?? ''} onChange={(e) => setStats((l) => l.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)))} />
                  <ItemTools index={i} length={stats.length} name={`tile ${i + 1}`} onMove={(a, b) => setStats((l) => move(l, a, b))} onRemove={() => setStats((l) => l.filter((_, j) => j !== i))} />
                </div>
              ))}
              {stats.length < 4 && <button type="button" className="btn btn-outline" onClick={() => setStats((l) => [...l, { label: '', value: '' }])}>Add tile</button>}
            </section>

            <section className="panel">
              <h2>Links</h2>
              {links.map((l, i) => (
                <div className="inline-row two" key={i}>
                  <input aria-label={`Link ${i + 1} label`} type="text" placeholder="Source" value={l.label} onChange={(e) => setLinks((x) => x.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} />
                  <input aria-label={`Link ${i + 1} URL`} type="text" inputMode="url" placeholder="https://..." value={l.href} onChange={(e) => setLinks((x) => x.map((y, j) => (j === i ? { ...y, href: e.target.value } : y)))} />
                  <ItemTools index={i} length={links.length} name={`link ${i + 1}`} onMove={(a, b) => setLinks((x) => move(x, a, b))} onRemove={() => setLinks((x) => x.filter((_, j) => j !== i))} />
                </div>
              ))}
              {links.length < 6 && <button type="button" className="btn btn-outline" onClick={() => setLinks((x) => [...x, { label: '', href: '' }])}>Add link</button>}
            </section>

            {SECTIONS.map((sec) => {
              const list = paras.filter((p) => p.section === sec)
              return (
                <section className="panel" key={sec}>
                  <h2>{SECTION_TITLES[sec]}</h2>
                  <p className="hint">
                    {sec === 'decision' && 'The key decision and the alternatives you rejected. '}
                    {sec === 'failure' && 'Something real that went wrong and what you changed. '}
                    {sec === 'architecture' && 'Optional text around the diagram. '}
                    Paragraph IDs never change once created.
                  </p>
                  {list.map((p, i) => (
                    <div className="list-item" key={p.key}>
                      <div>
                        <label className="key" htmlFor={'p-' + p.key}>{p.key}</label>
                        <textarea id={'p-' + p.key} value={p.body} onChange={(e) => setParas((l) => l.map((x) => (x.key === p.key ? { ...x, body: e.target.value } : x)))} />
                      </div>
                      <ItemTools
                        index={i}
                        length={list.length}
                        name={p.key}
                        onMove={(a, b) => setParas((l) => { const others = l.filter((x) => x.section !== sec); return [...others, ...move(list, a, b)] })}
                        onRemove={() => setParas((l) => l.filter((x) => x.key !== p.key))}
                      />
                    </div>
                  ))}
                  <button type="button" className="btn btn-outline" onClick={() => setParas((l) => [...l, { key: nextKey(sec, [...seenKeys, ...l.map((x) => x.key)]), section: sec, body: '' }])}>
                    Add paragraph
                  </button>
                </section>
              )
            })}

            <section className="panel">
              <h2>Diagram and tour (advanced)</h2>
              <p className="hint">JSON for the architecture SVG and the guide&apos;s step-by-step tour. Leave empty for none. Tour steps must name diagram node IDs and cite this project&apos;s paragraph IDs.</p>
              <div className="field-grid">
                <Field label="Diagram" id="diagram" full><textarea id="diagram" className="code" value={diagramText} onChange={(e) => setDiagramText(e.target.value)} spellCheck={false} /></Field>
                <Field label="Tour" id="tour" full><textarea id="tour" className="code" value={tourText} onChange={(e) => setTourText(e.target.value)} spellCheck={false} /></Field>
              </div>
              {jsonError && <p className="field-hint" style={{ color: '#c2410c' }}>{jsonError}</p>}
            </section>
          </>
        )}

        <SaveBar pending={pending} state={state} dirty={dirty} />
      </form>

      <form
        action={deleteProject}
        onSubmit={(e) => { if (!confirm(`Delete "${f.title}" and all its paragraphs? This cannot be undone.`)) e.preventDefault() }}
        style={{ marginTop: -60, marginBottom: 100 }}
      >
        <input type="hidden" name="id" value={project.id} />
        <button type="submit" className="icon-btn danger">Delete this project</button>
      </form>
    </>
  )
}
