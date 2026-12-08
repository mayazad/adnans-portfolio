// Prism Duel: the rules, kept free of the DOM so they can be tested and
// balance-checked on their own (see scripts/duel-sim.mts).
//
// Zad and the visitor take turns firing prisms at a standing board, Zad
// first: Zad, you, Zad, you, Zad, you. A shot scores by how far from the
// centre it crosses the board. If the scores are level after three rounds,
// each fires one more until someone leads (at most three extra rounds; then
// it is a draw).

export type Pt = { x: number; y: number }
export type Player = 'zad' | 'you'
export type Hit = 'bullseye' | 'ring' | 'outer' | 'miss'

export const SHOTS_EACH = 3
export const MAX_SUDDEN_DEATH = 3

/** Ring edges as fractions of the board's radius (centre outwards). */
export const RINGS = { bullseye: 0.22, ring: 0.56, outer: 1 } as const
export const POINTS: Record<Hit, number> = { bullseye: 50, ring: 25, outer: 10, miss: 0 }

/** Score a shot that crossed the board `offset` px from its centre (vertical), on a board of radius `r`. */
export function scoreShot(offset: number, r: number): { hit: Hit; points: number } {
  const d = Math.abs(offset) / r
  const hit: Hit = d <= RINGS.bullseye ? 'bullseye' : d <= RINGS.ring ? 'ring' : d <= RINGS.outer ? 'outer' : 'miss'
  return { hit, points: POINTS[hit] }
}

/** Who fires shot number `i` (0-based). Zad always goes first in a round. */
export const shooter = (i: number): Player => (i % 2 === 0 ? 'zad' : 'you')
/** The round (1-based) that shot `i` belongs to. */
export const roundOf = (i: number) => Math.floor(i / 2) + 1

/**
 * Where the board's centre is, `t` seconds into a round, relative to its home.
 * It moves a little more each round: a gentle bob, then a drift, then a
 * figure-eight. `size` scales the motion to the screen (1 on a laptop).
 */
export function boardOffset(round: number, t: number, size: number, gentle = false): Pt {
  const k = size * (gentle ? 0.5 : 1)
  const tau = Math.PI * 2
  if (round <= 1) return { x: 0, y: Math.sin((tau * t) / 3.2) * 26 * k }
  if (round === 2) return { x: Math.sin((tau * t) / 4.2) * 26 * k, y: Math.sin((tau * t) / 2.6) * 44 * k }
  // Round 3 and sudden death: a figure-eight, a little quicker.
  return { x: Math.sin((tau * t) / 3.4) * 34 * k, y: Math.sin((2 * tau * t) / 3.4) * 46 * k }
}

/** Velocity that takes a prism from `from` to `to` in `time` seconds under gravity `g` (px/s², downwards). */
export function launchVelocity(from: Pt, to: Pt, time: number, g: number): Pt {
  return { x: (to.x - from.x) / time, y: (to.y - from.y - 0.5 * g * time * time) / time }
}

/** Position along a throw after `t` seconds. */
export const along = (from: Pt, v: Pt, g: number, t: number): Pt => ({ x: from.x + v.x * t, y: from.y + v.y * t + 0.5 * g * t * t })

/** A snappy flight time for a throw of this length: about 0.45 to 0.75 s. */
export const flightTime = (from: Pt, to: Pt, size: number) => Math.min(0.75, Math.max(0.45, Math.hypot(to.x - from.x, to.y - from.y) / (1150 * size)))

/** Standard normal sample (Box–Muller). */
export function gauss(rng: () => number = Math.random) {
  const u = Math.max(1e-9, rng()), v = rng()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

/**
 * How far off Zad aims, in board radii (vertical). Zad is decent but not
 * perfect, and quietly keeps games close: sloppier when it is ahead, sharper
 * when it is behind. `lead` is Zad's score minus the visitor's.
 */
export const SPREAD = { base: 0.9, lead: 60, min: 0.7, max: 2.2 } // tuned with scripts/duel-sim.mts
export function zadSpread(lead: number) {
  return SPREAD.base * Math.min(SPREAD.max, Math.max(SPREAD.min, 1 + lead / SPREAD.lead))
}

/** Zad's aiming error for its next shot, as a vertical offset in px on a board of radius `r`. */
export const zadAimError = (lead: number, r: number, rng: () => number = Math.random) => gauss(rng) * zadSpread(lead) * r

export type Outcome = 'you' | 'zad' | 'draw'
/** After the regular rounds (and any sudden death), who won? Null while it should go on. */
export function outcome(scores: Record<Player, number>, shotsFired: number): Outcome | null {
  const regular = SHOTS_EACH * 2
  if (shotsFired < regular || shotsFired % 2 === 1) return null
  if (scores.you !== scores.zad) return scores.you > scores.zad ? 'you' : 'zad'
  if (shotsFired >= regular + MAX_SUDDEN_DEATH * 2) return 'draw'
  return null
}
