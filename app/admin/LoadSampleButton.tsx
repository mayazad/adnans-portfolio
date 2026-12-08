'use client'
import { useActionState } from 'react'
import type { ActionState } from './actions'
import { loadSampleContent } from './content-actions'

export function LoadSampleButton() {
  const [state, action, pending] = useActionState<ActionState, FormData>(() => loadSampleContent(), null)
  return (
    <form action={action} style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <button className="btn btn-outline" type="submit" disabled={pending}>{pending ? 'Copying...' : 'Copy sample content into the database'}</button>
      <span role="status" aria-live="polite" className={state ? (state.ok ? 'msg-ok' : 'msg-err') : undefined}>{state?.message}</span>
    </form>
  )
}
