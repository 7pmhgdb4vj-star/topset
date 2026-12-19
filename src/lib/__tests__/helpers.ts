import type { Entry, Exercise } from '../types'

let counter = 0

export function exercise(patch: Partial<Exercise> = {}): Exercise {
  counter++
  return {
    id: `ex-${counter}`,
    name: `Exercise ${counter}`,
    category: 'push',
    order: counter,
    weightMode: 'total',
    increment: 2.5,
    repMin: 6,
    repMax: 10,
    machine: true,
    createdAt: 0,
    archivedAt: null,
    ...patch,
  }
}

export function entry(
  ex: Pick<Exercise, 'id' | 'category'>,
  date: string,
  weight: number,
  reps: number,
  patch: Partial<Entry> = {},
): Entry {
  counter++
  return {
    id: `en-${counter}`,
    exerciseId: ex.id,
    category: ex.category,
    date,
    loggedAt: counter,
    weight,
    reps,
    rir: null,
    sets: null,
    bodyweight: null,
    ...patch,
  }
}
