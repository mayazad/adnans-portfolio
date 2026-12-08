import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { connection } from 'next/server'
import { isSupabaseConfigured, supabasePublishableKey, supabaseSecretKey, supabaseUrl } from '@/lib/env'

/** Client that acts as the signed-in admin (RLS applies). */
export async function sessionClient(): Promise<SupabaseClient | null> {
  // Request-time only: the auth client reads the clock and the request cookies.
  await connection()
  if (!isSupabaseConfigured()) return null
  const cookieStore = await cookies()
  return createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Called during Server Component render; the proxy refreshes the session instead.
        }
      },
    },
  })
}

/**
 * Service client that bypasses RLS. It deliberately ignores cookies so a
 * visitor's session can never replace the secret key. Server only.
 */
export function serviceClient(): SupabaseClient | null {
  const key = supabaseSecretKey()
  if (!supabaseUrl || !key) return null
  return createClient(supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

/** Returns the signed-in user if they are in the admins table, else null. */
export async function currentAdmin() {
  const sb = await sessionClient()
  if (!sb) return null
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return null
  const { data: isAdmin } = await sb.rpc('is_admin')
  return isAdmin === true ? { id: user.id, email: user.email ?? '' } : null
}
