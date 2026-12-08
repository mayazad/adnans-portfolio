import Link from 'next/link'
import { Suspense } from 'react'
import { loadOverview } from '@/lib/admin/load'
import { isGroqConfigured, isSupabaseConfigured } from '@/lib/env'
import { currentAdmin } from '@/lib/supabase/server'
import { signOut } from './actions'
import { setSampleNotice } from './content-actions'
import { LoadSampleButton } from './LoadSampleButton'
import { MissingTables } from './MissingTables'
import { SetupNotice } from './SetupNotice'

export default function AdminHome() {
  return (
    <>
      <h1>Overview</h1>
      <Suspense fallback={<p className="muted">Checking your session...</p>}>
        <Status />
      </Suspense>
    </>
  )
}

async function Status() {
  const supabase = isSupabaseConfigured()
  const admin = supabase ? await currentAdmin() : null
  const o = admin ? await loadOverview() : null
  return (
    <>
      {!supabase && <SetupNotice />}
      {supabase && !admin && <div className="notice warn">This account is signed in but is not on the admin list. Add it to the <code>admins</code> table.</div>}
      {o?.missingTables && <MissingTables />}

      {o && !o.missingTables && (
        <div className="panel" style={{ padding: 20, marginTop: 16 }}>
          <h3 style={{ marginBottom: 10 }}>Content</h3>
          {!o.hasProfile ? (
            <>
              <p>The database has no content yet, so the site is showing the built-in sample. Start from the sample and edit it, or fill in each section from scratch.</p>
              <LoadSampleButton />
            </>
          ) : (
            <ul style={{ margin: '0 0 12px', paddingLeft: 18 }}>
              <li><Link href="/admin/projects">Projects</Link>: {o.projectsLive} published of {o.projectsTotal}{(o.projectsLive < 4 || o.projectsLive > 6) && ' (aim for 4 to 6)'}</li>
              <li><Link href="/admin/inbox">Unread messages</Link>: {o.unread}</li>
            </ul>
          )}
          {o.hasProfile && (
            <form action={setSampleNotice} style={{ marginTop: 8 }}>
              <input type="hidden" name="value" value={o.showSampleNotice ? 'off' : 'on'} />
              <span style={{ marginRight: 12 }}>Sample content notice is <strong>{o.showSampleNotice ? 'shown' : 'hidden'}</strong> on the site.</span>
              <button className="btn btn-outline" type="submit">{o.showSampleNotice ? 'Hide it (my content is real)' : 'Show it again'}</button>
            </form>
          )}
        </div>
      )}

      <div className="panel" style={{ padding: 20, marginTop: 16 }}>
        <h3 style={{ marginBottom: 10 }}>Connections</h3>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          <li>Database (Supabase): {supabase ? 'connected' : 'not connected'}</li>
          <li>Guide model (Groq): {isGroqConfigured() ? 'key present (the guide still runs in practice mode until the live agent is built)' : 'not connected'}</li>
        </ul>
      </div>

      {admin && (
        <form action={signOut} style={{ marginTop: 24 }}>
          <span className="muted" style={{ marginRight: 12 }}>Signed in as {admin.email}</span>
          <button className="btn btn-outline" type="submit">Sign out</button>
        </form>
      )}
    </>
  )
}
