import { byTime } from './stats'
import { CATEGORIES, type Category, type Entry, type Exercise } from './types'

export function isActive(exercise: Exercise): boolean {
  return exercise.archivedAt == null
}

/** Active exercises of a workout, in the order the user arranged them. */
export function exercisesIn(exercises: readonly Exercise[], category: Category): Exercise[] {
  return exercises
    .filter((e) => e.category === category && isActive(e))
    .sort((a, b) => a.order - b.order)
}

/** Next workout in the rotation, skipping any that currently has no exercises. */
export function nextCategory(current: Category, exercises: readonly Exercise[]): Category {
  const start = CATEGORIES.indexOf(current)
  for (let step = 1; step <= CATEGORIES.length; step++) {
    const candidate = CATEGORIES[(start + step) % CATEGORIES.length]!
    if (exercisesIn(exercises, candidate).length > 0) return candidate
  }
  return CATEGORIES[(start + 1) % CATEGORIES.length]!
}

export type RotationStatus =
  /** Nothing logged yet. */
  | 'fresh'
  /** The last workout is behind us; this one is up. */
  | 'next'
  /** Today's workout has entries and exercises still open. */
  | 'in_progress'
  /** Every exercise of today's workout is logged. */
  | 'complete'

export interface Rotation {
  status: RotationStatus
  /** The workout to open by default. */
  suggested: Category
  /** What comes after `suggested`. */
  upNext: Category
  /** The most recently trained workout, if any. */
  last: { category: Category; date: string } | null
}

/**
 * Works out where the rotation stands from the log itself — there is no "finish workout"
 * button to forget. A workout counts for the day it was logged; the day after, the
 * rotation has moved on.
 */
export function getRotation(
  exercises: readonly Exercise[],
  entries: readonly Entry[],
  today: string,
): Rotation {
  const firstWithExercises =
    CATEGORIES.find((c) => exercisesIn(exercises, c).length > 0) ?? CATEGORIES[0]!

  let latest: Entry | null = null
  for (const entry of entries) {
    if (!latest || byTime(entry, latest) > 0) latest = entry
  }

  if (!latest) {
    return {
      status: 'fresh',
      suggested: firstWithExercises,
      upNext: nextCategory(firstWithExercises, exercises),
      last: null,
    }
  }

  const last = { category: latest.category, date: latest.date }
  const upNext = nextCategory(latest.category, exercises)

  if (latest.date === today) {
    const open = exercisesIn(exercises, latest.category)
    const logged = loggedOn(entries, today)
    const done = open.filter((e) => logged.has(e.id)).length
    const complete = open.length === 0 || done >= open.length
    return {
      status: complete ? 'complete' : 'in_progress',
      suggested: latest.category,
      upNext,
      last,
    }
  }

  return { status: 'next', suggested: upNext, upNext: nextCategory(upNext, exercises), last }
}

/** Entries logged on a given day, keyed by exercise (the latest one wins). */
export function loggedOn(entries: readonly Entry[], day: string): Map<string, Entry> {
  const map = new Map<string, Entry>()
  for (const entry of entries) {
    if (entry.date !== day) continue
    const existing = map.get(entry.exerciseId)
    if (!existing || entry.loggedAt >= existing.loggedAt) map.set(entry.exerciseId, entry)
  }
  return map
}

export interface Session {
  key: string
  date: string
  category: Category
  entries: Entry[]
}

/** History grouped into sessions (one per day and workout), newest first. */
export function groupSessions(entries: readonly Entry[]): Session[] {
  const map = new Map<string, Session>()
  for (const entry of entries) {
    const key = `${entry.date}:${entry.category}`
    const session = map.get(key)
    if (session) session.entries.push(entry)
    else map.set(key, { key, date: entry.date, category: entry.category, entries: [entry] })
  }
  const sessions = [...map.values()]
  for (const s of sessions) s.entries.sort(byTime)
  return sessions.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1
    const la = a.entries[a.entries.length - 1]?.loggedAt ?? 0
    const lb = b.entries[b.entries.length - 1]?.loggedAt ?? 0
    return lb - la
  })
}
