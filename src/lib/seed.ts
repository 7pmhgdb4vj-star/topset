import { newId } from './id'
import type { Category, Exercise, WeightMode } from './types'

interface Starter {
  name: string
  weightMode?: WeightMode
  range: [number, number]
  machine?: boolean
}

/**
 * The starter library. Everything here is a default and fully editable:
 * names, order, rep ranges, increments and how the weight is counted.
 * No history is ever generated — the log starts empty.
 */
const STARTER: Record<Category, Starter[]> = {
  push: [
    { name: 'Iso-Lateral Horizontal Bench Press', weightMode: 'per_side', range: [6, 10] },
    { name: 'Incline Chest Press', range: [6, 10] },
    { name: 'Chest Fly', range: [8, 12] },
    { name: 'Shoulder Press', range: [6, 10] },
    { name: 'Lateral Raise', weightMode: 'per_side', range: [10, 15], machine: false },
    { name: 'Triceps Pushdown', range: [8, 12] },
  ],
  pull: [
    { name: 'Lat Pulldown', range: [6, 10] },
    { name: 'Seated Row', range: [6, 10] },
    { name: 'Rear Delt Fly', range: [10, 15] },
    { name: 'Preacher Curl', range: [8, 12] },
    { name: 'Hammer Curl', weightMode: 'per_side', range: [8, 12], machine: false },
  ],
  legs: [
    { name: 'V-Squat', range: [6, 10] },
    { name: 'Leg Press', range: [8, 12] },
    { name: 'Leg Curl', range: [8, 12] },
    { name: 'Leg Extension', range: [8, 12] },
    { name: 'Calf Raise', range: [10, 15] },
  ],
}

export const DEFAULT_INCREMENT = 2.5

export function starterExercises(now: number = Date.now()): Exercise[] {
  const list: Exercise[] = []
  for (const category of Object.keys(STARTER) as Category[]) {
    STARTER[category].forEach((s, order) => {
      list.push({
        id: newId(),
        name: s.name,
        category,
        order,
        weightMode: s.weightMode ?? 'total',
        increment: DEFAULT_INCREMENT,
        repMin: s.range[0],
        repMax: s.range[1],
        machine: s.machine ?? true,
        createdAt: now,
        archivedAt: null,
      })
    })
  }
  return list
}
