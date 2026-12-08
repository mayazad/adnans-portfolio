import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { GuideButton } from '@/components/guide/GuideButton'
import { Diagram } from '@/components/site/Diagram'
import { Readings } from '@/components/site/Readings'
import { getContent, getProject, getSettings } from '@/lib/content'

export async function generateStaticParams() {
  const { projects } = await getContent()
  return projects.filter((p) => p.has_page).map((p) => ({ slug: p.slug }))
}

export async function generateMetadata(props: PageProps<'/work/[slug]'>): Promise<Metadata> {
  'use cache'
  const { slug } = await props.params
  const p = await getProject(slug)
  if (!p) return { title: 'Page not found' }
  const url = `/work/${p.slug}`
  return {
    title: p.title,
    description: p.lede,
    alternates: { canonical: url },
    openGraph: { type: 'article', title: p.title, description: p.lede, url },
    twitter: { card: 'summary_large_image', title: p.title, description: p.lede },
  }
}

const SECTION_CTX: Record<string, string> = { problem: 'Problem', decision: 'Decision', architecture: 'Architecture', failure: 'What failed', result: 'Result' }

// Params are read inside Suspense so the shared page shell stays instant
// (Next 16 partial prefetching). The fallback shows only on a cold load.
export default function CaseStudyPage(props: PageProps<'/work/[slug]'>) {
  return (
    <Suspense fallback={<div className="case-hero"><div className="wrap"><p className="muted">Loading the case study...</p></div></div>}>
      <CaseStudy params={props.params} />
    </Suspense>
  )
}

async function CaseStudy({ params }: { params: PageProps<'/work/[slug]'>['params'] }) {
  const { slug } = await params
  const [p, settings] = await Promise.all([getProject(slug), getSettings()])
  if (!p) notFound()
  const zadOn = settings.guide_character === 'zad'

  return (
    <>
      <div className="case-hero" data-ctx="Overview">
        <div className="wrap">
          <Link className="back" href="/#work">All work</Link>
          <br />
          {p.depth === 'case_study' && <span className="badge">Case study</span>}
          <h1 data-perch="end">{p.title}</h1>
          <p className="lede" id="lede">{p.lede}</p>
          {p.links.length > 0 && (
            <div className="case-links" id="links">
              {p.links.map((l) => {
                const main = /live|demo|site|download/i.test(l.label)
                return (
                  <a key={l.href} className={'case-link' + (main ? ' main' : '')} href={l.href} target="_blank" rel="noopener noreferrer">
                    {l.label} <span aria-hidden="true">↗</span>
                  </a>
                )
              })}
            </div>
          )}
          {p.stats.length > 0 && (
            <dl className="tiles" id="stats">
              {p.stats.map((s, i) => (
                <div className="panel" key={s.label}>
                  <dt>{s.label}</dt>
                  <dd className={i < 2 ? 'big' : undefined}>{s.value}</dd>
                  {s.note && <dd className="note">{s.note}</dd>}
                </div>
              ))}
            </dl>
          )}
          <Readings short={p.summary_short} tech={p.summary_tech} />
        </div>
      </div>

      <div className="wrap">
        <article className="case-body" aria-label="Case study">
          {p.sections.map((sec) => (
            <section key={sec.key} id={sec.key === 'architecture' ? 'architecture' : undefined} data-ctx={SECTION_CTX[sec.key]}>
              <h2>{sec.title}</h2>
              {sec.paragraphs.map((para) => (
                <p key={para.id} id={para.id} className="para">
                  <span className="pid">{para.id}</span>
                  {para.body}
                </p>
              ))}
              {sec.key === 'architecture' && p.diagram && (
                <>
                  <Diagram diagram={p.diagram} />
                  <p className="figcap">{p.diagram.caption}</p>
                  {p.tour && (
                    <div className="diagram-actions">
                      <GuideButton className="btn btn-outline" q="Walk me through the diagram">Walk me through it</GuideButton>
                    </div>
                  )}
                </>
              )}
            </section>
          ))}

          {/* Quick questions for the guide: a slim row, not a box. */}
          <div className="ask-chips" role="group" aria-label={`Ask ${zadOn ? 'Zad' : 'the guide'} about ${p.title}`}>
            <span className="ask-chips-label"><i className="gem" aria-hidden="true" />Ask {zadOn ? 'Zad' : 'the guide'}:</span>
            <GuideButton className="ask-chip" q="Give me the 30-second version of this project">The 30-second version</GuideButton>
            <GuideButton className="ask-chip" q={`What was the hardest part of ${p.title}?`}>What was hardest?</GuideButton>
            <GuideButton className="ask-chip" q={`Why did he build ${p.title} this way?`}>Why built this way?</GuideButton>
          </div>
        </article>
      </div>

      {p.tour && <script id="guide-tour" type="application/json" dangerouslySetInnerHTML={{ __html: JSON.stringify(p.tour) }} />}
    </>
  )
}
