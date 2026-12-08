'use client'
import { useState, type FormEvent } from 'react'

export function ContactForm() {
  const [state, setState] = useState<{ text: string; sending: boolean }>({ text: '', sending: false })

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const data = Object.fromEntries(new FormData(form)) as Record<string, string>
    if (!data.name?.trim() || !data.email?.trim() || !data.message?.trim()) {
      setState({ text: 'Fill in your name, email and a message.', sending: false })
      return
    }
    if (!/^\S+@\S+\.\S+$/.test(data.email)) {
      setState({ text: 'That email address looks incomplete.', sending: false })
      return
    }
    setState({ text: 'Sending...', sending: true })
    try {
      const res = await fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) })
      const body = (await res.json()) as { message: string }
      setState({ text: body.message, sending: false })
      if (res.ok) form.reset()
    } catch {
      setState({ text: "The message didn't send. Check your connection and try again.", sending: false })
    }
  }

  return (
    <form className="panel" onSubmit={onSubmit} noValidate data-perch="top">
      <div><label className="field" htmlFor="c-name">Name</label><input type="text" id="c-name" name="name" autoComplete="name" maxLength={120} /></div>
      <div><label className="field" htmlFor="c-email">Email</label><input type="email" id="c-email" name="email" autoComplete="email" maxLength={200} /></div>
      <div><label className="field" htmlFor="c-msg">Message</label><textarea id="c-msg" name="message" maxLength={4000} /></div>
      {/* Honeypot: hidden from people, often filled by bots. */}
      <div style={{ position: 'absolute', left: '-9999px' }} aria-hidden="true">
        <label htmlFor="c-website">Website</label><input type="text" id="c-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <button className="btn btn-primary" type="submit" disabled={state.sending}>Send message</button>
      <p className="state" aria-live="polite">{state.text}</p>
      <p className="form-note">Your message is stored so I can reply. <a href="/privacy">Privacy</a></p>
    </form>
  )
}
