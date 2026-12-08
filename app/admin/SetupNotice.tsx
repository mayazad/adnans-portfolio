export function SetupNotice() {
  return (
    <div className="notice warn">
      <p><strong>Supabase isn&apos;t connected yet.</strong> You can try the options below as a preview, but saving needs a database.</p>
      <p style={{ margin: 0 }}>
        To connect: create a Supabase project, run <code>supabase/migrations/0001_init.sql</code>, then add
        {' '}<code>NEXT_PUBLIC_SUPABASE_URL</code>, <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> and <code>SUPABASE_SECRET_KEY</code> to <code>.env.local</code>.
      </p>
    </div>
  )
}
