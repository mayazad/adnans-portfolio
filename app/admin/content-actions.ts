'use server'

import type { SupabaseClient } from '@supabase/supabase-js'
import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { CONTENT_TAG } from '@/lib/content'
import { SAMPLE_CONTENT } from '@/lib/content/sample'
import { profilePayload, projectPayload, skillsPayload, timelinePayload } from '@/lib/content/schemas'
import { currentAdmin, serviceClient, sessionClient } from '@/lib/supabase/server'
import type { ActionState } from './actions'

// Every action re-checks the admin: server functions are reachable by direct POST.
async function adminClient(): Promise<SupabaseClient | null> {
  if (!(await currentAdmin())) return null
  return sessionClient()
}

async function published(sb: SupabaseClient) {
  await sb.from('content_meta').update({ updated_at: new Date().toISOString() }).eq('id', 1)
  updateTag(CONTENT_TAG)
  // Zad's saved answers were written from the old content. New answers are keyed by
  // the new content anyway; this just keeps the table from filling with stale rows.
  await serviceClient()?.from('guide_answers').delete().neq('key', '')
}

function readPayload(formData: FormData): unknown {
  try {
    return JSON.parse(String(formData.get('payload') ?? 'null'))
  } catch {
    return null
  }
}

const denied: ActionState = { ok: false, message: 'You need to be signed in as the admin to save.' }
const firstIssue = (e: { issues: { path: PropertyKey[]; message: string }[] }) => {
  const i = e.issues[0]
  return i ? `${i.path.join(' > ') || 'Form'}: ${i.message}` : 'Some fields are not valid.'
}

// ---------- Profile and about ----------
export async function saveProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const sb = await adminClient()
  if (!sb) return denied
  const parsed = profilePayload.safeParse(readPayload(formData))
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) }
  const { about, ...profile } = parsed.data
  if (new Set(about.map((a) => a.key)).size !== about.length) return { ok: false, message: 'Two paragraphs share an ID. Reload and try again.' }

  let up = await sb.from('profile').upsert({ id: 1, ...profile, updated_at: new Date().toISOString() })
  let cvNote = ''
  // Before 0006 there is no cv_url column: save everything else and say so.
  if (up.error && /cv_url/.test(up.error.message)) {
    const { cv_url: _cv, ...rest } = profile
    void _cv
    up = await sb.from('profile').upsert({ id: 1, ...rest, updated_at: new Date().toISOString() })
    if (profile.cv_url) cvNote = ' The CV file was not saved: run supabase/migrations/0006_cv_file.sql first.'
  }
  if (up.error) return { ok: false, message: 'Saving the profile failed: ' + up.error.message }
  const rep = await sb.rpc('replace_about', { items: about })
  if (rep.error) return { ok: false, message: 'Profile saved, but the About paragraphs failed: ' + rep.error.message }
  await published(sb)
  return { ok: true, message: 'Saved. The site and Zad are updated.' + cvNote }
}

// ---------- Projects ----------
export async function createProject() {
  const sb = await adminClient()
  if (!sb) redirect('/admin/login')
  const { data: last } = await sb.from('projects').select('position').order('position', { ascending: false }).limit(1).maybeSingle()
  const suffix = Math.random().toString(36).slice(2, 7)
  const { data, error } = await sb
    .from('projects')
    .insert({ slug: 'new-project-' + suffix, title: 'New project', year: new Date().getFullYear(), position: (last?.position ?? -1) + 1 })
    .select('id')
    .single()
  if (error || !data) redirect('/admin/projects?error=create')
  redirect('/admin/projects/' + data.id)
}

export async function saveProject(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const sb = await adminClient()
  if (!sb) return denied
  const parsed = projectPayload.safeParse(readPayload(formData))
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) }
  const { id, paragraphs, ...row } = parsed.data

  const keys = new Set(paragraphs.map((p) => p.key))
  if (keys.size !== paragraphs.length) return { ok: false, message: 'Two paragraphs share an ID. Reload and try again.' }
  if (row.tour) {
    const nodes = new Set(row.diagram?.nodes.map((n) => n.id) ?? [])
    const badNode = row.tour.find((s) => !nodes.has(s.node))
    if (badNode) return { ok: false, message: `Tour step points at node "${badNode.node}", which is not in the diagram.` }
    const badCite = row.tour.flatMap((s) => s.cites).find((c) => !keys.has(c))
    if (badCite) return { ok: false, message: `Tour step cites "${badCite}", which is not a paragraph in this project.` }
  }

  const up = await sb.from('projects').update({ ...row, updated_at: new Date().toISOString() }).eq('id', id)
  if (up.error) {
    const msg = up.error.code === '23505' ? 'Another project already uses that slug.' : up.error.message
    return { ok: false, message: 'Saving failed: ' + msg }
  }
  const rep = await sb.rpc('replace_project_paragraphs', { pid: id, items: paragraphs })
  if (rep.error) return { ok: false, message: 'Project saved, but its paragraphs failed: ' + rep.error.message }
  await published(sb)
  return { ok: true, message: row.published ? 'Saved and live on the site.' : 'Saved as a draft (not published).' }
}

export async function deleteProject(formData: FormData) {
  const sb = await adminClient()
  if (!sb) redirect('/admin/login')
  await sb.from('projects').delete().eq('id', String(formData.get('id')))
  await published(sb)
  redirect('/admin/projects')
}

export async function reorderProjects(ids: string[]): Promise<ActionState> {
  const sb = await adminClient()
  if (!sb) return denied
  const results = await Promise.all(ids.map((id, position) => sb.from('projects').update({ position }).eq('id', id)))
  const failed = results.find((r) => r.error)
  if (failed?.error) return { ok: false, message: 'Reordering failed: ' + failed.error.message }
  await published(sb)
  return { ok: true, message: 'Order saved.' }
}

export async function setProjectPublished(id: string, value: boolean): Promise<ActionState> {
  const sb = await adminClient()
  if (!sb) return denied
  const { error } = await sb.from('projects').update({ published: value }).eq('id', id)
  if (error) return { ok: false, message: error.message }
  await published(sb)
  return { ok: true, message: value ? 'Published.' : 'Hidden from the site.' }
}

// ---------- Skills ----------
export async function saveSkills(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const sb = await adminClient()
  if (!sb) return denied
  const parsed = skillsPayload.safeParse(readPayload(formData))
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) }
  const { error } = await sb.rpc('replace_skill_groups', { items: parsed.data })
  if (error) return { ok: false, message: 'Saving failed: ' + error.message }
  await published(sb)
  return { ok: true, message: 'Saved. The site and Zad are updated.' }
}

// ---------- Education and experience ----------
export async function saveTimeline(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const sb = await adminClient()
  if (!sb) return denied
  const parsed = timelinePayload.safeParse(readPayload(formData))
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) }
  const { error } = await sb.rpc('replace_timeline', { entry_kind: parsed.data.kind, items: parsed.data.entries })
  if (error) return { ok: false, message: 'Saving failed: ' + error.message }
  await published(sb)
  return { ok: true, message: 'Saved. The site and Zad are updated.' }
}

// ---------- Site-wide content switches ----------
export async function setSampleNotice(formData: FormData) {
  const sb = await adminClient()
  if (!sb) redirect('/admin/login')
  await sb.from('content_meta').update({ show_sample_notice: formData.get('value') === 'on' }).eq('id', 1)
  updateTag(CONTENT_TAG)
  redirect('/admin')
}

/** Copies the sample content into empty tables, as a starting point to edit. */
export async function loadSampleContent(): Promise<ActionState> {
  const sb = await adminClient()
  if (!sb) return denied
  const existing = await sb.from('profile').select('id').eq('id', 1).maybeSingle()
  if (existing.error) return { ok: false, message: 'The content tables are missing. Run supabase/migrations/0002_content.sql first.' }
  if (existing.data) return { ok: false, message: 'Content already exists, so nothing was copied.' }

  const s = SAMPLE_CONTENT
  const steps: { label: string; run: () => PromiseLike<{ error: { message: string } | null }> }[] = [
    { label: 'profile', run: () => sb.from('profile').insert({ id: 1, ...s.profile }) },
    { label: 'about', run: () => sb.rpc('replace_about', { items: s.about.map((a) => ({ key: a.id, body: a.body })) }) },
    { label: 'skills', run: () => sb.rpc('replace_skill_groups', { items: s.skills.map((g) => ({ key: g.id, name: g.name, skills: g.skills })) }) },
    { label: 'education', run: () => sb.rpc('replace_timeline', { entry_kind: 'education', items: s.education.map((e) => ({ key: e.id, when_label: e.when, title: e.title, detail: e.detail, verify_url: e.verify_url ?? '' })) }) },
    { label: 'experience', run: () => sb.rpc('replace_timeline', { entry_kind: 'experience', items: s.experience.map((e) => ({ key: e.id, when_label: e.when, title: e.title, detail: e.detail, verify_url: e.verify_url ?? '' })) }) },
  ]
  for (const step of steps) {
    const { error } = await step.run()
    if (error) return { ok: false, message: `Copying ${step.label} failed: ${error.message}` }
  }
  for (const [position, p] of s.projects.entries()) {
    const { data, error } = await sb
      .from('projects')
      .insert({
        slug: p.slug, title: p.title, kind: p.kind, depth: p.depth, year: p.year, what: p.what, stack: p.stack, outcome: p.outcome,
        role: p.role, lede: p.lede, summary_short: p.summary_short, summary_tech: p.summary_tech, stats: p.stats, links: p.links,
        diagram: p.diagram ?? null, tour: p.tour ?? null, has_page: p.has_page, published: true, position,
      })
      .select('id')
      .single()
    if (error || !data) return { ok: false, message: `Copying project "${p.title}" failed: ${error?.message}` }
    const items = p.sections.flatMap((sec) => sec.paragraphs.map((para) => ({ key: para.id, section: sec.key, body: para.body })))
    const rep = await sb.rpc('replace_project_paragraphs', { pid: data.id, items })
    if (rep.error) return { ok: false, message: `Copying paragraphs for "${p.title}" failed: ${rep.error.message}` }
  }
  await sb.from('content_meta').update({ show_sample_notice: true }).eq('id', 1)
  await published(sb)
  return { ok: true, message: 'Sample content copied. Edit each section to replace it with your own.' }
}

// ---------- Inbox ----------
export async function setMessageRead(id: string, value: boolean): Promise<ActionState> {
  const sb = await adminClient()
  if (!sb) return denied
  const { error } = await sb.from('contact_messages').update({ is_read: value }).eq('id', id)
  return error ? { ok: false, message: error.message } : { ok: true, message: value ? 'Marked as read.' : 'Marked as unread.' }
}

export async function deleteMessage(id: string): Promise<ActionState> {
  const sb = await adminClient()
  if (!sb) return denied
  const { error } = await sb.from('contact_messages').delete().eq('id', id)
  return error ? { ok: false, message: error.message } : { ok: true, message: 'Message deleted.' }
}
