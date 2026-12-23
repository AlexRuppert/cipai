// Smooths janky lineto polylines in an SVG into fluid cubic Bézier curves.
// Corners (sharp turns, e.g. stroke tips) are detected and preserved.
// Usage: bun scripts/smooth-svg.ts <input.svg> <output.svg> [cornerAngleDeg=50]

import { readFileSync, writeFileSync } from 'node:fs'

const [input, output, angleArg] = process.argv.slice(2)
if (!input || !output) {
  console.error(
    'usage: bun scripts/smooth-svg.ts <input.svg> <output.svg> [cornerAngleDeg=50]',
  )
  process.exit(1)
}
const cornerCos = Math.cos(((angleArg ? Number(angleArg) : 50) * Math.PI) / 180)

interface P {
  x: number
  y: number
}

function tokenize(d: string): string[] {
  return d.match(/[A-Za-z]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []
}

function parseSubpaths(d: string): { pts: P[]; closed: boolean }[] {
  const t = tokenize(d)
  let i = 0
  let x = 0
  let y = 0
  let cmd = ''
  const subs: { pts: P[]; closed: boolean }[] = []
  let cur: P[] = []
  const num = () => parseFloat(t[i++])
  while (i < t.length) {
    if (/[A-Za-z]/.test(t[i])) cmd = t[i++]
    switch (cmd) {
      case 'M': {
        x = num()
        y = num()
        if (cur.length) subs.push({ pts: cur, closed: false })
        cur = [{ x, y }]
        cmd = 'L'
        break
      }
      case 'm': {
        x += num()
        y += num()
        if (cur.length) subs.push({ pts: cur, closed: false })
        cur = [{ x, y }]
        cmd = 'l'
        break
      }
      case 'L': {
        x = num()
        y = num()
        cur.push({ x, y })
        break
      }
      case 'l': {
        x += num()
        y += num()
        cur.push({ x, y })
        break
      }
      case 'H': {
        x = num()
        cur.push({ x, y })
        break
      }
      case 'h': {
        x += num()
        cur.push({ x, y })
        break
      }
      case 'V': {
        y = num()
        cur.push({ x, y })
        break
      }
      case 'v': {
        y += num()
        cur.push({ x, y })
        break
      }
      case 'Z':
      case 'z': {
        subs.push({ pts: cur, closed: true })
        cur = []
        break
      }
      default:
        i++ // skip unsupported token
    }
  }
  if (cur.length) subs.push({ pts: cur, closed: false })
  return subs
}

function dedupe(pts: P[]): P[] {
  const out: P[] = []
  for (const p of pts) {
    const q = out[out.length - 1]
    if (!q || Math.hypot(p.x - q.x, p.y - q.y) > 0.5) out.push(p)
  }
  return out
}

function corners(pts: P[], closed: boolean): boolean[] {
  const n = pts.length
  const isCorner = new Array<boolean>(n).fill(false)
  const at = (k: number) => pts[((k % n) + n) % n]
  const start = closed ? 0 : 1
  const end = closed ? n : n - 1
  for (let k = start; k < end; k++) {
    const a = at(k - 1)
    const b = at(k)
    const c = at(k + 1)
    const ux = b.x - a.x
    const uy = b.y - a.y
    const vx = c.x - b.x
    const vy = c.y - b.y
    const lu = Math.hypot(ux, uy)
    const lv = Math.hypot(vx, vy)
    if (lu === 0 || lv === 0) continue
    if ((ux * vx + uy * vy) / (lu * lv) < cornerCos) isCorner[k] = true
  }
  return isCorner
}

const fmt = (n: number) => String(Math.round(n * 10) / 10)

function smooth(sub: { pts: P[]; closed: boolean }): string {
  let pts = dedupe(sub.pts)
  const closed = sub.closed
  if (closed && pts.length > 1) {
    const f = pts[0]
    const l = pts[pts.length - 1]
    if (Math.hypot(f.x - l.x, f.y - l.y) < 0.5) pts = pts.slice(0, -1)
  }
  const n = pts.length
  if (n === 0) return ''
  if (n < 3) {
    const parts = [`M${fmt(pts[0].x)} ${fmt(pts[0].y)}`]
    for (let k = 1; k < n; k++) parts.push(`L${fmt(pts[k].x)} ${fmt(pts[k].y)}`)
    if (closed) parts.push('Z')
    return parts.join('')
  }
  const isCorner = corners(pts, closed)
  const at = (k: number) => pts[((k % n) + n) % n]
  // Catmull-Rom tangents; zero tangent at corners/endpoints -> crisp tips,
  // and corner-to-corner segments degenerate to straight lines.
  const tangent = (k: number): P => {
    if (isCorner[k] || (!closed && (k === 0 || k === n - 1)))
      return { x: 0, y: 0 }
    const a = at(k - 1)
    const b = at(k + 1)
    return { x: (b.x - a.x) / 2, y: (b.y - a.y) / 2 }
  }
  const segCount = closed ? n : n - 1
  const parts = [`M${fmt(pts[0].x)} ${fmt(pts[0].y)}`]
  for (let k = 0; k < segCount; k++) {
    const p0 = at(k)
    const p1 = at(k + 1)
    const t0 = tangent(k)
    const t1 = tangent(k + 1)
    parts.push(
      `C${fmt(p0.x + t0.x / 3)} ${fmt(p0.y + t0.y / 3)} ${fmt(p1.x - t1.x / 3)} ${fmt(p1.y - t1.y / 3)} ${fmt(p1.x)} ${fmt(p1.y)}`,
    )
  }
  if (closed) parts.push('Z')
  return parts.join('')
}

let svg = readFileSync(input, 'utf8')
svg = svg.replace(
  /\bd="([^"]+)"/g,
  (_m, d: string) => `d="${parseSubpaths(d).map(smooth).join('')}"`,
)
writeFileSync(output, svg)
console.log(`smoothed -> ${output}`)
