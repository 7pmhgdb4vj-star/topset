import { describe, expect, it } from 'vitest'
import { getRotation, groupSessions, nextCategory } from '../rotation'
import { entry, exercise } from './helpers'

const push = [exercise({ category: 'push' }), exercise({ category: 'push' })]
const pull = [exercise({ category: 'pull' })]
const legs = [exercise({ category: 'legs' })]
const all = [...push, ...pull, ...legs]

describe('rotation', () => {
  it('starts with push on a fresh install', () => {
    expect(getRotation(all, [], '2026-12-19')).toMatchObject({
      status: 'fresh',
      suggested: 'push',
      last: null,
    })
  })

  it('suggests the next workout the day after', () => {
    const log = [entry(push[0]!, '2026-12-17', 50, 8)]
    expect(getRotation(all, log, '2026-12-19')).toMatchObject({
      status: 'next',
      suggested: 'pull',
      upNext: 'legs',
      last: { category: 'push', date: '2026-12-17' },
    })
  })

  it('wraps from legs back to push', () => {
    const log = [entry(legs[0]!, '2026-12-17', 100, 8)]
    expect(getRotation(all, log, '2026-12-19').suggested).toBe('push')
  })

  it('stays on the current workout while it is in progress today', () => {
    const log = [entry(push[0]!, '2026-12-19', 50, 8)]
    expect(getRotation(all, log, '2026-12-19')).toMatchObject({
      status: 'in_progress',
      suggested: 'push',
      upNext: 'pull',
    })
  })

  it('marks the workout complete once every exercise is logged', () => {
    const log = [entry(push[0]!, '2026-12-19', 50, 8), entry(push[1]!, '2026-12-19', 30, 10)]
    expect(getRotation(all, log, '2026-12-19').status).toBe('complete')
  })

  it('ignores archived exercises when judging completion', () => {
    const archived = { ...push[1]!, archivedAt: 1 }
    const log = [entry(push[0]!, '2026-12-19', 50, 8)]
    expect(getRotation([push[0]!, archived, ...pull, ...legs], log, '2026-12-19').status).toBe(
      'complete',
    )
  })

  it('skips workouts that have no exercises', () => {
    expect(nextCategory('push', [...push, ...legs])).toBe('legs')
  })

  it('follows the workout that was actually trained, not a fixed calendar', () => {
    const log = [entry(push[0]!, '2026-12-10', 50, 8), entry(legs[0]!, '2026-12-14', 100, 8)]
    expect(getRotation(all, log, '2026-12-19').suggested).toBe('push')
  })
})

describe('groupSessions', () => {
  it('groups by day and workout, newest first', () => {
    const log = [
      entry(push[0]!, '2026-12-10', 50, 8),
      entry(push[1]!, '2026-12-10', 30, 10),
      entry(pull[0]!, '2026-12-12', 60, 8),
    ]
    const sessions = groupSessions(log)
    expect(sessions.map((s) => [s.date, s.category, s.entries.length])).toEqual([
      ['2026-12-12', 'pull', 1],
      ['2026-12-10', 'push', 2],
    ])
  })
})
