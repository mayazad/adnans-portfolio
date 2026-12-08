import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabasePublishableKey, supabaseUrl } from '@/lib/env'

// Cookie-free client for reading public content. Safe inside 'use cache'
// functions because it never touches the request.
export function publicClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null
  return createClient(supabaseUrl, supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
