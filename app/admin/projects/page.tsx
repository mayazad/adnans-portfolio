import { Suspense } from 'react'
import { loadProjects } from '@/lib/admin/load'
import { createProject } from '../content-actions'
import { MissingTables, NotAdmin } from '../MissingTables'
import { ProjectsList } from './ProjectsList'

export default function ProjectsPage() {
  return (
    <>
      <h1>Projects</h1>
      <p className="muted">Published projects appear in Selected work in this order. Aim for 4 to 6.</p>
      <Suspense fallback={<p className="muted">Loading...</p>}>
        <Loader />
      </Suspense>
    </>
  )
}

async function Loader() {
  const data = await loadProjects()
  if (!data) return <NotAdmin />
  if (data.missingTables) return <MissingTables />
  const live = data.projects.filter((p) => p.published).length
  return (
    <>
      {data.projects.length > 0 && (live < 4 || live > 6) && (
        <div className="notice warn">{live} published. The plan recommends 4 to 6 so the work list stays focused.</div>
      )}
      <ProjectsList projects={data.projects} />
      <form action={createProject} style={{ marginTop: 16 }}>
        <button className="btn btn-primary" type="submit">New project</button>
      </form>
    </>
  )
}
