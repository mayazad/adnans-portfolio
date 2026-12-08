import { isSupabaseConfigured } from '@/lib/env'
import { SetupNotice } from '../SetupNotice'
import { LoginForm } from './LoginForm'

export default function LoginPage() {
  return (
    <div style={{ maxWidth: 380 }}>
      <h1>Sign in</h1>
      <p className="muted">Admin access only. There is no sign-up.</p>
      {isSupabaseConfigured() ? <LoginForm /> : <SetupNotice />}
    </div>
  )
}
