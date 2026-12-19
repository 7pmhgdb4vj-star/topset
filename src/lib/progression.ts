import { formatLoad, formatNumber, formatSet, formatSetShort, round2 } from './format'
import type { Entry, Exercise } from './types'

/**
 * Double progression
 * ---------------------------------------------------------------------------
 * Work inside a rep range at a fixed load. Add reps session by session; once the
 * top of the range is reached with something left in the tank, add one increment
 * and start again from the bottom of the range.
 *
 * Suggestions are only ever suggestions: nothing here changes a recorded value.
 */

export type SuggestionKind =
  /** No history yet. */
  | 'first'
  /** Inside (or below) the range: one more rep at the same load. */
  | 'add_rep'
  /** Top of the range with reps in reserve: one increment heavier. */
  | 'add_weight'
  /** Top of the range but taken to failure: repeat it cleaner before moving up. */
  | 'hold'

export interface Target {
  weight: number
  reps: number
}

export interface Suggestion {
  kind: SuggestionKind
  /** What to aim for next. Null only before the first session. */
  target: Target | null
}

type LastSet = Pick<Entry, 'weight' | 'reps' | 'rir'>
type Plan = Pick<Exercise, 'increment' | 'repMin' | 'repMax' | 'weightMode'>

export function suggest(last: LastSet | null, plan: Plan): Suggestion {
  if (!last) return { kind: 'first', target: null }

  if (last.reps >= plan.repMax) {
    // RIR is optional. Unrecorded counts as "fine"; only an explicit 0 holds you back.
    if (last.rir === 0) {
      return { kind: 'hold', target: { weight: last.weight, reps: last.reps } }
    }
    return {
      kind: 'add_weight',
      target: { weight: round2(last.weight + plan.increment), reps: plan.repMin },
    }
  }

  return { kind: 'add_rep', target: { weight: last.weight, reps: last.reps + 1 } }
}

export interface SuggestionCopy {
  /** Quiet lead-in: "Next target", "Rep target achieved". */
  label: string
  /** The actionable part: "50 kg/side × 9", "Ready for 52.5 kg/side?". */
  value: string
  /** The target on its own, for sentences: "50 kg/side × 9", "52.5 kg/side". */
  plain: string
  /** Compact form for list rows: "50 × 9", "52.5 kg". */
  short: string
  /** One word under the compact form. */
  hint: string
}

export function describeSuggestion(s: Suggestion, plan: Plan): SuggestionCopy {
  const { target } = s
  if (s.kind === 'first' || !target) {
    return {
      label: 'Aim for',
      value: `${plan.repMin}–${plan.repMax} reps, a rep or two in reserve`,
      plain: `${plan.repMin}–${plan.repMax} reps`,
      short: '—',
      hint: 'Baseline',
    }
  }
  if (s.kind === 'add_weight') {
    return {
      label: 'Rep target achieved',
      value: `Ready for ${formatLoad(target.weight, plan.weightMode)}?`,
      plain: formatLoad(target.weight, plan.weightMode),
      short: `${plan.weightMode === 'bodyweight' ? '+' : ''}${formatNumber(target.weight)} kg`,
      hint: 'Step up',
    }
  }
  if (s.kind === 'hold') {
    return {
      label: 'Next target',
      value: `${formatSet(target.weight, target.reps, plan.weightMode)}, one in reserve`,
      plain: `${formatSet(target.weight, target.reps, plan.weightMode)}, one in reserve`,
      short: formatSetShort(target.weight, target.reps, plan.weightMode),
      hint: 'Cleaner',
    }
  }
  return {
    label: 'Next target',
    value: formatSet(target.weight, target.reps, plan.weightMode),
    plain: formatSet(target.weight, target.reps, plan.weightMode),
    short: formatSetShort(target.weight, target.reps, plan.weightMode),
    hint: 'Target',
  }
}
