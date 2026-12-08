'use client'
import { useSyncExternalStore } from 'react'

// Reads the theme the inline script applied to <html>, and lets the visitor
// switch it. The choice is remembered in this browser only.
function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb)
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => obs.disconnect()
}
const getTheme = () => document.documentElement.getAttribute('data-theme') ?? 'light'

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, getTheme, () => 'light')
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={'Switch to ' + next + ' theme'}
      onClick={() => {
        document.documentElement.setAttribute('data-theme', next)
        try {
          localStorage.setItem('theme', next)
        } catch {
          // Storage blocked: the switch still applies for this page view.
        }
      }}
    >
      {next === 'dark' ? 'Dark' : 'Light'}
    </button>
  )
}
