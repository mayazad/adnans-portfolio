export function MissingTables() {
  return (
    <div className="notice warn">
      <p><strong>The content tables don&apos;t exist yet.</strong></p>
      <p style={{ margin: 0 }}>Run <code>supabase/migrations/0002_content.sql</code> in the Supabase SQL Editor, then reload this page.</p>
    </div>
  )
}

export function NotAdmin() {
  return <div className="notice warn">Sign in as the admin to edit content.</div>
}
