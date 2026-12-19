import { describe, expect, it } from 'vitest'
import { annotate, compare, computeStats, epley, estimate, judge } from '../stats'
import { entry, exercise } from './helpers'

describe('epley', () => {
  it('takes a single at face value', () => {
    expect(epley(100, 1)).toBe(100)
  })
  it('applies w × (1 + reps / 30)', () => {
    expect(epley(50, 8)).toBeCloseTo(63.33, 2)
    expect(epley(60, 30)).toBeCloseTo(120, 5)
  })
  it('is zero without load or reps', () => {
    expect(epley(0, 10)).toBe(0)
    expect(epley(50, 0)).toBe(0)
  })
})

describe('estimate', () => {
  it('keeps per-side lifts in per-side units', () => {
    const ex = exercise({ weightMode: 'per_side' })
    expect(estimate({ weight: 50, reps: 8, bodyweight: null }, ex, null)).toBeCloseTo(63.33, 2)
  })
  it('adds bodyweight for bodyweight lifts, preferring the value captured on the entry', () => {
    const ex = exercise({ weightMode: 'bodyweight' })
    expect(estimate({ weight: 10, reps: 6, bodyweight: 80 }, ex, 90)).toBeCloseTo(108, 5)
    expect(estimate({ weight: 10, reps: 6, bodyweight: null }, ex, 90)).toBeCloseTo(120, 5)
  })
  it('gives no estimate for a bodyweight lift without a bodyweight', () => {
    const ex = exercise({ weightMode: 'bodyweight' })
    expect(estimate({ weight: 0, reps: 12, bodyweight: null }, ex, null)).toBeNull()
  })
})

describe('judge', () => {
  const prior = [
    { weight: 50, reps: 8, e1rm: epley(50, 8) },
    { weight: 52.5, reps: 6, e1rm: epley(52.5, 6) },
  ]

  it('never calls the first set a record', () => {
    expect(judge([], { weight: 50, reps: 8, e1rm: 63.3 })).toEqual({
      weight: false,
      reps: false,
      e1rm: false,
    })
  })
  it('flags the heaviest weight', () => {
    const flags = judge(prior, { weight: 55, reps: 5, e1rm: epley(55, 5) })
    expect(flags.weight).toBe(true)
    expect(flags.reps).toBe(false)
  })
  it('flags a rep record at a known weight', () => {
    const flags = judge(prior, { weight: 50, reps: 9, e1rm: epley(50, 9) })
    expect(flags).toEqual({ weight: false, reps: true, e1rm: true })
  })
  it('requires beating heavier sets too for a rep record', () => {
    // 47.5 × 7 is dominated by 50 × 8: more weight, more reps.
    expect(judge(prior, { weight: 47.5, reps: 7, e1rm: epley(47.5, 7) }).reps).toBe(false)
    // 47.5 × 9 has never been matched at this load or heavier.
    expect(judge(prior, { weight: 47.5, reps: 9, e1rm: epley(47.5, 9) }).reps).toBe(true)
  })
  it('does not celebrate a matched performance', () => {
    expect(judge(prior, { weight: 50, reps: 8, e1rm: epley(50, 8) })).toEqual({
      weight: false,
      reps: false,
      e1rm: false,
    })
  })
})

describe('annotate / computeStats', () => {
  const ex = exercise({ weightMode: 'per_side' })
  const log = [
    entry(ex, '2026-11-10', 50, 9),
    entry(ex, '2026-11-01', 50, 8),
    entry(ex, '2026-11-20', 50, 10),
    entry(ex, '2026-11-28', 52.5, 6),
    entry(ex, '2026-12-05', 52.5, 6),
  ]

  it('orders by day regardless of insertion order', () => {
    const series = annotate(log, ex, null)
    expect(series.map((a) => a.entry.date)).toEqual([
      '2026-11-01',
      '2026-11-10',
      '2026-11-20',
      '2026-11-28',
      '2026-12-05',
    ])
  })

  it('marks records as they happened', () => {
    const series = annotate(log, ex, null)
    expect(series.map((a) => a.isRecord)).toEqual([false, true, true, true, false])
    expect(series[3]?.flags).toEqual({ weight: true, reps: false, e1rm: false })
  })

  it('summarises the exercise', () => {
    const stats = computeStats(log, ex, null)
    expect(stats.count).toBe(5)
    expect(stats.heaviest?.entry.weight).toBe(52.5)
    expect(stats.bestE1rm?.entry.reps).toBe(10)
    expect(stats.bestE1rm?.e1rm).toBeCloseTo(66.67, 2)
    expect(stats.repRecords).toEqual([
      expect.objectContaining({ weight: 52.5, reps: 6 }),
      expect.objectContaining({ weight: 50, reps: 10 }),
    ])
    // latest 52.5 × 6 = 63 vs first 50 × 8 = 63.33
    expect(stats.improvement).toBeCloseTo(-0.526, 2)
    expect(stats.recordCount).toBe(3)
  })

  it('has no improvement figure from a single session', () => {
    expect(computeStats([log[1]!], ex, null).improvement).toBeNull()
  })
})

describe('compare', () => {
  it('describes the change from the previous session', () => {
    expect(compare(null, { weight: 50, reps: 8 })).toEqual({ kind: 'baseline' })
    expect(compare({ weight: 50, reps: 8 }, { weight: 52.5, reps: 6 })).toEqual({
      kind: 'more_weight',
      delta: 2.5,
    })
    expect(compare({ weight: 50, reps: 8 }, { weight: 50, reps: 9 })).toEqual({
      kind: 'more_reps',
      delta: 1,
    })
    expect(compare({ weight: 50, reps: 8 }, { weight: 50, reps: 8 })).toEqual({ kind: 'matched' })
    expect(compare({ weight: 50, reps: 8 }, { weight: 50, reps: 7 }).kind).toBe('fewer_reps')
  })
})
