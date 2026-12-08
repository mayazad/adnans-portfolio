import { createHash } from 'node:crypto'
import type { Project, SiteContent } from '@/lib/content/types'
import type { GuideAction } from './types'

// Builds the text the model reads. Every citable line starts with [id], and
// each id matches an element id on the page so the guide can highlight it.

export type Scope = {
  kind: 'profile' | 'project'
  text: string
  /** IDs the model may cite, mapped to how the client should show them. */
  ids: Set<string>
  /** The text of each citable line, used to check citations. */
  texts: Map<string, string>
  /** Project slugs (with a page) the model may ask to open. */
  projectSlugs: string[]
  allowedActions: GuideAction[]
  version: string
  ownerName: string
}

const plain = (s: string) => s.replaceAll('**', '').replace(/\s+/g, ' ').trim()

export function profileScope(c: SiteContent): Scope {
  const ids = new Set<string>()
  const texts = new Map<string, string>()
  const lines: string[] = []
  const add = (id: string, text: string) => {
    if (!text.trim()) return
    ids.add(id)
    texts.set(id, plain(text))
    lines.push(`[${id}] ${plain(text)}`)
  }
  const p = c.profile
  lines.push('## Profile')
  add('intro.positioning', `${p.full_name}: ${p.positioning}`)
  add('intro.open', p.open_to)
  if (p.currently) add('intro.currently', `Currently: ${p.currently}`)
  for (const a of c.about) add(a.id, a.body)
  lines.push('', '## Projects (index)')
  for (const pr of c.projects)
    add(
      `work.${pr.slug}`,
      `${pr.title} (${pr.year}, ${pr.depth === 'case_study' ? 'case study' : 'short'}${pr.has_page ? `, page: /work/${pr.slug}` : ''}). ${pr.what}. Stack: ${pr.stack.join(', ')}. Outcome: ${pr.outcome}.${pr.role ? ` Role: ${pr.role}.` : ''}` +
        (pr.stats.length ? ` Facts: ${pr.stats.map((s) => `${s.label} ${s.value}`).join('; ')}.` : '') +
        (pr.links.length ? ` Links: ${pr.links.map((l) => `${l.label} ${l.href}`).join('; ')}.` : ''),
    )
  lines.push('', '## Skills')
  for (const g of c.skills) add(g.id, `${g.name}: ${g.skills.map((s) => s.name + (s.project_slug ? ` (used in ${s.project_slug})` : '')).join(', ')}`)
  lines.push('', '## Education')
  for (const e of c.education) add(e.id, `${e.title} (${e.when}). ${e.detail}`)
  lines.push('', '## Experience, awards and certificates')
  for (const e of c.experience) add(e.id, `${e.title} (${e.when}). ${e.detail}`)
  lines.push('', '## Contact')
  add('contact.1', `Email is the quickest way to reach him: ${p.email}. ${p.reply_time} Location: ${p.location}.${p.github_url ? ` GitHub: ${p.github_url}.` : ''}${p.linkedin_url ? ` LinkedIn: ${p.linkedin_url}.` : ''} His CV can be downloaded as a PDF, or read on the CV page (/cv).`)

  const pages = c.projects.filter((x) => x.has_page)
  const allowedActions: GuideAction[] = [
    { label: 'See all work', kind: 'section', target: 'work' },
    { label: 'Go to contact', kind: 'section', target: 'contact' },
    { label: 'Read the About section', kind: 'section', target: 'about' },
    { label: 'Download CV (PDF)', kind: 'link', target: p.cv_url },
    ...pages.map((x) => ({ label: `Open ${x.title}`, kind: 'href' as const, target: `/work/${x.slug}` })),
    ...c.projects.flatMap((x) => x.links.map((l) => ({ label: `${x.title}: ${l.label}`, kind: 'link' as const, target: l.href }))),
    ...(p.github_url ? [{ label: 'GitHub', kind: 'link' as const, target: p.github_url }] : []),
    ...(p.linkedin_url ? [{ label: 'LinkedIn', kind: 'link' as const, target: p.linkedin_url }] : []),
  ]
  const text = lines.join('\n')
  return { kind: 'profile', text, ids, texts, projectSlugs: pages.map((x) => x.slug), allowedActions, version: hash(text), ownerName: firstName(p.full_name) }
}

export function projectScope(c: SiteContent, pr: Project): Scope {
  const ids = new Set<string>()
  const texts = new Map<string, string>()
  const lines: string[] = []
  const add = (id: string, text: string) => {
    if (!text.trim()) return
    ids.add(id)
    texts.set(id, plain(text))
    lines.push(`[${id}] ${plain(text)}`)
  }
  lines.push(`## Case study: ${pr.title} (${pr.year})`)
  lines.push(`Role: ${pr.role || 'not stated'}. Stack: ${pr.stack.join(', ')}. Outcome: ${plain(pr.outcome)}.`)
  add('lede', pr.lede)
  if (pr.stats.length) add('stats', pr.stats.map((s) => `${s.label}: ${s.value}${s.note ? ` (${s.note})` : ''}`).join('. ') + '.')
  if (pr.links.length) add('links', `Links for ${pr.title}: ${pr.links.map((l) => `${l.label} ${l.href}`).join('; ')}.`)
  add('summary', `${pr.summary_short} Technical: ${pr.summary_tech}`)
  for (const sec of pr.sections) {
    lines.push('', `### ${sec.title}`)
    for (const para of sec.paragraphs) add(para.id, para.body)
  }
  if (pr.diagram) {
    lines.push('', '### Architecture diagram')
    for (const n of pr.diagram.nodes) lines.push(`Diagram node "${n.label}": ${n.sub.join(' ')}`)
  }
  const allowedActions: GuideAction[] = [
    { label: 'See all work', kind: 'href', target: '/#work' },
    { label: 'Go to contact', kind: 'href', target: '/#contact' },
    ...(pr.tour?.length ? [{ label: 'Walk me through the diagram', kind: 'tour' as const, target: 'architecture' }] : []),
    ...pr.links.map((l) => ({ label: l.label, kind: 'link' as const, target: l.href })),
  ]
  const text = lines.join('\n')
  return { kind: 'project', text, ids, texts, projectSlugs: [], allowedActions, version: hash(text), ownerName: firstName(c.profile.full_name) }
}

const STOP = new Set('the a an and or of to in on for with his he him her she they this that these those what which who whom why how when where was were is are be been being did does do done has have had about into from over under than then there their them it its as at by not no yes can could would should will just also very more most any some all each other such only own same so too use used using project projects work site website built build make made mayaz portfolio question questions answer answers'.split(' '))
const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length > 2 && !STOP.has(w)))

/**
 * The case study a home-page question is most likely about, so it can be
 * included from the start. An exact title or slug wins; otherwise the project
 * whose title, summary and paragraphs share the most distinctive words with
 * the question (at least 2, and clearly ahead of the next one).
 */
export function relevantProject(c: SiteContent, question: string): string | undefined {
  const pages = c.projects.filter((p) => p.has_page)
  const q = ' ' + question.toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' '
  const named = pages.filter((p) => q.includes(' ' + p.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ') || q.includes(' ' + p.slug.replace(/-/g, ' ') + ' '))
  if (named.length === 1) return named[0].slug
  const qw = words(question)
  if (qw.size === 0) return undefined
  const scored = pages
    .map((p) => {
      const doc = words([p.title, p.what, p.lede, p.summary_short, p.summary_tech, ...p.sections.flatMap((s) => s.paragraphs.map((x) => x.body))].join(' '))
      return { slug: p.slug, score: [...qw].filter((w) => doc.has(w)).length }
    })
    .sort((a, b) => b.score - a.score)
  const [best, next] = scored
  return best && best.score >= 2 && (!next || best.score > next.score) ? best.slug : undefined
}

/** Distinctive words, used to compare an answer with the paragraphs it cites. */
export const contentWords = words

/**
 * A fingerprint of everything Zad can read. Saved answers are keyed by it, so any
 * change in admin (even a case study paragraph) means fresh answers.
 */
export const contentVersion = (c: SiteContent) => hash(JSON.stringify({ ...c, updated_label: '' }))

const firstName = (full: string) => full.trim().split(/\s+/).pop() ?? full
const hash = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16)

/** Rough token estimate (about 3.6 characters per token for English prose). */
export const estimateTokens = (s: string) => Math.ceil(s.length / 3.6)
