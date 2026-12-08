'use client'
import { useActionState, useMemo, useState } from 'react'
import { ItemTools, move, nextKey, SaveBar } from '@/components/admin/ui'
import type { ActionState } from '../actions'
import { saveSkills } from '../content-actions'

type Skill = { name: string; project_slug: string | null }
type Group = { key: string; name: string; skills: Skill[] }

export function SkillsEditor({ groups, projects }: { groups: Group[]; projects: { slug: string; title: string }[] }) {
  const [list, setList] = useState<Group[]>(groups)
  const [baseline, setBaseline] = useState(() => JSON.stringify(groups))
  const seen = useMemo(() => groups.map((g) => g.key), [groups])
  const dirty = JSON.stringify(list) !== baseline

  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => {
    const r = await saveSkills(prev, fd)
    if (r?.ok) setBaseline(JSON.stringify(list))
    return r
  }, null)

  const updateGroup = (key: string, fn: (g: Group) => Group) => setList((l) => l.map((g) => (g.key === key ? fn(g) : g)))

  return (
    <form action={action} className="editor">
      <input type="hidden" name="payload" value={JSON.stringify(list)} />
      {list.length === 0 && <p className="muted">No skill groups yet.</p>}
      {list.map((g, gi) => (
        <section className="panel" key={g.key}>
          <div className="list-item" style={{ borderTop: 0, paddingTop: 0 }}>
            <div>
              <label className="field" htmlFor={'g-' + g.key}>Group name</label>
              <input id={'g-' + g.key} type="text" value={g.name} onChange={(e) => updateGroup(g.key, (x) => ({ ...x, name: e.target.value }))} placeholder="Modelling" />
            </div>
            <ItemTools index={gi} length={list.length} name={'group ' + (g.name || g.key)} onMove={(a, b) => setList((l) => move(l, a, b))} onRemove={() => setList((l) => l.filter((x) => x.key !== g.key))} />
          </div>
          {g.skills.map((s, si) => (
            <div className="inline-row two" key={si}>
              <input aria-label="Skill name" type="text" value={s.name} placeholder="PyTorch" onChange={(e) => updateGroup(g.key, (x) => ({ ...x, skills: x.skills.map((y, j) => (j === si ? { ...y, name: e.target.value } : y)) }))} />
              <select aria-label={`Project that shows ${s.name || 'this skill'}`} value={s.project_slug ?? ''} onChange={(e) => updateGroup(g.key, (x) => ({ ...x, skills: x.skills.map((y, j) => (j === si ? { ...y, project_slug: e.target.value || null } : y)) }))}>
                <option value="">No linked project</option>
                {projects.map((p) => <option key={p.slug} value={p.slug}>{p.title}</option>)}
              </select>
              <ItemTools index={si} length={g.skills.length} name={s.name || 'skill'} onMove={(a, b) => updateGroup(g.key, (x) => ({ ...x, skills: move(x.skills, a, b) }))} onRemove={() => updateGroup(g.key, (x) => ({ ...x, skills: x.skills.filter((_, j) => j !== si) }))} />
            </div>
          ))}
          <button type="button" className="btn btn-outline" onClick={() => updateGroup(g.key, (x) => ({ ...x, skills: [...x.skills, { name: '', project_slug: null }] }))}>Add skill</button>
        </section>
      ))}
      <div>
        <button type="button" className="btn btn-outline" onClick={() => setList((l) => [...l, { key: nextKey('skills', [...seen, ...l.map((x) => x.key)]), name: '', skills: [] }])}>Add group</button>
      </div>
      <SaveBar pending={pending} state={state} dirty={dirty} />
    </form>
  )
}
