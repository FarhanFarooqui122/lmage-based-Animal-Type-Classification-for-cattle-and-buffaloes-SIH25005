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
})
