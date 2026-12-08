// Tunable limits for the live guide. Groq allows 8K tokens a minute and
// 200K a day per model on this account (measured 2 Dec 2026).
export const GUIDE = {
  /** Bump when the way Zad answers changes, so saved answers are refreshed. */
  answerVersion: 2,
  model: 'openai/gpt-oss-120b',
  /** Used when the main model is rate limited (it has its own per-minute allowance). */
  fallbackModel: 'openai/gpt-oss-20b',
  /** Live (uncached) questions one visitor may ask per day. */
  perVisitorDaily: 20,
  /** Tokens the public guide may use per day; the rest is kept for admin and evals. */
  dailyTokenBudget: 150_000,
  maxCompletionTokens: 900,
  timeoutMs: 25_000,
  /** Auto-retry after a 429 only if Groq asks us to wait this long or less. */
  maxRetryAfterSeconds: 30,
} as const
