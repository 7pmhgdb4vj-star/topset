export type Category = 'push' | 'pull' | 'legs'

/** The rotation order. Workouts cycle through this list; they are not tied to weekdays. */
export const CATEGORIES: readonly Category[] = ['push', 'pull', 'legs']

export const CATEGORY_LABEL: Record<Category, string> = {
  push: 'Push',
  pull: 'Pull',
  legs: 'Legs',
}

/**
 * How the recorded number relates to the load actually moved.
 * - per_side:   the number is what is loaded on each side (iso-lateral machines, dumbbells)
 * - total:      the number is the whole load (weight stacks, a loaded bar)
 * - bodyweight: the number is weight added on top of bodyweight (dips, pull-ups); 0 is valid
 */
export type WeightMode = 'per_side' | 'total' | 'bodyweight'

export interface Exercise {
  id: string
  name: string
  category: Category
  /** Position within its category. */
  order: number
  weightMode: WeightMode
  /** Smallest step the equipment allows, in kg. */
  increment: number
  repMin: number
  repMax: number
  /** Machines and cables: the estimated 1RM only means something on this machine. */
  machine: boolean
  createdAt: number
  /** Archived exercises leave the rotation but keep their history. */
  archivedAt: number | null
}

/** Reps in reserve. 3 stands for "3 or more". */
export type Rir = 0 | 1 | 2 | 3

/** One logged top set — the single unit of history in the app. */
export interface Entry {
  id: string
  exerciseId: string
  /** The workout it was logged under. Kept on the entry so moving an exercise never rewrites history. */
  category: Category
  /** Local calendar day, YYYY-MM-DD. */
  date: string
  loggedAt: number
  /** In the exercise's weight mode (per side, total, or added to bodyweight). */
  weight: number
  reps: number
  rir: Rir | null
  /** Optional number of working sets performed. Never required. */
  sets: number | null
  /** Bodyweight at the time, captured for bodyweight exercises so estimates stay stable. */
  bodyweight: number | null
}

export interface Settings {
  haptics: boolean
  /** Used only to estimate strength on bodyweight exercises. */
  bodyweight: number | null
  lastBackupAt: number | null
}

export const DEFAULT_SETTINGS: Settings = {
  haptics: true,
  bodyweight: null,
  lastBackupAt: null,
}

export const LIMITS = {
  weightMax: 999,
  repsMax: 100,
  setsMax: 12,
} as const
