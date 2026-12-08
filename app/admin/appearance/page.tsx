import { Suspense } from 'react'
import { getSettings } from '@/lib/content'
import { isSupabaseConfigured } from '@/lib/env'
import { currentAdmin } from '@/lib/supabase/server'
import { SetupNotice } from '../SetupNotice'
import { AppearanceForm } from './AppearanceForm'

export default function AppearancePage() {
  return (
    <>
      <h1>Appearance</h1>
      <p className="muted">Choose the palette, font and theme for the public site. Changes preview here straight away and go live when you save.</p>
      <Suspense fallback={<p className="muted">Loading settings...</p>}>
        <Loader />
      </Suspense>
    </>
  )
}

async function Loader() {
  const configured = isSupabaseConfigured()
  const [settings, admin] = await Promise.all([getSettings(), configured ? currentAdmin() : Promise.resolve(null)])
  return (
    <>
      {!configured && <SetupNotice />}
      {configured && !admin && <div className="notice warn">Sign in as the admin to save changes.</div>}
      <AppearanceForm initial={settings} canSave={Boolean(admin)} />
    </>
  )
}
