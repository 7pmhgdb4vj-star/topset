import { describe, expect, it } from 'vitest'
import { buildBackup, parseBackup } from '../backup'
import { DEFAULT_SETTINGS } from '../types'
import { entry, exercise } from './helpers'

describe('backup', () => {
  const ex = exercise({ name: 'Leg Press', category: 'legs' })
  const data = {
    exercises: [ex],
    entries: [entry(ex, '2026-12-01', 180, 10, { rir: 1, sets: 3 })],
    settings: { ...DEFAULT_SETTINGS, bodyweight: 82 },
  }

  it('round-trips through JSON without loss', () => {
    const result = parseBackup(JSON.stringify(buildBackup(data)))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data).toEqual(data)
    expect(result.skipped).toBe(0)
  })

  it('rejects files that are not Topset backups', () => {
    expect(parseBackup('not json')).toMatchObject({ ok: false })
    expect(parseBackup(JSON.stringify({ app: 'other' }))).toMatchObject({ ok: false })
    expect(parseBackup(JSON.stringify({ app: 'topset', schema: 99, exercises: [], entries: [] }))).toMatchObject({ ok: false })
  })

  it('skips damaged rows instead of failing the import', () => {
    const file = buildBackup(data)
    const damaged = {
      ...file,
      entries: [
        ...file.entries,
        { ...file.entries[0], id: 'orphan', exerciseId: 'missing' },
        { ...file.entries[0], id: 'bad-date', date: '2026-13-40' },
        { ...file.entries[0], id: 'bad-reps', reps: 0 },
      ],
    }
    const result = parseBackup(JSON.stringify(damaged))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.entries).toHaveLength(1)
    expect(result.skipped).toBe(3)
  })
})
