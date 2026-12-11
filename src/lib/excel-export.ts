import * as XLSX from 'xlsx'
import { ATCScoreResult, Measurements } from '@/types'

interface ExportData {
  timestamp: string
  breed: string
  category: string
  classificationConfidence: number
  bodyLength: number
  bodyLengthScore: number
  heightAtWithers: number
  heightAtWithersScore: number
  chestWidth: number
  chestWidthScore: number
  rumpAngle: number
  rumpAngleScore: number
  overallScore: number
  grade: string
}

const TRAIT_ROWS = [
  { trait: 'Body Length', label: 'Body Length (cm)', key: 'bodyLength' },
  { trait: 'Height at Withers', label: 'Height at Withers (cm)', key: 'heightAtWithers' },
  { trait: 'Chest Width', label: 'Chest Width (cm)', key: 'chestWidth' },
  { trait: 'Rump Angle', label: 'Rump Angle (deg)', key: 'rumpAngle' },
] as const satisfies ReadonlyArray<{
  trait: string
  label: string
  key: keyof Measurements
}>

export function generateATCExcel(
  result: ATCScoreResult,
  measurements: Measurements,
  animalId?: string
): Blob {
  const now = new Date()
  const traitRows = TRAIT_ROWS.map((definition) => {
    const trait = result.traits.find((candidate) => candidate.trait === definition.trait)
    return {
      ...definition,
      measured: measurements[definition.key],
      ideal: trait?.ideal ?? measurements[definition.key],
      score: trait?.score ?? 0,
      status: trait?.status ?? 'poor',
    }
  })
  const [bodyLength, heightAtWithers, chestWidth, rumpAngle] = traitRows
  const classificationConfidence = Number.isFinite(result.classificationConfidence)
    ? Math.min(100, Math.max(0, result.classificationConfidence))
    : 0
  const row: ExportData = {
    timestamp: now.toISOString(),
    breed: result.breed,
    category: result.category,
    classificationConfidence,
    bodyLength: bodyLength.measured,
    bodyLengthScore: bodyLength.score,
    heightAtWithers: heightAtWithers.measured,
    heightAtWithersScore: heightAtWithers.score,
    chestWidth: chestWidth.measured,
    chestWidthScore: chestWidth.score,
    rumpAngle: rumpAngle.measured,
    rumpAngleScore: rumpAngle.score,
    overallScore: result.overallScore,
    grade: result.grade,
  }

  const wb = XLSX.utils.book_new()

  const wsData: (string | number)[][] = [
    ['Bharat Pashudhan App - ATC Report'],
    ['Generated', now.toLocaleString('en-IN')],
    [],
    ['Animal ID', animalId || 'N/A'],
    ['Breed', row.breed],
    ['Category', row.category],
    ['Classification Confidence', `${row.classificationConfidence}%`],
    [],
    ['Trait', 'Measured Value', 'Ideal Value', 'Score (0-100)', 'Status'],
    ...traitRows.map((trait) => [
      trait.label,
      trait.measured,
      trait.ideal,
      trait.score,
      trait.status,
    ]),
    [],
    ['Overall ATC Score', row.overallScore],
    ['Grade', row.grade],
  ]

  const ws = XLSX.utils.aoa_to_sheet(wsData)
  ws['!cols'] = [
    { wch: 25 }, { wch: 18 }, { wch: 15 }, { wch: 18 }, { wch: 15 },
  ]

  XLSX.utils.book_append_sheet(wb, ws, 'ATC Report')
  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
  return new Blob([wbout], { type: 'application/octet-stream' })
}

export function downloadExcel(blob: Blob, filename?: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename || `atc-report-${Date.now()}.xlsx`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  // Revoking immediately can cancel the download in some browsers.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
