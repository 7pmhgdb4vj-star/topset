/** Geometry helpers for the hand-rolled SVG charts. */

export interface Point {
  x: number
  y: number
}

function niceStep(rough: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const normalized = rough / magnitude
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10
  return step * magnitude
}

/** A y-axis that starts and ends on round numbers, with a handful of clean ticks. */
export function niceScale(
  min: number,
  max: number,
  targetTicks = 3,
): { min: number; max: number; ticks: number[] } {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1, ticks: [0, 1] }
  if (min === max) {
    const pad = Math.max(1, Math.abs(min) * 0.05)
    min -= pad
    max += pad
  }
  const step = niceStep((max - min) / targetTicks)
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + step / 1000; v += step) ticks.push(Math.round(v * 1000) / 1000)
  return { min: lo, max: hi, ticks }
}

/**
 * A smooth path through the points that never overshoots them (monotone cubic,
 * Fritsch–Carlson). A plateau stays flat; a record stays the highest point.
 */
export function monotonePath(points: readonly Point[]): string {
  const n = points.length
  if (n === 0) return ''
  const first = points[0]!
  if (n === 1) return `M${first.x},${first.y}`
  if (n === 2) return `M${first.x},${first.y}L${points[1]!.x},${points[1]!.y}`

  const secants: number[] = []
  const widths: number[] = []
  for (let i = 0; i < n - 1; i++) {
    const dx = Math.max(points[i + 1]!.x - points[i]!.x, 1e-6)
    widths.push(dx)
    secants.push((points[i + 1]!.y - points[i]!.y) / dx)
  }

  const tangents: number[] = [secants[0]!]
  for (let i = 1; i < n - 1; i++) {
    const a = secants[i - 1]!
    const b = secants[i]!
    tangents.push(a * b <= 0 ? 0 : (a + b) / 2)
  }
  tangents.push(secants[n - 2]!)

  for (let i = 0; i < n - 1; i++) {
    const s = secants[i]!
    if (s === 0) {
      tangents[i] = 0
      tangents[i + 1] = 0
      continue
    }
    const a = tangents[i]! / s
    const b = tangents[i + 1]! / s
    const h = a * a + b * b
    if (h > 9) {
      const t = 3 / Math.sqrt(h)
      tangents[i] = t * a * s
      tangents[i + 1] = t * b * s
    }
  }

  let d = `M${first.x},${first.y}`
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[i]!
    const p1 = points[i + 1]!
    const third = widths[i]! / 3
    d += `C${p0.x + third},${p0.y + tangents[i]! * third},${p1.x - third},${p1.y - tangents[i + 1]! * third},${p1.x},${p1.y}`
  }
  return d
}
