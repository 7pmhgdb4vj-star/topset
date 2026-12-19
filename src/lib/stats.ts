import type { Entry, Exercise } from './types'

/**
 * Epley estimate of a one-rep max. A single is taken at face value.
 * On machines this is a performance index for that machine, not a barbell equivalent —
 * the UI labels it accordingly.
 */
export function epley(load: number, reps: number): number {
  if (load <= 0 || reps <= 0) return 0
  if (reps === 1) return load
  return load * (1 + reps / 30)
}

/**
 * The load the estimate is computed on, in the exercise's own unit.
 * Per-side lifts stay per side; bodyweight lifts add the lifter's bodyweight.
 * Returns null when a bodyweight lift has no bodyweight to work with.
 */
export function loadFor(
  entry: Pick<Entry, 'weight' | 'bodyweight'>,
  exercise: Pick<Exercise, 'weightMode'>,
  bodyweight: number | null,
): number | null {
  if (exercise.weightMode !== 'bodyweight') return entry.weight
  const bw = entry.bodyweight ?? bodyweight
  return bw == null ? null : bw + entry.weight
}

export function estimate(
  entry: Pick<Entry, 'weight' | 'reps' | 'bodyweight'>,
  exercise: Pick<Exercise, 'weightMode'>,
  bodyweight: number | null,
): number | null {
  const load = loadFor(entry, exercise, bodyweight)
  if (load == null || load <= 0) return null
  return epley(load, entry.reps)
}

/** Chronological order: by training day, then by the moment it was logged. */
export function byTime(a: Entry, b: Entry): number {
  return a.date < b.date ? -1 : a.date > b.date ? 1 : a.loggedAt - b.loggedAt
}

export interface RecordFlags {
  /** Heaviest load ever recorded for the exercise. */
  weight: boolean
  /** More reps than ever achieved at this load or anything heavier. */
  reps: boolean
  /** Highest estimated 1RM so far. */
  e1rm: boolean
}

export const NO_RECORD: RecordFlags = { weight: false, reps: false, e1rm: false }

export function isRecord(flags: RecordFlags): boolean {
  return flags.weight || flags.reps || flags.e1rm
}

const EPSILON = 0.005

interface PriorSet {
  weight: number
  reps: number
  e1rm: number | null
}

/**
 * Decides whether a set is a genuine personal record against everything before it.
 * The first set of an exercise is a baseline, never a record — there is nothing to beat yet.
 * A rep record must beat every earlier set at the same load *or heavier*, so dropping to a
 * weight you have simply never used does not count.
 */
export function judge(
  prior: readonly PriorSet[],
  set: { weight: number; reps: number; e1rm: number | null },
): RecordFlags {
  if (prior.length === 0) return NO_RECORD

  let maxWeight = -Infinity
  let maxRepsAtOrAbove = 0
  let bestE1rm: number | null = null
  for (const p of prior) {
    if (p.weight > maxWeight) maxWeight = p.weight
    if (p.weight >= set.weight - EPSILON && p.reps > maxRepsAtOrAbove) maxRepsAtOrAbove = p.reps
    if (p.e1rm != null && (bestE1rm == null || p.e1rm > bestE1rm)) bestE1rm = p.e1rm
  }

  const weight = set.weight > maxWeight + EPSILON
  const reps = !weight && set.reps > maxRepsAtOrAbove
  const e1rm = set.e1rm != null && bestE1rm != null && set.e1rm > bestE1rm + EPSILON
  return { weight, reps, e1rm }
}

export interface Annotated {
  entry: Entry
  e1rm: number | null
  flags: RecordFlags
  isRecord: boolean
}

/** Walks an exercise's history in order and marks the records as they happened. */
export function annotate(
  entries: readonly Entry[],
  exercise: Pick<Exercise, 'weightMode'>,
  bodyweight: number | null,
): Annotated[] {
  const sorted = [...entries].sort(byTime)
  const prior: PriorSet[] = []
  return sorted.map((entry) => {
    const e1rm = estimate(entry, exercise, bodyweight)
    const set = { weight: entry.weight, reps: entry.reps, e1rm }
    const flags = judge(prior, set)
    prior.push(set)
    return { entry, e1rm, flags, isRecord: isRecord(flags) }
  })
}

export interface RepRecord {
  weight: number
  reps: number
  date: string
  entryId: string
}

export interface ExerciseStats {
  /** Chronological, oldest first. */
  series: Annotated[]
  count: number
  first: Annotated | null
  latest: Annotated | null
  previous: Annotated | null
  heaviest: Annotated | null
  bestE1rm: Annotated | null
  /** Best reps at each individual load, heaviest first. */
  repRecords: RepRecord[]
  /** Percent change in estimated 1RM, latest session against the very first. */
  improvement: number | null
  recordCount: number
}

export const EMPTY_STATS: ExerciseStats = {
  series: [],
  count: 0,
  first: null,
  latest: null,
  previous: null,
  heaviest: null,
  bestE1rm: null,
  repRecords: [],
  improvement: null,
  recordCount: 0,
}

export function computeStats(
  entries: readonly Entry[],
  exercise: Pick<Exercise, 'weightMode'>,
  bodyweight: number | null,
): ExerciseStats {
  if (entries.length === 0) return EMPTY_STATS
  const series = annotate(entries, exercise, bodyweight)

  let heaviest: Annotated | null = null
  let bestE1rm: Annotated | null = null
  let recordCount = 0
  const byWeight = new Map<number, RepRecord>()

  for (const a of series) {
    const { entry } = a
    if (a.isRecord) recordCount++
    if (
      !heaviest ||
      entry.weight > heaviest.entry.weight + EPSILON ||
      (Math.abs(entry.weight - heaviest.entry.weight) <= EPSILON && entry.reps > heaviest.entry.reps)
    ) {
      heaviest = a
    }
    if (a.e1rm != null && (!bestE1rm || a.e1rm > (bestE1rm.e1rm ?? 0) + EPSILON)) bestE1rm = a
    const current = byWeight.get(entry.weight)
    if (!current || entry.reps > current.reps) {
      byWeight.set(entry.weight, {
        weight: entry.weight,
        reps: entry.reps,
        date: entry.date,
        entryId: entry.id,
      })
    }
  }

  const first = series[0] ?? null
  const latest = series[series.length - 1] ?? null
  const previous = series.length > 1 ? (series[series.length - 2] ?? null) : null

  let improvement: number | null = null
  if (series.length > 1 && first?.e1rm && latest?.e1rm) {
    improvement = ((latest.e1rm - first.e1rm) / first.e1rm) * 100
  }

  return {
    series,
    count: series.length,
    first,
    latest,
    previous,
    heaviest,
    bestE1rm,
    repRecords: [...byWeight.values()].sort((a, b) => b.weight - a.weight),
    improvement,
    recordCount,
  }
}

export type StatsIndex = Map<string, ExerciseStats>

/** Stats for every exercise in one pass over the log. */
export function buildStatsIndex(
  exercises: readonly Exercise[],
  entries: readonly Entry[],
  bodyweight: number | null,
): StatsIndex {
  const grouped = new Map<string, Entry[]>()
  for (const entry of entries) {
    const list = grouped.get(entry.exerciseId)
    if (list) list.push(entry)
    else grouped.set(entry.exerciseId, [entry])
  }
  const index: StatsIndex = new Map()
  for (const exercise of exercises) {
    index.set(exercise.id, computeStats(grouped.get(exercise.id) ?? [], exercise, bodyweight))
  }
  return index
}

/** How a set compares with the session before it — framed as information, not as a verdict. */
export type Comparison =
  | { kind: 'baseline' }
  | { kind: 'more_weight'; delta: number }
  | { kind: 'less_weight'; delta: number }
  | { kind: 'more_reps'; delta: number }
  | { kind: 'fewer_reps'; delta: number }
  | { kind: 'matched' }

export function compare(
  previous: Pick<Entry, 'weight' | 'reps'> | null,
  set: { weight: number; reps: number },
): Comparison {
  if (!previous) return { kind: 'baseline' }
  const dw = set.weight - previous.weight
  if (dw > EPSILON) return { kind: 'more_weight', delta: dw }
  if (dw < -EPSILON) return { kind: 'less_weight', delta: dw }
  const dr = set.reps - previous.reps
  if (dr > 0) return { kind: 'more_reps', delta: dr }
  if (dr < 0) return { kind: 'fewer_reps', delta: dr }
  return { kind: 'matched' }
}
