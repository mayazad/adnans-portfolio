'use client'
import { useState } from 'react'

export function Readings({ short, tech }: { short: string; tech: string }) {
  const [which, setWhich] = useState<'short' | 'tech'>('short')
  return (
    <div className="readings">
      <div className="seg" role="group" aria-label="Version">
        <button type="button" aria-pressed={which === 'short'} onClick={() => setWhich('short')}>Short version</button>
        <button type="button" aria-pressed={which === 'tech'} onClick={() => setWhich('tech')}>Technical version</button>
      </div>
      <p id="summary" aria-live="polite">{which === 'short' ? short : tech}</p>
    </div>
  )
}
