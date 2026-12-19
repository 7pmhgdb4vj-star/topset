import { isDateKey, toDateKey } from './date'
import { newId } from './id'
import {
  CATEGORIES,
  type Category,
  DEFAULT_SETTINGS,
  type Entry,
  type Exercise,
  LIMITS,
  type Rir,
  type Settings,
  type WeightMode,
} from './types'

export const BACKUP_APP = 'topset'
export const BACKUP_SCHEMA = 1

export interface BackupFile {
  app: typeof BACKUP_APP
  schema: number
  exportedAt: string
  exercises: Exercise[]
  entries: Entry[]
  settings: Settings
}

export interface BackupData {
  exercises: Exercise[]
  entries: Entry[]
  settings: Settings
}

export function buildBackup(data: BackupData, now: Date = new Date()): BackupFile {
  return {
    app: BACKUP_APP,
    schema: BACKUP_SCHEMA,
    exportedAt: now.toISOString(),
    exercises: data.exercises,
    entries: data.entries,
    settings: data.settings,
  }
}

export function backupFileName(now: Date = new Date()): string {
  return `topset-backup-${toDateKey(now)}.json`
}

export type ParseResult =
  | { ok: true; data: BackupData; exportedAt: string | null; skipped: number }
  | { ok: false; error: string }

const WEIGHT_MODES: WeightMode[] = ['per_side', 'total', 'bodyweight']

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}
function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}
function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() !== '' ? v : null
}

function readExercise(raw: unknown, index: number): Exercise | null {
  if (!isObject(raw)) return null
  const name = str(raw.name)
  const category = CATEGORIES.includes(raw.category as Category) ? (raw.category as Category) : null
  if (!name || !category) return null
  const repMin = Math.max(1, Math.round(num(raw.repMin) ?? 8))
  const repMax = Math.max(repMin + 1, Math.round(num(raw.repMax) ?? 12))
  const increment = num(raw.increment)
  return {
    id: str(raw.id) ?? newId(),
    name: name.trim().slice(0, 80),
    category,
    order: num(raw.order) ?? index,
    weightMode: WEIGHT_MODES.includes(raw.weightMode as WeightMode)
      ? (raw.weightMode as WeightMode)
      : 'total',
    increment: increment != null && increment > 0 ? increment : 2.5,
    repMin,
    repMax,
    machine: raw.machine !== false,
    createdAt: num(raw.createdAt) ?? Date.now(),
    archivedAt: num(raw.archivedAt),
  }
}

function readEntry(raw: unknown, exercises: Map<string, Exercise>): Entry | null {
  if (!isObject(raw)) return null
  const exerciseId = str(raw.exerciseId)
  const exercise = exerciseId ? exercises.get(exerciseId) : undefined
  const weight = num(raw.weight)
  const reps = num(raw.reps)
  if (!exercise || weight == null || reps == null || !isDateKey(raw.date)) return null
  if (weight < 0 || weight > LIMITS.weightMax || reps < 1 || reps > LIMITS.repsMax) return null
  const rir = num(raw.rir)
  const sets = num(raw.sets)
  const loggedAt = num(raw.loggedAt)
  return {
    id: str(raw.id) ?? newId(),
    exerciseId: exercise.id,
    category: CATEGORIES.includes(raw.category as Category)
      ? (raw.category as Category)
      : exercise.category,
    date: raw.date,
    loggedAt: loggedAt ?? new Date(`${raw.date}T12:00:00`).getTime(),
    weight,
    reps: Math.round(reps),
    rir: rir != null && [0, 1, 2, 3].includes(rir) ? (rir as Rir) : null,
    sets: sets != null && sets >= 1 ? Math.min(LIMITS.setsMax, Math.round(sets)) : null,
    bodyweight: num(raw.bodyweight),
  }
}

/**
 * Validates a backup before anything touches the database. Unknown or damaged rows are
 * skipped and counted rather than failing the whole import.
 */
export function parseBackup(text: string): ParseResult {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' }
  }
  if (!isObject(json) || json.app !== BACKUP_APP) {
    return { ok: false, error: 'This is not a Topset backup.' }
  }
  if (typeof json.schema === 'number' && json.schema > BACKUP_SCHEMA) {
    return { ok: false, error: 'This backup comes from a newer version of Topset.' }
  }
  if (!Array.isArray(json.exercises) || !Array.isArray(json.entries)) {
    return { ok: false, error: 'The backup is missing its exercises or history.' }
  }

  let skipped = 0
  const exercises: Exercise[] = []
  const byId = new Map<string, Exercise>()
  json.exercises.forEach((raw, i) => {
    const exercise = readExercise(raw, i)
    if (!exercise || byId.has(exercise.id)) {
      skipped++
      return
    }
    exercises.push(exercise)
    byId.set(exercise.id, exercise)
  })

  const entries: Entry[] = []
  const seen = new Set<string>()
  for (const raw of json.entries) {
    const entry = readEntry(raw, byId)
    if (!entry || seen.has(entry.id)) {
      skipped++
      continue
    }
    seen.add(entry.id)
    entries.push(entry)
  }

  const rawSettings = isObject(json.settings) ? json.settings : {}
  const bodyweight = num(rawSettings.bodyweight)
  const settings: Settings = {
    haptics:
      typeof rawSettings.haptics === 'boolean' ? rawSettings.haptics : DEFAULT_SETTINGS.haptics,
    bodyweight: bodyweight != null && bodyweight > 0 ? bodyweight : null,
    lastBackupAt: num(rawSettings.lastBackupAt),
  }

  return {
    ok: true,
    data: { exercises, entries, settings },
    exportedAt: str(json.exportedAt),
    skipped,
  }
}

/**
 * Hands the backup to the user. On phones the share sheet is the reliable way to get a
 * file into Files or iCloud Drive; elsewhere it is a plain download.
 */
export async function saveBackupFile(file: BackupFile): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const name = backupFileName()
  const json = JSON.stringify(file, null, 2)
  const blob = new Blob([json], { type: 'application/json' })

  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
  if (coarse && typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
    const shareFile = new File([blob], name, { type: 'application/json' })
    if (navigator.canShare({ files: [shareFile] })) {
      try {
        await navigator.share({ files: [shareFile], title: 'Topset backup' })
        return 'shared'
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
        // Anything else: fall through to a download.
      }
    }
  }

  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'downloaded'
}
