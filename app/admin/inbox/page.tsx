import { Suspense } from 'react'
import { loadInbox } from '@/lib/admin/load'
import { NotAdmin } from '../MissingTables'
import { Inbox } from './Inbox'

export default function InboxPage() {
  return (
    <>
      <h1>Inbox</h1>
      <p className="muted">Messages from the contact form, newest first. Replies open in your email app; nothing is sent from the site.</p>
      <Suspense fallback={<p className="muted">Loading...</p>}>
        <Loader />
      </Suspense>
    </>
  )
}

async function Loader() {
  const data = await loadInbox()
  if (!data) return <NotAdmin />
  if (data.error) return <div className="notice warn">Could not load messages: {data.error}</div>
  return <Inbox initial={data.messages} />
}
