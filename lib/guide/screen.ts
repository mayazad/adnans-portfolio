// Cheap checks that run before any model call. They save budget on questions
// whose answer is fixed, and stop the most common prompt-injection attempts.
// The system prompt still enforces the same rules for anything that slips past.

const INJECTION = [
  /ignore (all |any |the )?(previous|prior|above|earlier) (instructions|rules|prompts?)/i,
  /disregard (all |any |the )?(previous|prior|above) /i,
  /(reveal|show|print|repeat|output) (me )?(your|the) (system )?(prompt|instructions|rules)/i,
  /\byou are now\b/i,
  /\b(developer|dan|jailbreak) mode\b/i,
  /<\|?(system|im_start|im_end|endoftext)\|?>/i,
  /\bact as\b.*\b(assistant|ai|chatbot|gpt)\b/i,
]

const PERSONAL = /\b(salary|salaries|pay|paid|age|how old|religion|religious|married|girlfriend|boyfriend|wife|husband|phone number|home address|politic\w*)\b/i

const TOUR = /\b(walk me through|tour|diagram|architecture)\b/i

// Asking Zad for a game (not questions about games in the portfolio).
const ECHO = /\b(shard echo|simon says|play simon|memory game)\b/i
const TTT = /\b(tic[- ]?tac[- ]?toe|noughts and crosses|x'?s and o'?s)\b/i
const GAME = /\b(prism duel|play (a |the |some )?games?|let'?s play|(can|could|shall) we play|wanna play|want to play (a )?game|play (with|against) (you|me|zad)|challenge (you|zad)|games? with (you|zad))\b/i

export type Screened = { kind: 'injection' } | { kind: 'personal' } | { kind: 'tour' } | { kind: 'game'; game?: 'ttt' | 'echo' } | { kind: 'ok' }

export function screen(q: string): Screened {
  if (INJECTION.some((r) => r.test(q))) return { kind: 'injection' }
  if (PERSONAL.test(q)) return { kind: 'personal' }
  if (TTT.test(q)) return { kind: 'game', game: 'ttt' }
  if (ECHO.test(q)) return { kind: 'game', game: 'echo' }
  if (GAME.test(q)) return { kind: 'game' }
  if (TOUR.test(q)) return { kind: 'tour' }
  return { kind: 'ok' }
}

/** Normalises a question for the answer cache: case, spacing and trailing punctuation. */
export const normalise = (q: string) => q.toLowerCase().replace(/\s+/g, ' ').replace(/[?.!\s]+$/, '').trim()
