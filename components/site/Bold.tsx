import { Fragment } from 'react'

/** Renders text where **double asterisks** mark bold. No HTML is interpreted. */
export function Bold({ text }: { text: string }) {
  const parts = text.split('**')
  return (
    <>
      {parts.map((p, i) => (i % 2 === 1 ? <strong key={i}>{p}</strong> : <Fragment key={i}>{p}</Fragment>))}
    </>
  )
}

export const stripBold = (text: string) => text.replaceAll('**', '')
