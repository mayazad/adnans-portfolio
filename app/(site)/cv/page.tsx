import type { Metadata } from 'next'
import Link from 'next/link'
import { PdfCv } from '@/components/site/PdfCv'
import { getContent } from '@/lib/content'

export const metadata: Metadata = { title: 'CV', description: 'The CV of Md Adnan Hossain Mayaz (PDF).' }

// The CV page shows the CV PDF itself: the same file as every "Download CV"
// button, so it changes the moment a new one is uploaded in admin.
export default async function CvPage() {
  const { profile } = await getContent()
  const local = profile.cv_url.startsWith('/')
  return (
    <div className="wrap cv" data-ctx="CV">
      <header className="cv-head">
        <h1>CV</h1>
        <div className="cv-actions">
          <a className="btn btn-primary" href={profile.cv_url} download={local ? 'Md-Adnan-Hossain-Mayaz-CV.pdf' : undefined} target="_blank" rel="noopener noreferrer">Download PDF</a>
          <a className="btn btn-outline" href={profile.cv_url} target="_blank" rel="noopener noreferrer">Open in new tab</a>
          <Link href="/">Back to site</Link>
        </div>
      </header>
      <PdfCv url={profile.cv_url} title={`CV of ${profile.full_name}`} />
    </div>
  )
}
