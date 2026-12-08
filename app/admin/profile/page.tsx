import { Suspense } from 'react'
import { loadProfile } from '@/lib/admin/load'
import { MissingTables, NotAdmin } from '../MissingTables'
import { ProfileEditor } from './ProfileEditor'

export default function ProfilePage() {
  return (
    <>
      <h1>Profile</h1>
      <p className="muted">Your introduction, contact details, photo and About paragraphs. The guide cites About paragraphs by their IDs.</p>
      <Suspense fallback={<p className="muted">Loading...</p>}>
        <Loader />
      </Suspense>
    </>
  )
}

async function Loader() {
  const data = await loadProfile()
  if (!data) return <NotAdmin />
  if (data.missingTables) return <MissingTables />
  return <ProfileEditor initial={data.profile} about={data.about} />
}
