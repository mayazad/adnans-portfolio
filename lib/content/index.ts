import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import { z } from 'zod'
import { publicClient } from '@/lib/supabase/public'
import { SAMPLE_CONTENT } from './sample'
import { diagramSchema, linkSchema, SECTION_TITLES, SECTIONS, skillsListSchema, statSchema, tourSchema } from './schemas'
import { DEFAULT_CV_URL, DEFAULT_SETTINGS, type Project, type SiteContent, type SiteSettings } from './types'

export const SETTINGS_TAG = 'settings'
export const CONTENT_TAG = 'content'

const settingsSchema = z.object({
  style: z.enum(['night', 'legacy']).catch('night'),
  guide_character: z.enum(['zad', 'legacy']).catch('zad'),
  guide_motion: z.enum(['lively', 'calm', 'docked']).catch('calm'),
  // Missing until 0005 is run: Balanced.
  guide_talk: z.enum(['quiet', 'balanced', 'chatty']).catch('balanced'),
  palette: z.enum(['harbour', 'evergreen', 'cobalt']),
  font: z.enum(['schibsted', 'hanken', 'familjen']),
  theme_default: z.enum(['light', 'dark', 'system']),
  allow_theme_toggle: z.boolean(),
  updated_at: z.string().nullable(),
})

/** Appearance settings chosen in Admin > Appearance. Falls back to defaults. */
export async function getSettings(): Promise<SiteSettings> {
  'use cache'
  cacheLife('hours')
  cacheTag(SETTINGS_TAG)
  const sb = publicClient()
  if (!sb) return DEFAULT_SETTINGS
  // select('*') so the site keeps working before 0004 adds the style columns.
  const { data, error } = await sb.from('site_settings').select('*').eq('id', 1).maybeSingle()
  if (error || !data) return DEFAULT_SETTINGS
  const parsed = settingsSchema.safeParse(data)
  return parsed.success ? parsed.data : DEFAULT_SETTINGS
}

const dateLabel = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' }).format(new Date(iso))

function safe<T>(schema: z.ZodType<T>, value: unknown, fallback: T): T {
  const r = schema.safeParse(value)
  return r.success ? r.data : fallback
}

/**
 * Site content from Supabase. Falls back to the sample content when Supabase
 * is not connected or the profile has not been created yet.
 */
export async function getContent(): Promise<SiteContent> {
  'use cache'
  cacheLife('hours')
  cacheTag(CONTENT_TAG)
  const sb = publicClient()
  if (!sb) return SAMPLE_CONTENT

  const [meta, profile, about, projects, paras, skills, timeline] = await Promise.all([
    sb.from('content_meta').select('show_sample_notice, updated_at').eq('id', 1).maybeSingle(),
    sb.from('profile').select('*').eq('id', 1).maybeSingle(),
    sb.from('about_paragraphs').select('key, body').order('position'),
    sb.from('projects').select('*').eq('published', true).order('position'),
    sb.from('project_paragraphs').select('project_id, key, section, body').order('position'),
    sb.from('skill_groups').select('key, name, skills').order('position'),
    sb.from('timeline_entries').select('*').order('position'),
  ])
  // Tables missing (0002 not run) or profile not created yet: keep the sample site.
  if (profile.error || !profile.data) return SAMPLE_CONTENT

  const p = profile.data
  const projectList: Project[] = (projects.data ?? []).map((row) => {
    const own = (paras.data ?? []).filter((x) => x.project_id === row.id)
    const diagram = row.diagram ? safe(diagramSchema.nullable(), row.diagram, null) : null
    return {
      slug: row.slug,
      title: row.title,
      kind: row.kind,
      depth: row.depth,
      year: row.year,
      what: row.what,
      stack: row.stack ?? [],
      outcome: row.outcome,
      role: row.role,
      lede: row.lede,
      summary_short: row.summary_short,
      summary_tech: row.summary_tech,
      stats: safe(z.array(statSchema), row.stats, []),
      links: safe(z.array(linkSchema), row.links, []),
      diagram: diagram ?? undefined,
      tour: row.tour ? safe(tourSchema, row.tour, []) : undefined,
      has_page: row.has_page,
      sections: SECTIONS.map((key) => ({
        key,
        title: SECTION_TITLES[key],
        paragraphs: own.filter((x) => x.section === key).map((x) => ({ id: x.key, body: x.body })),
      })).filter((s) => s.paragraphs.length > 0 || (s.key === 'architecture' && diagram)),
    }
  })

  const entries = timeline.data ?? []
  const toEntry = (e: (typeof entries)[number]) => ({ id: e.key, when: e.when_label, title: e.title, detail: e.detail, verify_url: e.verify_url })

  return {
    is_sample: meta.data?.show_sample_notice ?? false,
    updated_label: dateLabel(meta.data?.updated_at ?? p.updated_at),
    profile: {
      full_name: p.full_name,
      positioning: p.positioning,
      open_to: p.open_to,
      currently: p.currently,
      location: p.location,
      email: p.email,
      reply_time: p.reply_time,
      github_url: p.github_url,
      linkedin_url: p.linkedin_url,
      photo_url: p.photo_url,
      // Before 0006 there is no cv_url column; fall back to the bundled PDF.
      cv_url: (p as { cv_url?: string | null }).cv_url || DEFAULT_CV_URL,
    },
    about: (about.data ?? []).map((a) => ({ id: a.key, body: a.body })),
    projects: projectList,
    skills: (skills.data ?? []).map((g) => ({ id: g.key, name: g.name, skills: safe(skillsListSchema, g.skills, []) })),
    education: entries.filter((e) => e.kind === 'education').map(toEntry),
    experience: entries.filter((e) => e.kind === 'experience').map(toEntry),
  }
}

export async function getProject(slug: string) {
  const content = await getContent()
  return content.projects.find((p) => p.slug === slug && p.has_page) ?? null
}
