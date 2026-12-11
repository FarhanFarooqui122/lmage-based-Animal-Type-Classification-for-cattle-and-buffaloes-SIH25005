import { describe, expect, it } from 'vitest'
import {
  calculateATCScore,
  computeTraitScore,
  getGrade,
  getGradeParts,
  getMeasurementRanges,
} from './atc-scoring'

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

  it('returns a zero score when the tolerance is zero', () => {
    expect(computeTraitScore(100, 100, 0, 'Trait').score).toBe(0)
  })

  it('returns finite values for invalid inputs', () => {
    expect(computeTraitScore(Number.NaN, 100, 10, 'Trait')).toMatchObject({
      value: 0,
      score: 0,
      ideal: 100,
      status: 'poor',
    })
    expect(computeTraitScore(100, Number.POSITIVE_INFINITY, 10, 'Trait')).toMatchObject({
      value: 100,
      score: 0,
      ideal: 0,
      status: 'poor',
    })
  })
})

describe('getGrade', () => {
  it.each([
    [100, 'A+ (Excellent)'],
    [90, 'A+ (Excellent)'],
    [89, 'A (Very Good)'],
    [80, 'A (Very Good)'],
    [79, 'B+ (Good)'],
    [70, 'B+ (Good)'],
    [69, 'B (Fair)'],
    [60, 'B (Fair)'],
    [59, 'C (Average)'],
    [50, 'C (Average)'],
    [49, 'D (Poor)'],
    [0, 'D (Poor)'],
  ])('maps %i to %s', (score, grade) => {
    expect(getGrade(score)).toBe(grade)
  })

  it('returns the grade code and label used by the report', () => {
    expect(getGradeParts(70)).toEqual({ grade: 'B+', label: 'Good' })
    expect(getGradeParts(60)).toEqual({ grade: 'B', label: 'Fair' })
    expect(getGradeParts(50)).toEqual({ grade: 'C', label: 'Average' })
    expect(getGradeParts(49)).toEqual({ grade: 'D', label: 'Poor' })
  })
})

describe('calculateATCScore', () => {
  const girIdeals = { bodyLength: 155, heightAtWithers: 135, chestWidth: 48, rumpAngle: 25 }

  it('scores the breed ideals at 100 with an A+ grade', () => {
    const result = calculateATCScore('Gir', girIdeals, 91.5)

    expect(result).not.toBeNull()
    expect(result?.overallScore).toBe(100)
    expect(result?.grade).toBe('A+ (Excellent)')
    expect(result?.breed).toBe('Gir')
    expect(result?.category).toBe('Cattle')
    expect(result?.traits.map((trait) => trait.score)).toEqual([100, 100, 100, 100])
    expect(result?.traits.map((trait) => trait.trait)).toEqual([
      'Body Length',
      'Height at Withers',
      'Chest Width',
      'Rump Angle',
    ])
  })

  it('carries the classification confidence into the result', () => {
    const result = calculateATCScore('Gir', girIdeals, 42.25)
    expect(result?.classificationConfidence).toBe(42.25)
  })

  it('applies the 30/25/25/20 trait weights', () => {
    const result = calculateATCScore('Gir', { ...girIdeals, bodyLength: 170.5 }, 90)

    expect(result?.traits[0].score).toBe(0)
    expect(result?.traits.slice(1).map((trait) => trait.score)).toEqual([100, 100, 100])
    expect(result?.overallScore).toBe(70)
    expect(result?.grade).toBe('B+ (Good)')
  })

  it('rounds a uniform half-tolerance result to 50', () => {
    const result = calculateATCScore(
      'Gir',
      { bodyLength: 162.75, heightAtWithers: 141.75, chestWidth: 50.4, rumpAngle: 26.25 },
      90
    )

    expect(result?.traits.map((trait) => trait.score)).toEqual([50, 50, 50, 50])
    expect(result?.overallScore).toBe(50)
    expect(result?.grade).toBe('C (Average)')
  })

  it('does not let out-of-range measurements push the score below zero', () => {
    const result = calculateATCScore(
      'Gir',
      { bodyLength: 999, heightAtWithers: 999, chestWidth: 999, rumpAngle: 999 },
      90
    )

    expect(result?.traits.map((trait) => trait.score)).toEqual([0, 0, 0, 0])
    expect(result?.overallScore).toBe(0)
    expect(result?.grade).toBe('D (Poor)')
  })

  it('returns null for an unknown breed', () => {
    expect(calculateATCScore('Unknown', girIdeals, 90)).toBeNull()
  })
})

describe('getMeasurementRanges', () => {
  it('derives the slider range from the breed tolerance', () => {
    expect(getMeasurementRanges('Gir')).toEqual({
      bodyLength: { min: 140, max: 171, default: 155 },
      heightAtWithers: { min: 122, max: 149, default: 135 },
      chestWidth: { min: 43, max: 53, default: 48 },
      rumpAngle: { min: 15, max: 40, default: 25 },
    })
  })

  it('returns null for an unknown breed', () => {
    expect(getMeasurementRanges('Unknown')).toBeNull()
  })
})
