import { type DBSchema, type IDBPDatabase, openDB } from 'idb'
import { DEFAULT_SETTINGS, type Entry, type Exercise, type Settings } from './types'

/**
 * Persistence. Everything lives in IndexedDB on the device — no account, no server.
 * The store keeps an in-memory copy for instant reads and writes through to here.
 */

interface TopsetDB extends DBSchema {
  exercises: { key: string; value: Exercise }
  entries: { key: string; value: Entry; indexes: { 'by-exercise': string } }
  meta: { key: string; value: unknown }
}

const DB_NAME = 'topset'
const DB_VERSION = 1

let dbPromise: Promise<IDBPDatabase<TopsetDB>> | null = null

function db(): Promise<IDBPDatabase<TopsetDB>> {
  dbPromise ??= openDB<TopsetDB>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      database.createObjectStore('exercises', { keyPath: 'id' })
      const entries = database.createObjectStore('entries', { keyPath: 'id' })
      entries.createIndex('by-exercise', 'exerciseId')
      database.createObjectStore('meta')
    },
  })
  return dbPromise
}

export interface Snapshot {
  exercises: Exercise[]
  entries: Entry[]
  settings: Settings
  seeded: boolean
}

export async function loadSnapshot(): Promise<Snapshot> {
  const database = await db()
  const tx = database.transaction(['exercises', 'entries', 'meta'], 'readonly')
  const [exercises, entries, settings, seeded] = await Promise.all([
    tx.objectStore('exercises').getAll(),
    tx.objectStore('entries').getAll(),
    tx.objectStore('meta').get('settings'),
    tx.objectStore('meta').get('seeded'),
  ])
  await tx.done
  return {
    exercises,
    entries,
    settings: { ...DEFAULT_SETTINGS, ...(settings as Partial<Settings> | undefined) },
    seeded: seeded === true,
  }
}

export async function putExercises(list: Exercise[]): Promise<void> {
  if (list.length === 0) return
  const tx = (await db()).transaction('exercises', 'readwrite')
  await Promise.all([...list.map((e) => tx.store.put(e)), tx.done])
}

export async function putEntry(entry: Entry): Promise<void> {
  await (await db()).put('entries', entry)
}

export async function deleteEntry(id: string): Promise<void> {
  await (await db()).delete('entries', id)
}

/** Removes an exercise together with its whole history, atomically. */
export async function deleteExerciseCascade(id: string): Promise<void> {
  const tx = (await db()).transaction(['exercises', 'entries'], 'readwrite')
  const keys = await tx.objectStore('entries').index('by-exercise').getAllKeys(id)
  await Promise.all([
    tx.objectStore('exercises').delete(id),
    ...keys.map((key) => tx.objectStore('entries').delete(key)),
    tx.done,
  ])
}

export async function putSettings(settings: Settings): Promise<void> {
  await (await db()).put('meta', settings, 'settings')
}

export async function markSeeded(): Promise<void> {
  await (await db()).put('meta', true, 'seeded')
}

/** Replaces the entire database in a single transaction (used by backup import). */
export async function replaceAll(data: {
  exercises: Exercise[]
  entries: Entry[]
  settings: Settings
}): Promise<void> {
  const tx = (await db()).transaction(['exercises', 'entries', 'meta'], 'readwrite')
  const exercises = tx.objectStore('exercises')
  const entries = tx.objectStore('entries')
  const meta = tx.objectStore('meta')
  await Promise.all([exercises.clear(), entries.clear()])
  await Promise.all([
    ...data.exercises.map((e) => exercises.put(e)),
    ...data.entries.map((e) => entries.put(e)),
    meta.put(data.settings, 'settings'),
    meta.put(true, 'seeded'),
    tx.done,
  ])
}

/**
 * Asks the browser to keep this data even under storage pressure.
 * Installed PWAs on iOS are already exempt from Safari's 7-day eviction.
 */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}
