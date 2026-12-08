import { useId } from 'react'

/** Static Zad (gem body, crown shards, diamond eyes) for buttons and headers. */
export function ZadIcon({ size = 40, className }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg className={'zad-icon' + (className ? ' ' + className : '')} width={size} height={size} viewBox="-60 -72 120 128" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`b${id}`} cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#312e81" />
          <stop offset="0.55" stopColor="#1b1936" />
          <stop offset="1" stopColor="#0f0e1d" />
        </radialGradient>
        <linearGradient id={`r${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#38bdf8" />
          <stop offset="0.5" stopColor="#c084fc" />
          <stop offset="1" stopColor="#f472b6" />
        </linearGradient>
      </defs>
      <ellipse cx="0" cy="4" rx="56" ry="15" fill="none" stroke="#c084fc" strokeOpacity="0.55" strokeWidth="3" transform="rotate(-16)" />
      <g>
        <polygon points="-34,-54 -26,-42 -34,-32 -42,-42" fill="#a855f7" />
        <polygon points="-14,-68 -6,-56 -14,-44 -22,-56" fill="#38bdf8" />
        <polygon points="14,-68 22,-56 14,-44 6,-56" fill="#e879f9" />
        <polygon points="34,-54 42,-42 34,-32 26,-42" fill="#818cf8" />
      </g>
      <polygon points="0,-42 42,-12 36,26 0,46 -36,26 -42,-12" fill={`url(#b${id})`} stroke={`url(#r${id})`} strokeWidth="3.5" strokeLinejoin="round" />
      <polygon points="-16.5,-9.5 -8,0 -16.5,9.5 -25,0" fill="#38bdf8" />
      <polygon points="16.5,-9.5 25,0 16.5,9.5 8,0" fill="#e879f9" />
      <circle cx="-15.5" cy="1" r="3.6" fill="#090d16" />
      <circle cx="17.5" cy="1" r="3.6" fill="#090d16" />
      <circle cx="-16.7" cy="-0.4" r="1.4" fill="#fff" />
      <circle cx="16.3" cy="-0.4" r="1.4" fill="#fff" />
    </svg>
  )
}
