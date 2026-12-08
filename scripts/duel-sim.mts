// Balance check for Prism Duel: plays many games of Zad against visitors of
// different skill and reports how often the visitor wins, how close games are,
// and typical scores. Run with: npx tsx scripts/duel-sim.mts
import { SHOTS_EACH, SPREAD, gauss, outcome, scoreShot, shooter, zadAimError, type Player } from '../components/guide/zad/duel-rules'

// Optional sweep: DUEL_SPREAD='base,lead,min,max' overrides Zad's aim settings.
if (process.env.DUEL_SPREAD) { const [base, lead, min, max] = process.env.DUEL_SPREAD.split(',').map(Number); Object.assign(SPREAD, { base, lead, min, max }) }
console.log('Zad aim settings:', JSON.stringify(SPREAD))

// A visitor's skill: the spread of their aim (in board radii) and the chance a
// shot is a total fumble (released too early, way off).
const VISITORS = [
  { name: 'beginner', spread: 1.35, fumble: 0.2 },
  { name: 'average', spread: 0.8, fumble: 0.06 },
  { name: 'skilled', spread: 0.42, fumble: 0.02 },
]
const R = 50
const GAMES = 20000

for (const v of VISITORS) {
  let youWin = 0, draws = 0, close = 0, sdGames = 0
  const totals = { you: 0, zad: 0 }
  for (let g = 0; g < GAMES; g++) {
    const scores: Record<Player, number> = { you: 0, zad: 0 }
    let i = 0
    let result = null
    while (!(result = outcome(scores, i))) {
      const who = shooter(i)
      const off = who === 'zad'
        ? zadAimError(scores.zad - scores.you, R)
        : Math.random() < v.fumble ? 3 * R : gauss() * v.spread * R
      scores[who] += scoreShot(off, R).points
      i++
    }
    if (i > SHOTS_EACH * 2) sdGames++
    if (result === 'you') youWin++
    if (result === 'draw') draws++
    if (Math.abs(scores.you - scores.zad) <= 25) close++
    totals.you += scores.you; totals.zad += scores.zad
  }
  const pct = (n: number) => ((n / GAMES) * 100).toFixed(1) + '%'
  console.log(`${v.name.padEnd(9)} visitor wins ${pct(youWin).padStart(6)}  draws ${pct(draws).padStart(5)}  within 25 pts ${pct(close).padStart(6)}  sudden death ${pct(sdGames).padStart(5)}  avg score you ${(totals.you / GAMES).toFixed(0)} / Zad ${(totals.zad / GAMES).toFixed(0)}`)
}
