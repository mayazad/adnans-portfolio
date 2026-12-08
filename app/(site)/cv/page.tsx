import type { Metadata } from 'next'
import Link from 'next/link'
import { Bold } from '@/components/site/Bold'
import { PrintButton } from '@/components/site/PrintButton'
import { getContent } from '@/lib/content'

export const metadata: Metadata = { title: 'CV' }

export default async function CvPage() {
  const { profile, projects, skills, education, experience } = await getContent()
  return (
    <div className="wrap cv" data-ctx="CV">
      <div className="cv-actions">
        <a className="btn btn-primary" href={profile.cv_url} download={profile.cv_url.startsWith('/') ? 'Md-Adnan-Hossain-Mayaz-CV.pdf' : undefined} target="_blank" rel="noopener noreferrer">Download PDF</a>
        <PrintButton />
        <Link href="/">Back to site</Link>
      </div>
      <div className="panel cv-sheet">
        <h1>{profile.full_name}</h1>
        <p style={{ margin: '6px 0 0' }}>{profile.positioning}</p>
        <div className="contact-line">
          <span>{profile.email}</span>
          <span>{profile.location}</span>
          {profile.github_url && <span>{profile.github_url.replace(/^https?:\/\//, '')}</span>}
          {profile.linkedin_url && <span>{profile.linkedin_url.replace(/^https?:\/\//, '')}</span>}
        </div>

        <h2>Projects</h2>
        {projects.map((p) => (
          <div className="item" key={p.slug}>
            <strong>{p.title}</strong>
            <span className="when">{p.year}</span>
            <p>{p.what}. <Bold text={p.outcome} />.</p>
          </div>
        ))}

        {education.length > 0 && <h2>Education</h2>}
        {education.map((e) => (
          <div className="item" key={e.id}><strong>{e.title}</strong><span className="when">{e.when}</span>{e.detail && <p>{e.detail}</p>}</div>
        ))}

        {experience.length > 0 && <h2>Experience and awards</h2>}
        {experience.map((e) => (
          <div className="item" key={e.id}><strong>{e.title}</strong><span className="when">{e.when}</span>{e.detail && <p>{e.detail}</p>}</div>
        ))}

        <h2>Skills</h2>
        <p>{skills.flatMap((g) => g.skills.map((s) => s.name)).join(', ')}</p>
      </div>
    </div>
  )
}
