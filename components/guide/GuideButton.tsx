'use client'
import type { ReactNode } from 'react'

export const GUIDE_EVENT = 'guide:ask'
export type GuideEventDetail = { q?: string }

/** Opens the guide from anywhere on the page, optionally asking a question. */
export function askGuide(q?: string) {
  window.dispatchEvent(new CustomEvent<GuideEventDetail>(GUIDE_EVENT, { detail: { q } }))
}

export function GuideButton({ q, className, children }: { q?: string; className?: string; children: ReactNode }) {
  return (
    <button type="button" className={className} onClick={() => askGuide(q)}>
      {children}
    </button>
  )
}
