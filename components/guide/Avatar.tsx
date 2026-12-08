// The guide's character: a page with a folded corner and a highlighted line.
// Purely presentational; the eye-follow and moods are driven by CSS classes
// and CSS variables set from the Guide component.
export function Avatar({ className }: { className?: string }) {
  return (
    <svg className={'avatar' + (className ? ' ' + className : '')} viewBox="0 0 64 66" aria-hidden="true" focusable="false">
      <ellipse className="shadow" cx="32" cy="62" rx="15" ry="2.6" />
      <g className="body-g">
        <rect className="foot" x="21" y="54" width="7" height="6" rx="3" />
        <rect className="foot" x="36" y="54" width="7" height="6" rx="3" />
        <path className="page" d="M15 6 H40 L52 18 V52 Q52 56 48 56 H16 Q12 56 12 52 V10 Q12 6 15 6 Z" />
        <path className="fold" d="M40 6 V15 Q40 18 43 18 H52 Z" />
        <line className="line" x1="19" y1="45" x2="45" y2="45" />
        <line className="hl-line" x1="19" y1="50" x2="36" y2="50" />
        <circle className="cheek" cx="19.5" cy="37" r="3" />
        <circle className="cheek" cx="44.5" cy="37" r="3" />
        <g className="pupils">
          <ellipse className="eye" cx="25" cy="29" rx="3.3" ry="4.2" />
          <ellipse className="eye" cx="39" cy="29" rx="3.3" ry="4.2" />
          <circle className="glint" cx="26.2" cy="27.3" r="1.1" />
          <circle className="glint" cx="40.2" cy="27.3" r="1.1" />
        </g>
        <path className="mouth" d="M28 37 Q32 40.5 36 37" />
      </g>
    </svg>
  )
}
