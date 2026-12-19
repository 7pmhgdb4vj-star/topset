import { formatLoad, formatNumber, formatSigned, strengthUnit } from './format'
import type { Comparison, RecordFlags } from './stats'
import type { WeightMode } from './types'

/**
 * The app's voice in one place: plain, specific, never scolding.
 * A session without a record is information, not a failure.
 */

/** One short tag for a record, most significant first. */
export function recordLabel(flags: RecordFlags): string | null {
  if (flags.weight) return 'Heaviest weight'
  if (flags.reps) return 'Rep record'
  if (flags.e1rm) return 'Best est. 1RM'
  return null
}

/** Every record a set earned, written out for the celebration. */
export function recordLines(
  flags: RecordFlags,
  set: { weight: number; e1rm: number | null },
  mode: WeightMode,
): string[] {
  const lines: string[] = []
  if (flags.weight) lines.push('Heaviest weight you have logged')
  if (flags.reps) lines.push(`Most reps at ${formatLoad(set.weight, mode)}`)
  if (flags.e1rm && set.e1rm != null) {
    lines.push(`Best estimated 1RM · ${formatNumber(set.e1rm, 1)} ${strengthUnit(mode)}`)
  }
  return lines
}

function reps(n: number): string {
  return `${n} ${Math.abs(n) === 1 ? 'rep' : 'reps'}`
}

/** Compact comparison for rows and the live line: "+1 rep vs last". */
export function comparisonShort(c: Comparison): string {
  switch (c.kind) {
    case 'baseline':
      return 'First entry'
    case 'more_weight':
    case 'less_weight':
      return `${formatSigned(c.delta, 2)} kg vs last`
    case 'more_reps':
      return `+${reps(c.delta)} vs last`
    case 'fewer_reps':
      return `−${reps(Math.abs(c.delta))} vs last`
    case 'matched':
      return 'Same as last'
  }
}

/** Full-sentence comparison for the confirmation after logging. */
export function comparisonLong(c: Comparison): string {
  switch (c.kind) {
    case 'baseline':
      return 'Baseline set. Now there is a number to beat.'
    case 'more_weight':
      return `${formatNumber(c.delta)} kg more than last session.`
    case 'less_weight':
      return `${formatNumber(Math.abs(c.delta))} kg lighter than last session.`
    case 'more_reps':
      return `${reps(c.delta)} more than last session.`
    case 'fewer_reps':
      return `${reps(Math.abs(c.delta))} under last session. Same target next time.`
    case 'matched':
      return 'Matched last session.'
  }
}
