// Balance check for tic-tac-toe with Zad: plays series of games against
// visitors of different skill, alternating who starts, with Zad's lead
// carried between games as on the site. Run with: npx tsx scripts/ttt-sim.mts
import { emptyBoard, freeCells, result, winningCells, zadMove, type Board, type Who } from '../components/guide/zad/ttt-rules'

const pick = (xs: number[]) => xs[Math.floor(Math.random() * xs.length)]
// Visitor styles: random taps; casual (takes wins and blocks it notices, else
// random); careful (wins, blocks, prefers centre and corners, sees forks rarely).
const VISITORS: { name: string; move: (b: Board) => number }[] = [
  { name: 'random', move: (b) => pick(freeCells(b)) },
  {
    name: 'casual', move: (b) => {
      const w = winningCells(b, 'you'); if (w.length && Math.random() < 0.85) return pick(w)
      const bl = winningCells(b, 'zad'); if (bl.length && Math.random() < 0.7) return pick(bl)
      return pick(freeCells(b))
    },
  },
  {
    name: 'careful', move: (b) => {
      const w = winningCells(b, 'you'); if (w.length) return pick(w)
      const bl = winningCells(b, 'zad'); if (bl.length && Math.random() < 0.95) return pick(bl)
      if (b[4] === null) return 4
      const corners = [0, 2, 6, 8].filter((i) => b[i] === null)
      return corners.length && Math.random() < 0.7 ? pick(corners) : pick(freeCells(b))
    },
  },
]

const SERIES = 4000, GAMES = 5
for (const v of VISITORS) {
  let you = 0, zad = 0, draws = 0
  for (let s = 0; s < SERIES; s++) {
    let lead = 0
    for (let g = 0; g < GAMES; g++) {
      const b = emptyBoard()
      let turn: Who = g % 2 === 0 ? 'you' : 'zad' // the visitor starts the first game
      let r = result(b)
      while (!r) {
        const cell = turn === 'you' ? v.move(b) : zadMove(b, lead).cell
        b[cell] = turn
        turn = turn === 'you' ? 'zad' : 'you'
        r = result(b)
      }
      if (r === 'draw') draws++
      else if (r.who === 'you') { you++; lead-- } else { zad++; lead++ }
    }
  }
  const n = SERIES * GAMES, pct = (x: number) => ((x / n) * 100).toFixed(1).padStart(5) + '%'
  console.log(`${v.name.padEnd(8)} visitor wins ${pct(you)}  draws ${pct(draws)}  Zad wins ${pct(zad)}`)
}
