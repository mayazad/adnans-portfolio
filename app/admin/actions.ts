'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { SETTINGS_TAG } from '@/lib/content'
import { currentAdmin, sessionClient } from '@/lib/supabase/server'

export type ActionState = { ok: boolean; message: string } | null

const appearanceSchema = z.object({
  style: z.enum(['night', 'legacy']),
  guide_character: z.enum(['zad', 'legacy']),
  guide_motion: z.enum(['lively', 'calm', 'docked']),
  guide_talk: z.enum(['quiet', 'balanced', 'chatty']),
  palette: z.enum(['harbour', 'evergreen', 'cobalt']),
  font: z.enum(['schibsted', 'hanken', 'familjen']),
  theme_default: z.enum(['light', 'dark', 'system']),
  allow_theme_toggle: z.boolean(),
})

export async function saveAppearance(_prev: ActionState, formData: FormData): Promise<ActionState> {
  // Server functions can be called directly, so check the admin every time.
  const admin = await currentAdmin()
  if (!admin) return { ok: false, message: 'You need to be signed in as the admin to save.' }

  const parsed = appearanceSchema.safeParse({
    style: formData.get('style'),
    guide_character: formData.get('guide_character'),
    guide_motion: formData.get('guide_motion'),
    guide_talk: formData.get('guide_talk') ?? 'balanced',
    palette: formData.get('palette'),
    font: formData.get('font'),
    theme_default: formData.get('theme_default'),
    allow_theme_toggle: formData.get('allow_theme_toggle') === 'on',
  })
  if (!parsed.success) return { ok: false, message: 'One of the choices was not recognised. Reload the page and try again.' }

  const sb = await sessionClient()
  if (!sb) return { ok: false, message: 'Supabase is not connected.' }
  const save = (data: Record<string, unknown>) => sb.from('site_settings').update({ ...data, updated_at: new Date().toISOString() }).eq('id', 1)
  let { error } = await save(parsed.data)
  // Before 0005 is run there is no guide_talk column: save everything else and say so.
  if (error && /guide_talk/.test(error.message)) {
    const { guide_talk: _skip, ...rest } = parsed.data
    void _skip
    ;({ error } = await save(rest))
    if (!error) {
      updateTag(SETTINGS_TAG)
      return { ok: true, message: 'Saved, except Talkativeness: run supabase/migrations/0005_guide_talk.sql to enable it.' }
    }
  }
  if (error) {
    const missing = /column|schema cache/i.test(error.message)
    return { ok: false, message: missing ? 'Saving failed: run supabase/migrations/0004_style_and_guide.sql first, then try again.' : 'Saving failed: ' + error.message }
  }

  updateTag(SETTINGS_TAG)
  return { ok: true, message: 'Saved. The public site now uses these settings.' }
}

export async function signOut() {
  const sb = await sessionClient()
  await sb?.auth.signOut()
  redirect('/admin/login')
}
