import { describe, expect, it } from 'vitest'
import { breedStandards } from './breed-standards'

const MODEL_LABELS = [
  'Gir',
  'Sahiwal',
  'Kankrej',
  'Ongole',
  'Murrah',
  'Surti',
  'Jaffarabadi',
  'Bhadawari',
]

describe('breedStandards', () => {
  const breeds = Object.entries(breedStandards)

  it('contains the full catalogue', () => {
    expect(breeds).toHaveLength(18)
    expect(breeds.filter(([, standard]) => standard.category === 'Cattle')).toHaveLength(10)
    expect(breeds.filter(([, standard]) => standard.category === 'Buffalo')).toHaveLength(8)
  })

  it('keys every entry by its breed name', () => {
    for (const [key, standard] of breeds) {
      expect(standard.breed).toBe(key)
    }
  })

  it('includes every breed the model can predict', () => {
    for (const label of MODEL_LABELS) {
      expect(breedStandards[label]).toBeDefined()
    }
  })

  it('has positive ideals, a tolerance and a description for every breed', () => {
    for (const [, standard] of breeds) {
      expect(standard.idealBodyLength).toBeGreaterThan(0)
      expect(standard.idealHeightAtWithers).toBeGreaterThan(0)
      expect(standard.idealChestWidth).toBeGreaterThan(0)
      expect(standard.idealRumpAngle).toBeGreaterThan(0)
      expect(standard.tolerancePercent).toBeGreaterThan(0)
      expect(standard.description.trim().length).toBeGreaterThan(0)
    }
  })
})
