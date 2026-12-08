import { Suspense } from 'react'
import { loadTimeline } from '@/lib/admin/load'
import { MissingTables, NotAdmin } from '../MissingTables'
import { TimelineEditor } from './TimelineEditor'

export default function ExperiencePage() {
  return (
    <>
      <h1>Education and experience</h1>
      <p className="muted">Shown on the home page and the CV. Experience includes research, internships, awards and certificates. Only real entries.</p>
      <Suspense fallback={<p className="muted">Loading...</p>}>
        <Loader />
      </Suspense>
    </>
  )
}

async function Loader() {
  const data = await loadTimeline()
  if (!data) return <NotAdmin />
  if (data.missingTables) return <MissingTables />
  return (
    <div style={{ display: 'grid', gap: 40 }}>
      <TimelineEditor kind="education" entries={data.entries.filter((e) => e.kind === 'education')} />
      <TimelineEditor kind="experience" entries={data.entries.filter((e) => e.kind === 'experience')} />
    </div>
  )
}
