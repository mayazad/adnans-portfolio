// Drawing shared by Zad's target practice and Prism Duel, so both use the
// exact same prisms, streaks and targets. Plain canvas, no DOM.

export type Pt = { x: number; y: number }
export type Facets = { w: number; h: number; col: string; dark: string }

/** Zad's four crown shards, in canvas units around Zad's centre. */
export const SHARDS = [
  { x: -34, y: -42, w: 9, h: 22, rot: -0.38, col: '#a855f7', dark: '#312e81' },
  { x: -14, y: -56, w: 8, h: 24, rot: -0.14, col: '#38bdf8', dark: '#312e81' },
  { x: 14, y: -56, w: 8, h: 24, rot: 0.14, col: '#e879f9', dark: '#312e81' },
  { x: 34, y: -42, w: 9, h: 22, rot: 0.38, col: '#818cf8', dark: '#312e81' },
]
/** The visitor's prisms in Prism Duel: the same cut, in gold. */
export const GOLD: Facets = { w: 9, h: 24, col: '#fbbf24', dark: '#92400e' }

/**
 * A faceted prism, tip first along `ang`, spinning on its long axis (`spin`):
 * the two facets trade width and colour as it turns. `k` scales canvas units to px.
 */
export function drawPrism(c: CanvasRenderingContext2D, p: Pt & { ang: number; spin: number; k: number; alpha?: number; glow?: number }, s: Facets) {
  const cs = Math.cos(p.spin), front = cs >= 0
  const wl = s.w * (0.3 + 0.7 * Math.abs(cs)), wr = s.w * (0.3 + 0.7 * Math.abs(Math.sin(p.spin)))
  const top = -s.h * 0.62, bot = s.h * 0.5
  c.save(); c.translate(p.x, p.y); c.rotate(p.ang + Math.PI / 2); c.scale(p.k, p.k); c.globalAlpha = p.alpha ?? 1
  c.shadowColor = s.col; c.shadowBlur = p.glow ?? 6
  c.beginPath(); c.moveTo(0, top); c.lineTo(wl, 0); c.lineTo(0, bot); c.closePath(); c.fillStyle = front ? s.col : s.dark; c.fill()
  c.shadowBlur = 0
  c.beginPath(); c.moveTo(0, top); c.lineTo(0, bot); c.lineTo(-wr, 0); c.closePath(); c.fillStyle = front ? s.dark : s.col; c.fill()
  // Crisp facet edges and a glint near the tip.
  c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 0.9; c.lineJoin = 'round'
  c.beginPath(); c.moveTo(0, top); c.lineTo(wl, 0); c.lineTo(0, bot); c.lineTo(-wr, 0); c.closePath(); c.moveTo(0, top); c.lineTo(0, bot); c.stroke()
  c.fillStyle = 'rgba(255,255,255,.85)'
  c.beginPath(); c.moveTo(0, top + 1.5); c.lineTo(wl * 0.45, top * 0.45); c.lineTo(0, top * 0.35); c.closePath(); c.fill()
  c.restore()
}

/** A thin streak along a prism's recent path, fading towards the tail, with a white core near the head. */
export function drawStreak(c: CanvasRenderingContext2D, hist: Pt[], head: Pt, col: string, k: number, alpha = 1) {
  if (hist.length < 2) return
  const tail = hist[0], grad = c.createLinearGradient(tail.x, tail.y, head.x, head.y)
  grad.addColorStop(0, 'rgba(240,171,252,0)'); grad.addColorStop(0.6, col + '88'); grad.addColorStop(1, col)
  c.save(); c.globalAlpha = alpha; c.lineCap = 'round'; c.lineJoin = 'round'
  c.strokeStyle = grad; c.lineWidth = 4 * k
  c.beginPath(); c.moveTo(tail.x, tail.y); for (const p of hist) c.lineTo(p.x, p.y); c.lineTo(head.x, head.y); c.stroke()
  const mid = Math.floor(hist.length / 2)
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2
  c.beginPath(); c.moveTo(hist[mid].x, hist[mid].y); for (const p of hist.slice(mid)) c.lineTo(p.x, p.y); c.lineTo(head.x, head.y); c.stroke()
  c.restore()
}

/**
 * A prism-ring target centred on the current origin. `squash` below 1 turns
 * it towards the left, like a board standing side-on to the shooters.
 * `rings` are the inner ring edges as fractions of `r` (middle, bullseye).
 */
export function drawTarget(c: CanvasRenderingContext2D, r: number, dark: boolean, now: number, squash = 1, rings: [number, number] = [0.56, 0.22]) {
  const ring = (rr: number) => { c.beginPath(); c.ellipse(0, 0, rr * squash, rr, 0, 0, Math.PI * 2) }
  c.shadowColor = '#c084fc'; c.shadowBlur = 18
  c.fillStyle = dark ? 'rgba(49,46,129,.55)' : 'rgba(237,233,254,.85)'
  ring(r); c.fill()
  c.shadowBlur = 0
  const rim = c.createLinearGradient(-r, -r, r, r)
  rim.addColorStop(0, '#38bdf8'); rim.addColorStop(0.5, '#c084fc'); rim.addColorStop(1, '#f472b6')
  c.strokeStyle = rim; c.lineWidth = 3; ring(r); c.stroke()
  c.strokeStyle = dark ? 'rgba(125,211,252,.9)' : 'rgba(2,132,199,.85)'; c.lineWidth = 2
  ring(r * rings[0]); c.stroke()
  c.fillStyle = '#f472b6'; c.shadowColor = '#f472b6'; c.shadowBlur = 10
  ring(r * rings[1]); c.fill(); c.shadowBlur = 0
  // A small twinkle travelling round the rim.
  const tw = now / 500
  c.save(); c.fillStyle = '#fff'; c.globalAlpha = 0.5 + 0.5 * Math.sin(tw * 3)
  c.beginPath(); c.arc(Math.cos(tw) * r * squash, Math.sin(tw) * r, 1.8, 0, Math.PI * 2); c.fill(); c.restore()
}
