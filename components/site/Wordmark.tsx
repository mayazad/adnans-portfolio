/** "Mayaz" in the handwritten wordmark font, with the accent dot. */
export function Wordmark({ name, className }: { name: string; className?: string }) {
  return (
    <span className={'wordmark' + (className ? ' ' + className : '')} aria-hidden="true">
      {name.trim().split(/\s+/).pop()}
      <span className="wordmark-dot" />
    </span>
  )
}
