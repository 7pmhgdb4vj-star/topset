import { create } from 'zustand'
import type { BackupData } from '@/lib/backup'
import * as db from '@/lib/db'
import { toDateKey } from '@/lib/date'
import { round2 } from '@/lib/format'
import { setHapticsEnabled } from '@/lib/haptics'
import { newId } from '@/lib/id'
import { DEFAULT_INCREMENT, starterExercises } from '@/lib/seed'
import { buildStatsIndex, type StatsIndex } from '@/lib/stats'
import {
  type Category,
  DEFAULT_SETTINGS,
  type Entry,
  type Exercise,
  type Rir,
  type Settings,
  type WeightMode,
} from '@/lib/types'

export interface ExerciseInput {
  name: string
  category: Category
  weightMode: WeightMode
  increment: number
  repMin: number
  repMax: number
  machine: boolean
}

export interface SetInput {
  weight: number
  reps: number
  rir: Rir | null
  sets: number | null
}

interface State {
  status: 'loading' | 'ready' | 'error'
  /** Set when a write could not be saved; surfaced once so data loss is never silent. */
  saveError: boolean
  exercises: Exercise[]
  entries: Entry[]
  settings: Settings

  init: () => Promise<void>

  addExercise: (input: ExerciseInput) => Exercise
  updateExercise: (id: string, patch: Partial<ExerciseInput>) => void
  reorderExercises: (category: Category, orderedIds: string[]) => void
  archiveExercise: (id: string) => void
  restoreExercise: (id: string) => void
  deleteExercise: (id: string) => void

  logSet: (exerciseId: string, input: SetInput, date?: string) => Entry | null
  updateEntry: (id: string, patch: Partial<SetInput> & { date?: string }) => void
  deleteEntry: (id: string) => Entry | null
  restoreEntry: (entry: Entry) => void

  updateSettings: (patch: Partial<Settings>) => void
  replaceAll: (data: BackupData) => Promise<void>
}

/**
 * The single store. Reads are synchronous (the whole log is tiny and lives in memory);
 * every mutation updates memory first, then writes through to IndexedDB.
 */
let initializing: Promise<void> | null = null

export const useStore = create<State>()((set, get) => {
  /** Fire-and-forget persistence that never fails silently. */
  const persist = (write: Promise<unknown>) => {
    write.catch((error: unknown) => {
      console.error('[topset] could not save', error)
      set({ saveError: true })
    })
  }

  const nextOrder = (category: Category, exercises: Exercise[]) =>
    exercises
      .filter((e) => e.category === category && e.archivedAt == null)
      .reduce((max, e) => Math.max(max, e.order), -1) + 1

  const patchExercise = (id: string, change: (e: Exercise) => Exercise) => {
    let updated: Exercise | undefined
    const exercises = get().exercises.map((e) => {
      if (e.id !== id) return e
      updated = change(e)
      return updated
    })
    if (!updated) return
    set({ exercises })
    persist(db.putExercises([updated]))
  }

  return {
    status: 'loading',
    saveError: false,
    exercises: [],
    entries: [],
    settings: DEFAULT_SETTINGS,

    init: () => {
      // One load, however many times it is asked for (React StrictMode mounts twice in
      // development; a second concurrent load would seed the starter library twice).
      initializing ??= (async () => {
        try {
          const snapshot = await db.loadSnapshot()
          let { exercises } = snapshot
          if (!snapshot.seeded) {
            // First launch: an editable starter library, and no invented history.
            if (exercises.length === 0) {
              exercises = starterExercises()
              await db.putExercises(exercises)
            }
            await db.markSeeded()
          }
          setHapticsEnabled(snapshot.settings.haptics)
          set({
            status: 'ready',
            exercises,
            entries: snapshot.entries,
            settings: snapshot.settings,
          })
        } catch (error) {
          console.error('[topset] could not open storage', error)
          set({ status: 'error' })
        }
      })()
      return initializing
    },

    addExercise: (input) => {
      const exercise: Exercise = {
        id: newId(),
        ...sanitizeExercise(input),
        order: nextOrder(input.category, get().exercises),
        createdAt: Date.now(),
        archivedAt: null,
      }
      set({ exercises: [...get().exercises, exercise] })
      persist(db.putExercises([exercise]))
      return exercise
    },

    updateExercise: (id, patch) => {
      patchExercise(id, (e) => {
        const next = { ...e, ...sanitizeExercise({ ...e, ...patch }) }
        // Moving to another workout appends it to the end of that list.
        if (patch.category && patch.category !== e.category) {
          next.order = nextOrder(patch.category, get().exercises)
        }
        return next
      })
    },

    reorderExercises: (category, orderedIds) => {
      const position = new Map(orderedIds.map((id, index) => [id, index]))
      const changed: Exercise[] = []
      const exercises = get().exercises.map((e) => {
        const order = position.get(e.id)
        if (e.category !== category || order === undefined || order === e.order) return e
        const next = { ...e, order }
        changed.push(next)
        return next
      })
      if (changed.length === 0) return
      set({ exercises })
      persist(db.putExercises(changed))
    },

    archiveExercise: (id) => patchExercise(id, (e) => ({ ...e, archivedAt: Date.now() })),

    restoreExercise: (id) =>
      patchExercise(id, (e) => ({
        ...e,
        archivedAt: null,
        order: nextOrder(e.category, get().exercises),
      })),

    deleteExercise: (id) => {
      set({
        exercises: get().exercises.filter((e) => e.id !== id),
        entries: get().entries.filter((e) => e.exerciseId !== id),
      })
      persist(db.deleteExerciseCascade(id))
    },

    logSet: (exerciseId, input, date = toDateKey()) => {
      const { exercises, entries, settings } = get()
      const exercise = exercises.find((e) => e.id === exerciseId)
      if (!exercise) return null
      const entry: Entry = {
        id: newId(),
        exerciseId,
        category: exercise.category,
        date,
        loggedAt: Date.now(),
        weight: round2(input.weight),
        reps: input.reps,
        rir: input.rir,
        sets: input.sets,
        bodyweight: exercise.weightMode === 'bodyweight' ? settings.bodyweight : null,
      }
      set({ entries: [...entries, entry] })
      persist(db.putEntry(entry))
      // The first real entry is the moment the data becomes worth protecting.
      if (entries.length === 0) void db.requestPersistence()
      return entry
    },

    updateEntry: (id, patch) => {
      let updated: Entry | undefined
      const entries = get().entries.map((e) => {
        if (e.id !== id) return e
        updated = {
          ...e,
          ...patch,
          weight: patch.weight !== undefined ? round2(patch.weight) : e.weight,
        }
        return updated
      })
      if (!updated) return
      set({ entries })
      persist(db.putEntry(updated))
    },

    deleteEntry: (id) => {
      const entry = get().entries.find((e) => e.id === id) ?? null
      if (!entry) return null
      set({ entries: get().entries.filter((e) => e.id !== id) })
      persist(db.deleteEntry(id))
      return entry
    },

    restoreEntry: (entry) => {
      if (get().entries.some((e) => e.id === entry.id)) return
      set({ entries: [...get().entries, entry] })
      persist(db.putEntry(entry))
    },

    updateSettings: (patch) => {
      const settings = { ...get().settings, ...patch }
      setHapticsEnabled(settings.haptics)
      set({ settings })
      persist(db.putSettings(settings))
    },

    replaceAll: async (data) => {
      await db.replaceAll(data)
      setHapticsEnabled(data.settings.haptics)
      set({ exercises: data.exercises, entries: data.entries, settings: data.settings })
    },
  }
})

function sanitizeExercise(input: ExerciseInput): ExerciseInput {
  const repMin = Math.max(1, Math.round(input.repMin))
  return {
    name: input.name.trim().replace(/\s+/g, ' ').slice(0, 80),
    category: input.category,
    weightMode: input.weightMode,
    increment: input.increment > 0 ? round2(input.increment) : DEFAULT_INCREMENT,
    repMin,
    repMax: Math.max(repMin + 1, Math.round(input.repMax)),
    machine: input.machine,
  }
}

/* -------------------------------------------------------------------------- */
/* Derived data                                                               */
/* -------------------------------------------------------------------------- */

type StatsCache = {
  exercises: Exercise[]
  entries: Entry[]
  bodyweight: number | null
  index: StatsIndex
}

/** One shared, memoised index: every screen reads the same stats without recomputing them. */
const statsIndexFor = (() => {
  let cache: StatsCache | null = null
  return (exercises: Exercise[], entries: Entry[], bodyweight: number | null): StatsIndex => {
    if (
      !cache ||
      cache.exercises !== exercises ||
      cache.entries !== entries ||
      cache.bodyweight !== bodyweight
    ) {
      cache = { exercises, entries, bodyweight, index: buildStatsIndex(exercises, entries, bodyweight) }
    }
    return cache.index
  }
})()

/** Stats for every exercise, recomputed only when the log or the exercises change. */
export function useStatsIndex(): StatsIndex {
  const exercises = useStore((s) => s.exercises)
  const entries = useStore((s) => s.entries)
  const bodyweight = useStore((s) => s.settings.bodyweight)
  return statsIndexFor(exercises, entries, bodyweight)
}

const useClock = create<{ today: string }>()(() => ({ today: toDateKey() }))

if (typeof window !== 'undefined') {
  const refresh = () => {
    const today = toDateKey()
    if (useClock.getState().today !== today) useClock.setState({ today })
  }
  document.addEventListener('visibilitychange', refresh)
  window.addEventListener('focus', refresh)
  setInterval(refresh, 60_000)
}

/** The current local day, kept fresh if the app stays open past midnight or returns from the background. */
export function useToday(): string {
  return useClock((s) => s.today)
}
