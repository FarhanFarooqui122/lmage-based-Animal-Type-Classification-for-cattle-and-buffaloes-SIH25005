import * as XLSX from 'xlsx'
import { describe, expect, it } from 'vitest'
import { calculateATCScore } from './atc-scoring'
import { generateATCExcel } from './excel-export'

const girIdeals = { bodyLength: 155, heightAtWithers: 135, chestWidth: 48, rumpAngle: 25 }

async function readSheet(blob: Blob): Promise<(string | number)[][]> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const workbook = XLSX.read(bytes, { type: 'array' })
  const sheet = workbook.Sheets['ATC Report']
  return XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: true }) as (string | number)[][]
}

describe('generateATCExcel', () => {
  it('returns a non-empty xlsx blob', () => {
    const result = calculateATCScore('Gir', girIdeals, 88)
    const blob = generateATCExcel(result!, girIdeals, 'COW-001')

    expect(blob.size).toBeGreaterThan(0)
    expect(blob.type).toBe('application/octet-stream')
  })

  it('writes the report header, measurements and score', async () => {
    const result = calculateATCScore('Gir', girIdeals, 88)
    const rows = await readSheet(generateATCExcel(result!, girIdeals, 'COW-001'))

    expect(rows[0]).toEqual(['Bharat Pashudhan App - ATC Report'])
    expect(rows[3]).toEqual(['Animal ID', 'COW-001'])
    expect(rows[4]).toEqual(['Breed', 'Gir'])
    expect(rows[5]).toEqual(['Category', 'Cattle'])
    expect(rows[6]).toEqual(['Classification Confidence', '88%'])
    expect(rows[8]).toEqual([
      'Trait',
      'Measured Value',
      'Ideal Value',
      'Score (0-100)',
      'Status',
    ])
    expect(rows[9]).toEqual(['Body Length (cm)', 155, 155, 100, 'excellent'])
    expect(rows[14]).toEqual(['Overall ATC Score', 100])
    expect(rows[15]).toEqual(['Grade', 'A+ (Excellent)'])
  })

  it('uses N/A when no animal id is supplied', async () => {
    const result = calculateATCScore('Gir', girIdeals, 88)
    const rows = await readSheet(generateATCExcel(result!, girIdeals))

    expect(rows[3]).toEqual(['Animal ID', 'N/A'])
  })

  it('clamps invalid classification confidence values', async () => {
    const result = calculateATCScore('Gir', girIdeals, 140)!
    const highRows = await readSheet(generateATCExcel(result, girIdeals))
    expect(highRows[6]).toEqual(['Classification Confidence', '100%'])

    const invalidRows = await readSheet(
      generateATCExcel({ ...result, classificationConfidence: Number.NaN }, girIdeals),
    )
    expect(invalidRows[6]).toEqual(['Classification Confidence', '0%'])
  })

  it('matches traits by name instead of relying on array order', async () => {
    const result = calculateATCScore('Gir', girIdeals, 88)!
    const reordered = {
      ...result,
      traits: [result.traits[3], result.traits[1], result.traits[0], result.traits[2]],
    }
    const rows = await readSheet(generateATCExcel(reordered, girIdeals))

    expect(rows[9]).toEqual(['Body Length (cm)', 155, 155, 100, 'excellent'])
    expect(rows[10]).toEqual(['Height at Withers (cm)', 135, 135, 100, 'excellent'])
    expect(rows[11]).toEqual(['Chest Width (cm)', 48, 48, 100, 'excellent'])
    expect(rows[12]).toEqual(['Rump Angle (deg)', 25, 25, 100, 'excellent'])
  })

  it('writes a safe fallback row when a trait is missing', async () => {
    const result = calculateATCScore('Gir', girIdeals, 88)!
    const withoutChestWidth = {
      ...result,
      traits: result.traits.filter((trait) => trait.trait !== 'Chest Width'),
    }
    const rows = await readSheet(generateATCExcel(withoutChestWidth, girIdeals))

    expect(rows[11]).toEqual(['Chest Width (cm)', 48, 48, 0, 'poor'])
  })
})
