import { z } from 'zod'

export const guideRequestSchema = z.object({
  q: z.string().trim().min(1, 'Type a question first.').max(500, 'Keep questions under 500 characters.'),
  /** Earlier turns of this chat (oldest first), so follow-ups make sense. */
  history: z.array(z.object({ q: z.string().max(500), a: z.string().max(900) })).max(3).optional(),
  page: z.enum(['home', 'case', 'cv', 'other']),
  project: z.string().max(80).optional(),
})
export type GuideRequest = z.infer<typeof guideRequestSchema>

export type GuideAction = {
  label: string
  /**
   * href: go to a route. section: scroll to an element id on the home page.
   * tour: start the diagram tour. link: open an external page (live site, download, GitHub) in a new tab.
   * game: start Prism Duel, Zad's game (handled in the browser).
   */
  kind: 'href' | 'section' | 'tour' | 'link' | 'game'
  target: string
  primary?: boolean
}

export type GuideReply = {
  /**
   * answered / not_documented / declined: a normal reply.
   * tour: start the diagram tour. busy: model is rate limited, retry after `retry_after` s.
   * limit: this visitor or the site has used today's allowance. error: something failed.
   */
  status: 'answered' | 'chat' | 'not_documented' | 'declined' | 'tour' | 'busy' | 'limit' | 'error'
  /** Cites are element ids on the current page, or "slug:id" for a paragraph on a case study page. */
  blocks: { text: string; cites: string[] }[]
  actions: GuideAction[]
  trace: string[]
  /** practice: scripted answers. live: Groq. cached: a stored live answer. */
  mode: 'practice' | 'live' | 'cached'
  retry_after?: number
}
