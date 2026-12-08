import { Suspense } from 'react'
import { loadSkills } from '@/lib/admin/load'
import { MissingTables, NotAdmin } from '../MissingTables'
import { SkillsEditor } from './SkillsEditor'

export default function SkillsPage() {
  return (
    <>
      <h1>Skills</h1>
      <p className="muted">Group skills by what you use them for. Link a skill to the project that shows it.</p>
      <Suspense fallback={<p className="muted">Loading...</p>}>
        <Loader />
      </Suspense>
    </>
  )
}

async function Loader() {
  const data = await loadSkills()
  if (!data) return <NotAdmin />
  if (data.missingTables) return <MissingTables />
  return <SkillsEditor groups={data.groups} projects={data.projects} />
}
