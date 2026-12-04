import { describe, expect, it } from 'vitest'
import { computeTraitScore } from './atc-scoring'

describe('computeTraitScore', () => {
  it('gives a perfect score at the ideal measurement', () => {
    expect(computeTraitScore(155, 155, 10, 'Body Length')).toEqual({
      trait: 'Body Length',
      value: 155,
      score: 100,
      ideal: 155,
      status: 'excellent',
    })
  })

  it('scores linearly inside the tolerance band', () => {
    expect(computeTraitScore(101.5, 100, 10, 'Trait').score).toBe(85)
    expect(computeTraitScore(103, 100, 10, 'Trait').score).toBe(70)
    expect(computeTraitScore(105, 100, 10, 'Trait').score).toBe(50)
  })

  it('maps scores to status bands', () => {
    expect(computeTraitScore(101.5, 100, 10, 'Trait').status).toBe('excellent')
    expect(computeTraitScore(103, 100, 10, 'Trait').status).toBe('good')
    expect(computeTraitScore(105, 100, 10, 'Trait').status).toBe('average')
    expect(computeTraitScore(105.1, 100, 10, 'Trait').status).toBe('poor')
  })

  it('clamps beyond the tolerance band instead of going negative', () => {
    expect(computeTraitScore(200, 100, 10, 'Trait').score).toBe(0)
    expect(computeTraitScore(0, 100, 10, 'Trait').score).toBe(0)
  })

  it('never exceeds 100', () => {
    expect(computeTraitScore(100, 100, 10, 'Trait').score).toBe(100)
  })
})
