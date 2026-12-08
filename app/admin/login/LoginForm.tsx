'use client'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { browserClient } from '@/lib/supabase/browser'

export function LoginForm() {
  const router = useRouter()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const sb = browserClient()
    if (!sb) return setError('Supabase is not connected.')
    const fd = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    const { error } = await sb.auth.signInWithPassword({ email: String(fd.get('email')), password: String(fd.get('password')) })
    setBusy(false)
    if (error) return setError('Sign-in failed: check the email and password.')
    router.replace('/admin')
    router.refresh()
  }

  return (
    <form onSubmit={onSubmit} className="panel" style={{ padding: 20, marginTop: 16 }}>
      <div style={{ marginBottom: 14 }}><label className="field" htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="username" required /></div>
      <div style={{ marginBottom: 14 }}><label className="field" htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
      <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
      {error && <p role="alert" style={{ marginTop: 12, color: 'var(--ink)' }}>{error}</p>}
    </form>
  )
}
