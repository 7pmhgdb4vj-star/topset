import { describe, expect, it } from 'vitest'
import { describeSuggestion, suggest } from '../progression'

const plan = { increment: 2.5, repMin: 6, repMax: 10, weightMode: 'per_side' as const }

describe('double progression', () => {
  it('has nothing to suggest before the first session', () => {
    expect(suggest(null, plan)).toEqual({ kind: 'first', target: null })
  })

  it('adds a rep while inside the range', () => {
    const s = suggest({ weight: 50, reps: 8, rir: null }, plan)
    expect(s).toEqual({ kind: 'add_rep', target: { weight: 50, reps: 9 } })
    expect(describeSuggestion(s, plan).value).toBe('50 kg/side × 9')
  })

  it('adds a rep when below the range, without lowering the weight', () => {
    expect(suggest({ weight: 50, reps: 4, rir: 0 }, plan)).toEqual({
      kind: 'add_rep',
      target: { weight: 50, reps: 5 },
    })
  })

  it('steps the weight up at the top of the range', () => {
    const s = suggest({ weight: 50, reps: 10, rir: 1 }, plan)
    expect(s).toEqual({ kind: 'add_weight', target: { weight: 52.5, reps: 6 } })
    expect(describeSuggestion(s, plan)).toMatchObject({
      label: 'Rep target achieved',
      value: 'Ready for 52.5 kg/side?',
    })
  })

  it('treats unrecorded RIR as good to go', () => {
    expect(suggest({ weight: 50, reps: 11, rir: null }, plan).kind).toBe('add_weight')
  })

  it('holds the weight when the top of the range took everything', () => {
    expect(suggest({ weight: 50, reps: 10, rir: 0 }, plan)).toEqual({
      kind: 'hold',
      target: { weight: 50, reps: 10 },
    })
  })

  it('respects the exercise increment and avoids float noise', () => {
    const s = suggest({ weight: 12.4, reps: 15, rir: 2 }, { ...plan, increment: 0.1, repMax: 15 })
    expect(s.target?.weight).toBe(12.5)
  })
})
