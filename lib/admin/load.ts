import 'server-only'
import { currentAdmin, sessionClient } from '@/lib/supabase/server'

// Uncached reads for the admin editors (they need drafts and the latest data).
// Each returns null when the visitor is not the admin.

async function client() {
  if (!(await currentAdmin())) return null
  return sessionClient()
}

export type AdminProfile = {
  full_name: string; positioning: string; open_to: string; currently: string | null; location: string; email: string
  reply_time: string; github_url: string | null; linkedin_url: string | null; photo_url: string | null; cv_url?: string | null
}

export async function loadProfile() {
  const sb = await client()
  if (!sb) return null
  const [p, a] = await Promise.all([
    sb.from('profile').select('*').eq('id', 1).maybeSingle(),
    sb.from('about_paragraphs').select('key, body').order('position'),
  ])
  if (p.error) return { missingTables: true as const }
  return { missingTables: false as const, profile: (p.data as AdminProfile | null) ?? null, about: (a.data ?? []) as { key: string; body: string }[] }
}

export type AdminProjectRow = {
  id: string; slug: string; title: string; kind: string; depth: string; year: number; what: string; stack: string[]; outcome: string
  role: string; lede: string; summary_short: string; summary_tech: string; stats: unknown; links: unknown; diagram: unknown; tour: unknown
  has_page: boolean; published: boolean; position: number
}

export async function loadProjects() {
  const sb = await client()
  if (!sb) return null
  const { data, error } = await sb.from('projects').select('id, slug, title, year, depth, has_page, published, position').order('position')
  if (error) return { missingTables: true as const, projects: [] }
  return { missingTables: false as const, projects: data as Pick<AdminProjectRow, 'id' | 'slug' | 'title' | 'year' | 'depth' | 'has_page' | 'published' | 'position'>[] }
}

export async function loadProject(id: string) {
  const sb = await client()
  if (!sb) return null
  const [p, paras] = await Promise.all([
    sb.from('projects').select('*').eq('id', id).maybeSingle(),
    sb.from('project_paragraphs').select('key, section, body').eq('project_id', id).order('position'),
  ])
  if (p.error || !p.data) return { found: false as const }
  return { found: true as const, project: p.data as AdminProjectRow, paragraphs: (paras.data ?? []) as { key: string; section: string; body: string }[] }
}

export async function loadSkills() {
  const sb = await client()
  if (!sb) return null
  const [g, p] = await Promise.all([
    sb.from('skill_groups').select('key, name, skills').order('position'),
    sb.from('projects').select('slug, title, has_page').order('position'),
  ])
  if (g.error) return { missingTables: true as const, groups: [], projects: [] }
  return {
    missingTables: false as const,
    groups: (g.data ?? []) as { key: string; name: string; skills: { name: string; project_slug: string | null }[] }[],
    projects: ((p.data ?? []) as { slug: string; title: string; has_page: boolean }[]).filter((x) => x.has_page),
  }
}

export async function loadTimeline() {
  const sb = await client()
  if (!sb) return null
  const { data, error } = await sb.from('timeline_entries').select('key, kind, when_label, title, detail, verify_url').order('position')
  if (error) return { missingTables: true as const, entries: [] }
  return { missingTables: false as const, entries: (data ?? []) as { key: string; kind: 'education' | 'experience'; when_label: string; title: string; detail: string; verify_url: string | null }[] }
}

export async function loadOverview() {
  const sb = await client()
  if (!sb) return null
  const [meta, profile, projects, unread] = await Promise.all([
    sb.from('content_meta').select('show_sample_notice, updated_at').eq('id', 1).maybeSingle(),
    sb.from('profile').select('full_name').eq('id', 1).maybeSingle(),
    sb.from('projects').select('published'),
    sb.from('contact_messages').select('id', { count: 'exact', head: true }).eq('is_read', false),
  ])
  if (meta.error) return { missingTables: true as const }
  const list = (projects.data ?? []) as { published: boolean }[]
  return {
    missingTables: false as const,
    showSampleNotice: meta.data?.show_sample_notice ?? false,
    hasProfile: Boolean(profile.data),
    projectsTotal: list.length,
    projectsLive: list.filter((x) => x.published).length,
    unread: unread.count ?? 0,
  }
}

export type InboxMessage = { id: string; name: string; email: string; message: string; is_read: boolean; created_at: string }

export async function loadInbox() {
  const sb = await client()
  if (!sb) return null
  const { data, error } = await sb.from('contact_messages').select('id, name, email, message, is_read, created_at').order('created_at', { ascending: false }).limit(200)
  if (error) return { error: error.message, messages: [] as InboxMessage[] }
  return { error: null, messages: (data ?? []) as InboxMessage[] }
}
