import Link from 'next/link'
import { Suspense } from 'react'
import { loadProject } from '@/lib/admin/load'
import { NotAdmin } from '../../MissingTables'
import { ProjectEditor } from './ProjectEditor'

export default function EditProjectPage(props: PageProps<'/admin/projects/[id]'>) {
  return (
    <>
      <Link href="/admin/projects">All projects</Link>
      <Suspense fallback={<p className="muted">Loading...</p>}>
        <Loader params={props.params} />
      </Suspense>
    </>
  )
}

async function Loader({ params }: { params: PageProps<'/admin/projects/[id]'>['params'] }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) return <p>That project does not exist.</p>
  const data = await loadProject(id)
  if (!data) return <NotAdmin />
  if (!data.found) return <p>That project does not exist.</p>
  return <ProjectEditor project={data.project} paragraphs={data.paragraphs} />
}
