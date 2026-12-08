'use client'
import { useActionState, useEffect, useRef, useState } from 'react'
import { CHARACTERS, FONTS, MOTIONS, PALETTES, STYLES, TALKS, THEMES, type FontChoice, type GuideCharacter, type GuideMotion, type GuideTalk, type Palette, type SiteSettings, type SiteStyle, type ThemeDefault } from '@/lib/content/types'
import { saveAppearance, type ActionState } from '../actions'

// Swatch colours shown on each palette card: brand, accent, tint.
const SWATCH: Record<Palette, [string, string, string]> = {
  harbour: ['#234f7d', '#0f7b77', '#eaf1f8'],
  evergreen: ['#275c48', '#9a5a12', '#e7f1eb'],
  cobalt: ['#2647a8', '#b8541a', '#e9eefc'],
}

function applyPreview(st: SiteStyle, p: Palette, f: FontChoice, t: ThemeDefault) {
  const d = document.documentElement
  d.setAttribute('data-style', st)
  d.setAttribute('data-palette', p)
  d.setAttribute('data-font', f)
  const resolved = t === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t
  d.setAttribute('data-theme', resolved)
}

export function AppearanceForm({ initial, canSave }: { initial: SiteSettings; canSave: boolean }) {
  const [style, setStyle] = useState<SiteStyle>(initial.style)
  const [character, setCharacter] = useState<GuideCharacter>(initial.guide_character)
  const [motion, setMotion] = useState<GuideMotion>(initial.guide_motion)
  const [talk, setTalk] = useState<GuideTalk>(initial.guide_talk)
  const [palette, setPalette] = useState<Palette>(initial.palette)
  const [font, setFont] = useState<FontChoice>(initial.font)
  const [theme, setTheme] = useState<ThemeDefault>(initial.theme_default)
  const [allowToggle, setAllowToggle] = useState(initial.allow_theme_toggle)
  const [state, action, pending] = useActionState<ActionState, FormData>(saveAppearance, null)
  const original = useRef<{ s: string | null; p: string | null; f: string | null; t: string | null } | null>(null)

  // Remember what <html> had, so leaving the page without saving restores it.
  useEffect(() => {
    const d = document.documentElement
    original.current = { s: d.getAttribute('data-style'), p: d.getAttribute('data-palette'), f: d.getAttribute('data-font'), t: d.getAttribute('data-theme') }
    return () => {
      const o = original.current
      if (!o) return
      if (o.s) d.setAttribute('data-style', o.s)
      if (o.p) d.setAttribute('data-palette', o.p)
      if (o.f) d.setAttribute('data-font', o.f)
      if (o.t) d.setAttribute('data-theme', o.t)
    }
  }, [])

  useEffect(() => {
    applyPreview(style, palette, font, theme)
  }, [style, palette, font, theme])

  // After a successful save, the previewed values become the new baseline.
  useEffect(() => {
    if (state?.ok) original.current = { s: style, p: palette, f: font, t: document.documentElement.getAttribute('data-theme') }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  const dirty = style !== initial.style || character !== initial.guide_character || motion !== initial.guide_motion || talk !== initial.guide_talk || palette !== initial.palette || font !== initial.font || theme !== initial.theme_default || allowToggle !== initial.allow_theme_toggle

  return (
    <form action={action} style={{ marginTop: 24 }}>
      <fieldset className="group">
        <legend>Style</legend>
        <div className="choice-grid">
          {STYLES.map((o) => (
            <label key={o.value} className="choice">
              <input type="radio" name="style" value={o.value} checked={style === o.value} onChange={() => setStyle(o.value)} />
              <span className="card"><strong>{o.label}</strong><span className="muted" style={{ display: 'block', fontSize: '0.9rem' }}>{o.note}</span></span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="group">
        <legend>Guide character</legend>
        <div className="choice-grid">
          {CHARACTERS.map((o) => (
            <label key={o.value} className="choice">
              <input type="radio" name="guide_character" value={o.value} checked={character === o.value} onChange={() => setCharacter(o.value)} />
              <span className="card"><strong>{o.label}</strong><span className="muted" style={{ display: 'block', fontSize: '0.9rem' }}>{o.note}</span></span>
            </label>
          ))}
        </div>
        {character === 'zad' && (
          <div className="choice-grid" style={{ marginTop: 12 }}>
            {MOTIONS.map((o) => (
              <label key={o.value} className="choice">
                <input type="radio" name="guide_motion" value={o.value} checked={motion === o.value} onChange={() => setMotion(o.value)} />
                <span className="card"><strong>{o.label}</strong><span className="muted" style={{ display: 'block', fontSize: '0.9rem' }}>{o.note}</span></span>
              </label>
            ))}
          </div>
        )}
        {character === 'zad' && (
          <>
            <p className="muted" style={{ margin: '16px 0 0', fontSize: '0.9rem' }}>Talkativeness: how often Zad speaks without being asked</p>
            <div className="choice-grid" style={{ marginTop: 8 }}>
              {TALKS.map((o) => (
                <label key={o.value} className="choice">
                  <input type="radio" name="guide_talk" value={o.value} checked={talk === o.value} onChange={() => setTalk(o.value)} />
                  <span className="card"><strong>{o.label}</strong><span className="muted" style={{ display: 'block', fontSize: '0.9rem' }}>{o.note}</span></span>
                </label>
              ))}
            </div>
          </>
        )}
        {character !== 'zad' && <input type="hidden" name="guide_motion" value={motion} />}
        {character !== 'zad' && <input type="hidden" name="guide_talk" value={talk} />}
      </fieldset>

      <fieldset className="group">
        <legend>Palette</legend>
        <div className="choice-grid">
          {PALETTES.map((p) => (
            <label key={p.value} className="choice">
              <input type="radio" name="palette" value={p.value} checked={palette === p.value} onChange={() => setPalette(p.value)} />
              <span className="card">
                <span className="swatches" aria-hidden="true">{SWATCH[p.value].map((c) => <i key={c} style={{ background: c }} />)}</span>
                <strong>{p.label}</strong>
                <span className="muted" style={{ display: 'block', fontSize: '0.9rem' }}>{p.note}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="group">
        <legend>Font</legend>
        <div className="choice-grid">
          {FONTS.map((f) => (
            <label key={f.value} className="choice">
              <input type="radio" name="font" value={f.value} checked={font === f.value} onChange={() => setFont(f.value)} />
              <span className="card" style={{ fontFamily: `var(--font-${f.value}), system-ui` }}>
                <strong style={{ fontSize: '1.3rem', display: 'block' }}>Aa Bb 123</strong>
                <span className="muted" style={{ fontSize: '0.9rem' }}>{f.label}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="group">
        <legend>Theme</legend>
        <div className="choice-grid">
          {THEMES.map((t) => (
            <label key={t.value} className="choice">
              <input type="radio" name="theme_default" value={t.value} checked={theme === t.value} onChange={() => setTheme(t.value)} />
              <span className="card"><strong>{t.label}</strong></span>
            </label>
          ))}
        </div>
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 14 }}>
          <input type="checkbox" name="allow_theme_toggle" checked={allowToggle} onChange={(e) => setAllowToggle(e.target.checked)} />
          Let visitors switch between light and dark
        </label>
      </fieldset>

      <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn btn-primary" type="submit" disabled={!canSave || pending || !dirty}>
          {pending ? 'Saving...' : 'Save changes'}
        </button>
        {!canSave && <span className="muted">Preview only: saving needs Supabase and an admin sign-in.</span>}
        {canSave && !dirty && !state && <span className="muted">No changes yet.</span>}
        <span role="status" aria-live="polite">{state?.message}</span>
      </div>
    </form>
  )
}
