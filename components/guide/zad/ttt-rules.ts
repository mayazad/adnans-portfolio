// Tic-tac-toe with Zad: the rules and Zad's thinking, free of the DOM so they
// can be tested and balance-checked (see scripts/ttt-sim.mts).
//
// Zad plays well, but not perfectly: it always takes a win it can see, nearly
// always blocks yours, and otherwise plays the best move most of the time.
// Over a series it gets a little sloppier when it is ahead and sharper when it
// is behind, so a careful player can win.

export type Who = 'you' | 'zad'
export type Cell = Who | null
export type Board = Cell[]

export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]] as const
export const other = (w: Who): Who => (w === 'you' ? 'zad' : 'you')
export const emptyBoard = (): Board => Array(9).fill(null)
export const freeCells = (b: Board) => b.flatMap((c, i) => (c ? [] : [i]))

/** The winner and the winning line, 'draw' when the board is full, or null while play goes on. */
export function result(b: Board): { who: Who; line: readonly number[] } | 'draw' | null {
  for (const l of LINES) {
    const [a, c, d] = l
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return { who: b[a] as Who, line: l }
  }
  return b.every(Boolean) ? 'draw' : null
}

/** Cells where `who` would complete a line right now. */
export function winningCells(b: Board, who: Who): number[] {
  return freeCells(b).filter((i) => { const n = [...b]; n[i] = who; const r = result(n); return r !== null && r !== 'draw' && r.who === who })
}

/** Lines where `who` has two and the third is free (threats). */
export const threats = (b: Board, who: Who) => LINES.filter((l) => l.filter((i) => b[i] === who).length === 2 && l.some((i) => b[i] === null)).length

/** Score of the position for Zad with `turn` to move: +10 win (sooner is better), -10 loss, 0 draw. Cached: there are only a few thousand positions. */
const memo = new Map<string, number>()
function minimax(b: Board, turn: Who, depth: number): number {
  const key = b.map((c) => (c === 'you' ? 'o' : c === 'zad' ? 'x' : '-')).join('') + turn + depth
  const hit = memo.get(key)
  if (hit !== undefined) return hit
  const s = search(b, turn, depth)
  memo.set(key, s)
  return s
}
function search(b: Board, turn: Who, depth: number): number {
  const r = result(b)
  if (r === 'draw') return 0
  if (r) return r.who === 'zad' ? 10 - depth : depth - 10
  let best = turn === 'zad' ? -Infinity : Infinity
  for (const i of freeCells(b)) {
    b[i] = turn
    const s = minimax(b, other(turn), depth + 1)
    b[i] = null
    best = turn === 'zad' ? Math.max(best, s) : Math.min(best, s)
  }
  return best
}

/** All of Zad's best moves (perfect play). */
export function bestCells(b: Board): number[] {
  let best = -Infinity, cells: number[] = []
  for (const i of freeCells(b)) {
    const n = [...b]; n[i] = 'zad'
    const s = minimax(n, 'you', 1)
    if (s > best) { best = s; cells = [i] } else if (s === best) cells.push(i)
  }
  return cells
}

export type ZadWhy = 'win' | 'block' | 'missed-block' | 'fork' | 'center' | 'corner' | 'edge' | 'casual'

/** How careless Zad is, given its lead in the series (its wins minus yours). */
export function zadSkill(lead: number) {
  return {
    missWin: 0.03,
    missBlock: Math.min(0.45, Math.max(0.08, 0.22 + lead * 0.09)),
    casual: Math.min(0.55, Math.max(0.1, 0.3 + lead * 0.08)),
  }
}

const pickOne = (xs: number[], rng: () => number) => xs[Math.floor(rng() * xs.length)]

/** Zad's move and why it chose it (Zad's commentary uses the reason). */
export function zadMove(b: Board, lead: number, rng: () => number = Math.random): { cell: number; why: ZadWhy } {
  const sk = zadSkill(lead)
  const free = freeCells(b)
  const wins = winningCells(b, 'zad')
  if (wins.length && rng() > sk.missWin) return { cell: pickOne(wins, rng), why: 'win' }
  const blocks = winningCells(b, 'you')
  if (blocks.length) {
    if (rng() > sk.missBlock) return { cell: pickOne(blocks, rng), why: 'block' }
    const elsewhere = free.filter((i) => !blocks.includes(i))
    if (elsewhere.length) return { cell: pickOne(elsewhere, rng), why: 'missed-block' }
  }
  if (rng() < sk.casual) return { cell: pickOne(free, rng), why: 'casual' }
  const cell = pickOne(bestCells(b), rng)
  const n = [...b]; n[cell] = 'zad'
  const why: ZadWhy = threats(n, 'zad') >= 2 ? 'fork' : cell === 4 ? 'center' : [0, 2, 6, 8].includes(cell) ? 'corner' : 'edge'
  return { cell, why }
}

export type YourWhy = 'win' | 'block' | 'fork' | 'threat' | 'center' | 'corner' | 'edge'
/** What the visitor's move did (for Zad's reaction). `before` is the board before the move. */
export function describeYourMove(before: Board, cell: number): YourWhy {
  const after = [...before]; after[cell] = 'you'
  const r = result(after)
  if (r && r !== 'draw' && r.who === 'you') return 'win'
  if (winningCells(before, 'zad').includes(cell)) return 'block'
  const t = threats(after, 'you')
  if (t >= 2) return 'fork'
  if (t === 1 && threats(before, 'you') === 0) return 'threat'
  return cell === 4 ? 'center' : [0, 2, 6, 8].includes(cell) ? 'corner' : 'edge'
}
