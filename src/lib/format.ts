import type { WeightMode } from './types'

/** Rounds away binary noise (52.5 + 2.5 must be 55, not 55.00000001). */
export function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

/** "50", "52.5", "51.25" — never trailing zeros. */
export function formatNumber(n: number, maxDecimals = 2): string {
  const factor = 10 ** maxDecimals
  return String(Math.round(n * factor) / factor)
}

/** Parses what a person types: accepts both "52.5" and "52,5". */
export function parseNumber(text: string): number | null {
  const cleaned = text.trim().replace(',', '.')
  if (cleaned === '') return null
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : null
}

export const WEIGHT_MODE_LABEL: Record<WeightMode, string> = {
  per_side: 'Per side',
  total: 'Total',
  bodyweight: 'Bodyweight +',
}

/** Caption that sits under the big number in the tracker. */
export function unitCaption(mode: WeightMode): string {
  if (mode === 'per_side') return 'kg per side'
  if (mode === 'bodyweight') return 'kg added to bodyweight'
  return 'kg'
}

/** A load, written out: "50 kg/side", "50 kg", "BW + 10 kg", "Bodyweight". */
export function formatLoad(weight: number, mode: WeightMode): string {
  const n = formatNumber(weight)
  if (mode === 'per_side') return `${n} kg/side`
  if (mode === 'bodyweight') return weight === 0 ? 'Bodyweight' : `BW + ${n} kg`
  return `${n} kg`
}

/** A set, written out: "50 kg/side × 8". */
export function formatSet(weight: number, reps: number, mode: WeightMode): string {
  return `${formatLoad(weight, mode)} × ${reps}`
}

/** A set, compact, for the right-hand column of lists: "50 × 8", "BW × 12", "+10 × 8". */
export function formatSetShort(weight: number, reps: number, mode: WeightMode): string {
  const n = formatNumber(weight)
  if (mode === 'bodyweight') return `${weight === 0 ? 'BW' : `+${n}`} × ${reps}`
  return `${n} × ${reps}`
}

/** Unit suffix for a strength estimate. Per-side lifts stay per side, everywhere. */
export function strengthUnit(mode: WeightMode): string {
  return mode === 'per_side' ? 'kg/side' : 'kg'
}

/** "+2.5", "−1", "0" — with a real minus sign. */
export function formatSigned(n: number, maxDecimals = 1): string {
  const rounded = Number(formatNumber(Math.abs(n), maxDecimals))
  if (rounded === 0) return '0'
  return `${n > 0 ? '+' : '−'}${rounded}`
}

export function formatPercent(n: number): string {
  const abs = Math.abs(n)
  const digits = abs >= 10 ? 0 : 1
  const rounded = Number(abs.toFixed(digits))
  if (rounded === 0) return '0%'
  return `${n > 0 ? '+' : '−'}${rounded}%`
}

export function plural(n: number, one: string, many: string = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`
}
