import { z } from 'zod'

// Validation shared by the content loader and the admin save actions.

const url = z.string().trim().url().max(500)
const optionalUrl = z.union([url, z.literal('')]).transform((v) => (v === '' ? null : v)).nullable()

export const statSchema = z.object({ label: z.string().trim().min(1).max(40), value: z.string().trim().min(1).max(40), note: z.string().trim().max(60).optional() })
export const linkSchema = z.object({ label: z.string().trim().min(1).max(40), href: url })

export const diagramSchema = z.object({
  title: z.string().max(200),
  desc: z.string().max(1000),
  caption: z.string().max(300),
  viewBox: z.string().regex(/^\d+ \d+ \d+ \d+$/),
  nodes: z.array(z.object({ id: z.string().min(1).max(40), label: z.string().max(60), sub: z.array(z.string().max(60)).max(4), x: z.number(), y: z.number(), w: z.number().positive(), h: z.number().positive() })).max(20),
  edges: z.array(z.object({ d: z.string().max(200), label: z.object({ text: z.string().max(40), x: z.number(), y: z.number() }).optional() })).max(40),
})
export const tourSchema = z.array(z.object({ node: z.string().min(1).max(40), text: z.string().min(1).max(400), cites: z.array(z.string().max(40)).max(5) })).max(12)
export const skillsListSchema = z.array(z.object({ name: z.string().trim().min(1).max(40), project_slug: z.string().max(80).nullable() })).max(20)

export const SECTIONS = ['problem', 'decision', 'architecture', 'failure', 'result'] as const
export const SECTION_TITLES: Record<(typeof SECTIONS)[number], string> = {
  problem: 'Problem',
  decision: 'Decision',
  architecture: 'Architecture',
  failure: 'What failed',
  result: 'Result',
}

// ---------- Admin payloads ----------

export const profilePayload = z.object({
  full_name: z.string().trim().min(1).max(120),
  positioning: z.string().trim().min(1).max(240),
  open_to: z.string().trim().max(300),
  currently: z.string().trim().max(200).transform((v) => v || null),
  location: z.string().trim().max(120),
  email: z.string().trim().email().max(200),
  reply_time: z.string().trim().max(160),
  github_url: optionalUrl,
  linkedin_url: optionalUrl,
  photo_url: optionalUrl,
  cv_url: optionalUrl.optional(),
  about: z.array(z.object({ key: z.string().regex(/^about\.\d+$/), body: z.string().trim().min(1).max(2000) })).max(12),
})

export const projectPayload = z.object({
  id: z.string().uuid(),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Slug: lowercase letters, numbers and single hyphens.').max(80),
  title: z.string().trim().min(1).max(120),
  kind: z.enum(['research', 'personal', 'course', 'competition', 'work']),
  depth: z.enum(['case_study', 'short']),
  year: z.number().int().min(2000).max(2100),
  what: z.string().trim().max(200),
  stack: z.array(z.string().trim().min(1).max(40)).max(12),
  outcome: z.string().trim().max(200),
  role: z.string().trim().max(120),
  lede: z.string().trim().max(400),
  summary_short: z.string().trim().max(1200),
  summary_tech: z.string().trim().max(1200),
  stats: z.array(statSchema).max(4),
  links: z.array(linkSchema).max(6),
  diagram: diagramSchema.nullable(),
  tour: tourSchema.nullable(),
  has_page: z.boolean(),
  published: z.boolean(),
  paragraphs: z.array(z.object({ key: z.string().regex(/^(problem|decision|architecture|failure|result)\.\d+$/), section: z.enum(SECTIONS), body: z.string().trim().min(1).max(3000) })).max(60),
})

export const skillsPayload = z.array(z.object({ key: z.string().regex(/^skills\.\d+$/), name: z.string().trim().min(1).max(60), skills: skillsListSchema })).max(10)

export const timelinePayload = z.object({
  kind: z.enum(['education', 'experience']),
  entries: z.array(z.object({ key: z.string().regex(/^(edu|exp)\.\d+$/), when_label: z.string().trim().max(60), title: z.string().trim().min(1).max(160), detail: z.string().trim().max(400), verify_url: optionalUrl })).max(20),
})
