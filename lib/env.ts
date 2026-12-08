// Central place for environment checks, so pages can say what is missing
// instead of crashing while services are not connected yet.

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
export const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabasePublishableKey)
}

/** Server-only: the secret key bypasses RLS. Never import this into client code. */
export function supabaseSecretKey(): string {
  return process.env.SUPABASE_SECRET_KEY ?? ''
}

export function isGroqConfigured(): boolean {
  return Boolean(process.env.GROQ_API_KEY)
}
