import { z } from 'zod'
import { serviceClient } from '@/lib/supabase/server'

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(200),
  message: z.string().trim().min(1).max(4000),
  website: z.string().optional(), // honeypot
})

// Messages are inserted with the server's secret key only; the database has
// no public insert policy on contact_messages.
export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ message: 'The form data was not readable. Try again.' }, { status: 400 })
  }
  const parsed = schema.safeParse(body)
  if (!parsed.success) return Response.json({ message: 'Check your name, email and message, then send again.' }, { status: 400 })
  // Bots that fill the hidden field get a normal-looking reply and nothing is stored.
  if (parsed.data.website) return Response.json({ message: 'Thanks, your message was sent.' })

  const sb = serviceClient()
  if (!sb) {
    return Response.json({ message: "The contact form isn't connected yet. Please use the email address instead." }, { status: 503 })
  }
  const { error } = await sb.from('contact_messages').insert({ name: parsed.data.name, email: parsed.data.email, message: parsed.data.message })
  if (error) return Response.json({ message: "The message didn't save. Please try again or use email." }, { status: 500 })
  return Response.json({ message: "Thanks, your message was sent. I'll reply by email." })
}
