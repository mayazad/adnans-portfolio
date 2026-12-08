import type { GuideAction } from './types'
import type { Project, SiteContent } from '@/lib/content/types'
import { contentWords, type Scope } from './snapshot'

// Zad's knowledge: the whole portfolio as small passages (profile, about,
// every project's full case study, skills, education, experience, contact).
// For each question the most relevant passages are picked from all of it
// (retrieval), within a token budget, so Zad can answer anything the site
// covers from any page without sending the whole site every time.

export type Page = { page: 'home' | 'case' | 'cv' | 'other'; project?: string }
type Passage = {
  /** The label the model cites, unique across the portfolio. */
  label: string
  /** How the browser shows the citation: an element id on this page, "slug:id" on a case study, or "home:id". */
  cite: string
  text: string
  /** Which heading it sits under in the context. */
  group: string
  /** Always included (short, high-value lines). */
  core: boolean
  /** Original order, so the context reads naturally. */
  order: number
  /** The project it belongs to, if any. */
  slug?: string
}

const plain = (s: string) => s.replaceAll('**', '').replace(/\s+/g, ' ').trim()
/** Rough stem, so study / studying / studies and deploy / deployed match. */
const stem = (w: string) => w.replace(/(ies)$/, 'y').replace(/(ing|ed|es|s)$/, '').replace(/(.)\1$/, '$1')
const stems = (s: string) => new Set([...contentWords(s)].map(stem).filter((w) => w.length > 2))
const tokens = (s: string) => Math.ceil(s.length / 3.6)

function allPassages(c: SiteContent, where: Page): Passage[] {
  const out: Passage[] = []
  const onHome = where.page === 'home'
  const add = (p: Omit<Passage, 'order' | 'text'> & { text: string }) => { if (p.text.trim()) out.push({ ...p, text: plain(p.text), order: out.length }) }
  const prof = (id: string, text: string, core = false) => add({ label: id, cite: onHome ? id : `home:${id}`, text, group: 'Profile', core })
  const p = c.profile

  prof('intro.positioning', `${p.full_name}: ${p.positioning}`, true)
  prof('intro.open', p.open_to, true)
  if (p.currently) prof('intro.currently', `Currently: ${p.currently}`, true)
  for (const a of c.about) prof(a.id, a.body)
  for (const pr of c.projects)
    add({
      label: `work.${pr.slug}`, cite: onHome ? `work.${pr.slug}` : `home:work.${pr.slug}`, group: 'Projects (one line each)', core: true, slug: pr.slug,
      text: `${pr.title} (${pr.year}, ${pr.depth === 'case_study' ? 'case study' : 'short'}${pr.has_page ? `, page /work/${pr.slug}` : ''}). ${pr.what}. Stack: ${pr.stack.join(', ')}. Outcome: ${pr.outcome}.${pr.role ? ` Role: ${pr.role}.` : ''}`,
    })
  for (const g of c.skills) prof(g.id, `Skills, ${g.name}: ${g.skills.map((s) => s.name + (s.project_slug ? ` (used in ${s.project_slug})` : '')).join(', ')}`)
  for (const e of c.education) prof(e.id, `Education: ${e.title} (${e.when}). ${e.detail}`, true)
  // Experience, contests, awards and certificates: short and asked about a lot ("competitions?" won't match "hackathon"), so always included.
  for (const e of c.experience) prof(e.id, `Experience/award: ${e.title} (${e.when}). ${e.detail}`, true)
  prof('contact.1', `Contact: email is the quickest way to reach him: ${p.email}. ${p.reply_time} Location: ${p.location}.${p.github_url ? ` GitHub: ${p.github_url}.` : ''}${p.linkedin_url ? ` LinkedIn: ${p.linkedin_url}.` : ''} His CV can be downloaded as a PDF, or read on the CV page (/cv).`, true)

  for (const pr of c.projects.filter((x) => x.has_page)) {
    const here = where.page === 'case' && where.project === pr.slug
    const group = `Project: ${pr.title} (${pr.year}), page /work/${pr.slug}`
    const proj = (id: string, text: string, core = false) => add({ label: `${pr.slug}:${id}`, cite: here ? id : `${pr.slug}:${id}`, text, group, core: core && here, slug: pr.slug })
    proj('lede', pr.lede, true)
    if (pr.stats.length) proj('stats', `${pr.title} facts: ` + pr.stats.map((s) => `${s.label}: ${s.value}${s.note ? ` (${s.note})` : ''}`).join('. ') + '.', true)
    if (pr.links.length) proj('links', `Links for ${pr.title}: ${pr.links.map((l) => `${l.label} ${l.href}`).join('; ')}.`, true)
    proj('summary', `${pr.title}: ${pr.summary_short} Technical: ${pr.summary_tech}`, true)
    for (const sec of pr.sections) for (const para of sec.paragraphs) proj(para.id, `${pr.title}, ${sec.title.toLowerCase()}: ${para.body}`)
    if (pr.diagram) proj('architecture', `${pr.title} architecture diagram: ` + pr.diagram.nodes.map((n) => `${n.label} (${n.sub.join(' ')})`).join('; ') + '.')
  }
  return out
}

/** Projects the text names by title or slug. */
function named(c: SiteContent, text: string): Set<string> {
  const t = ' ' + text.toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' '
  return new Set(c.projects.filter((p) => t.includes(' ' + p.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ') || t.includes(' ' + p.slug.replace(/-/g, ' ') + ' ')).map((p) => p.slug))
}

/**
 * Picks the passages for one question: the core lines, then the best matches
 * from the whole portfolio until the budget is used. Matching weighs rare words
 * more (a word in every passage says little), favours the projects the question
 * or the conversation names, and the project whose page the visitor is on.
 */
export function knowledgeScope(c: SiteContent, where: Page, question: string, history: { q: string; a: string }[] = [], budget = 2300): Scope & { citeMap: Map<string, string> } {
  const all = allPassages(c, where)
  const docs = all.map((p) => stems(p.text))
  const df = new Map<string, number>()
  for (const d of docs) for (const w of d) df.set(w, (df.get(w) ?? 0) + 1)
  const idf = (w: string) => Math.log(1 + all.length / (df.get(w) ?? all.length))
  const recent = history.slice(-2).map((h) => h.q + ' ' + h.a).join(' ')
  const qw = stems(question), hw = stems(recent)
  const focus = named(c, question), earlier = named(c, recent)
  const score = (p: Passage, i: number) => {
    let s = 0
    for (const w of docs[i]) { if (qw.has(w)) s += idf(w); else if (hw.has(w)) s += 0.4 * idf(w) }
    if (p.slug && focus.has(p.slug)) s += 4
    else if (p.slug && earlier.has(p.slug)) s += 2
    if (p.slug && where.page === 'case' && where.project === p.slug) s += 1.5
    return s
  }
  const picked = new Set<number>()
  let used = 0
  all.forEach((p, i) => { if (p.core) { picked.add(i); used += tokens(p.text) + 4 } })
  // A project the question names: bring its overview too.
  all.forEach((p, i) => { if (p.slug && focus.has(p.slug) && /:(lede|summary|stats|links)$/.test(p.label) && !picked.has(i)) { picked.add(i); used += tokens(p.text) + 4 } })
  const ranked = all.map((p, i) => ({ i, s: score(p, i) })).filter((x) => x.s > 0 && !picked.has(x.i)).sort((a, b) => b.s - a.s)
  for (const { i } of ranked) {
    const t = tokens(all[i].text) + 4
    if (used + t > budget) continue
    picked.add(i); used += t
  }

  const chosen = all.filter((_, i) => picked.has(i)).sort((a, b) => a.order - b.order)
  const lines: string[] = []
  let group = ''
  for (const p of chosen) {
    if (p.group !== group) { lines.push('', `## ${p.group}`); group = p.group }
    lines.push(`[${p.label}] ${p.text}`)
  }
  const ids = new Set(chosen.map((p) => p.label))
  const texts = new Map(chosen.map((p) => [p.label, p.text]))
  const citeMap = new Map(chosen.map((p) => [p.label, p.cite]))

  const pr = c.profile
  const current: Project | undefined = where.page === 'case' ? c.projects.find((x) => x.slug === where.project) : undefined
  const allowedActions: GuideAction[] = [
    { label: 'See all work', kind: 'section', target: 'work' },
    { label: 'Go to contact', kind: 'section', target: 'contact' },
    { label: 'Read the About section', kind: 'section', target: 'about' },
    { label: 'Download CV (PDF)', kind: 'link', target: pr.cv_url },
    ...c.projects.filter((x) => x.has_page).map((x) => ({ label: `Open ${x.title}`, kind: 'href' as const, target: `/work/${x.slug}` })),
    ...c.projects.flatMap((x) => x.links.map((l) => ({ label: `${x.title}: ${l.label}`, kind: 'link' as const, target: l.href }))),
    ...(pr.github_url ? [{ label: 'GitHub', kind: 'link' as const, target: pr.github_url }] : []),
    ...(pr.linkedin_url ? [{ label: 'LinkedIn', kind: 'link' as const, target: pr.linkedin_url }] : []),
    ...(current?.tour?.length ? [{ label: 'Walk me through the diagram', kind: 'tour' as const, target: 'architecture' }] : []),
  ]
  return {
    kind: current ? 'project' : 'profile', text: lines.join('\n').trim(), ids, texts, projectSlugs: [], allowedActions,
    version: '', ownerName: pr.full_name.trim().split(/\s+/).pop() ?? pr.full_name, citeMap,
  }
}
