import { classifyImage as tfClassify, getBreedCategory, loadModel } from '@/lib/tfjs-loader'
import { getBreed, breedStandards as allStandards } from '@/lib/breed-standards'
import { generateATCExcel, downloadExcel } from '@/lib/excel-export'
import { calculateATCScore, getGradeParts } from '@/lib/atc-scoring'
import type { Measurements as OurMeasurements, ClassificationResult as TypesClassificationResult } from '@/types'

export type AnimalCategory = 'Cattle' | 'Buffalo'

export const CONFIDENCE_THRESHOLD = 40
const CLASSIFICATION_TIMEOUT_MS = 20_000

export { getBreedCategory }

export interface BreedPrediction {
  breed: string
  category: AnimalCategory
  confidence: number
}

export type ClassificationResult = TypesClassificationResult

export interface TraitDef {
  key: TraitKey
  label: string
  labelHi: string
  unit: string
  min: number
  max: number
  ideal: number
  tolerance: number
}

export type TraitKey = 'bodyLength' | 'heightAtWithers' | 'chestWidth' | 'rumpAngle'

export type Measurements = Record<TraitKey, number>

export interface TraitScore {
  key: TraitKey
  label: string
  unit: string
  measured: number
  ideal: number
  score: number
  status: 'Excellent' | 'Good' | 'Average' | 'Poor'
}

export interface AtcResult {
  overall: number
  grade: string
  gradeLabel: string
  traits: TraitScore[]
}

export const TRAITS: TraitDef[] = [
  { key: 'bodyLength', label: 'Body Length', labelHi: 'शरीर की लंबाई', unit: 'cm', min: 100, max: 190, ideal: 150, tolerance: 40 },
  { key: 'heightAtWithers', label: 'Height at Withers', labelHi: 'कंधे की ऊंचाई', unit: 'cm', min: 100, max: 160, ideal: 132, tolerance: 30 },
  { key: 'chestWidth', label: 'Chest Width', labelHi: 'छाती की चौड़ाई', unit: 'cm', min: 30, max: 80, ideal: 55, tolerance: 25 },
  { key: 'rumpAngle', label: 'Rump Angle', labelHi: 'पुट्ठे का कोण', unit: '°', min: 10, max: 45, ideal: 25, tolerance: 18 },
]

function mapToStandards(breed: string): Measurements | null {
  const s = getBreed(breed)
  if (!s) return null
  return {
    bodyLength: s.idealBodyLength,
    heightAtWithers: s.idealHeightAtWithers,
    chestWidth: s.idealChestWidth,
    rumpAngle: s.idealRumpAngle,
  }
}

export const BREED_STANDARDS: Record<string, Measurements> = {}
for (const key of Object.keys(allStandards)) {
  const m = mapToStandards(key)
  if (m) BREED_STANDARDS[key] = m
}

let modelLoading: Promise<boolean | void> | null = null

function ensureModelLoaded(): Promise<boolean | void> {
  if (!modelLoading) {
    modelLoading = loadModel().catch(err => {
      console.warn('Model load failed, will use mock:', err)
      modelLoading = null
    })
  }
  return modelLoading
}

export async function classifyImage(
  imageUrl: string
): Promise<ClassificationResult> {
  await ensureModelLoaded()
  return new Promise((resolve) => {
    const img = new Image()
    let settled = false
    const timer = { id: undefined as ReturnType<typeof setTimeout> | undefined }

    const finish = (result: ClassificationResult) => {
      if (settled) return
      settled = true
      if (timer.id) clearTimeout(timer.id)
      img.onload = null
      img.onerror = null
      resolve(result)
    }

    timer.id = setTimeout(() => {
      console.warn('Image classification timed out; using the demo prediction')
      finish(fallbackPrediction())
    }, CLASSIFICATION_TIMEOUT_MS)

    img.crossOrigin = 'anonymous'
    img.onload = async () => {
      try {
        const predictions = await tfClassify(img)
        const top = predictions[0]
        if (!top) {
          finish(fallbackPrediction())
          return
        }
        const category = getBreedCategory(top.breed)
        const result: ClassificationResult = {
          breed: top.breed,
          category,
          confidence: top.confidence,
          isReliable: top.confidence >= CONFIDENCE_THRESHOLD,
          isFallback: false,
          topPredictions: predictions.slice(0, 3).map(p => ({
            breed: p.breed,
            confidence: p.confidence,
          })),
        }
        finish(result)
      } catch {
        finish(fallbackPrediction())
      }
    }
    img.onerror = () => finish(fallbackPrediction())
    img.src = imageUrl
  })
}

function fallbackPrediction(): ClassificationResult {
  return {
    breed: 'Gir',
    category: 'Cattle',
    confidence: 88,
    isReliable: false,
    isFallback: true,
    topPredictions: [
      { breed: 'Gir', confidence: 88 },
      { breed: 'Sahiwal', confidence: 6 },
      { breed: 'Kankrej', confidence: 3 },
    ],
  }
}

function traitStatus(score: number): TraitScore['status'] {
  if (score >= 85) return 'Excellent'
  if (score >= 70) return 'Good'
  if (score >= 50) return 'Average'
  return 'Poor'
}

export function computeAtcScore(measurements: Measurements, breed: string): AtcResult {
  const ourMeasurements: OurMeasurements = {
    bodyLength: measurements.bodyLength,
    heightAtWithers: measurements.heightAtWithers,
    chestWidth: measurements.chestWidth,
    rumpAngle: measurements.rumpAngle,
  }
  const scored = calculateATCScore(breed, ourMeasurements, 100)

  if (scored) {
    const traitMap: Record<string, TraitKey> = {
      'Body Length': 'bodyLength',
      'Height at Withers': 'heightAtWithers',
      'Chest Width': 'chestWidth',
      'Rump Angle': 'rumpAngle',
    }
    const traits: TraitScore[] = scored.traits.map(t => ({
      key: traitMap[t.trait] || 'bodyLength',
      label: t.trait,
      unit: t.trait === 'Rump Angle' ? '°' : 'cm',
      measured: t.value,
      ideal: t.ideal,
      score: t.score,
      status: traitStatus(t.score),
    }))

    const { grade, label: gradeLabel } = getGradeParts(scored.overallScore)
    return { overall: scored.overallScore, grade, gradeLabel, traits }
  }

  const standard = BREED_STANDARDS[breed]
  const traits: TraitScore[] = TRAITS.map(t => {
    const ideal = standard ? standard[t.key] : t.ideal
    const measured = measurements[t.key]
    const deviation = Math.abs(measured - ideal)
    const score = Math.max(0, Math.round(100 * (1 - deviation / t.tolerance)))
    return { key: t.key, label: t.label, unit: t.unit, measured, ideal, score, status: traitStatus(score) }
  })
  const overall = Math.round(traits.reduce((sum, t) => sum + t.score, 0) / traits.length)
  const { grade, label: gradeLabel } = getGradeParts(overall)
  return { overall, grade, gradeLabel, traits }
}

export function exportToExcel(result: AtcResult, breed: string, category: AnimalCategory, classificationConfidence: number) {
  const excelMeasurements: OurMeasurements = {
    bodyLength: 0, heightAtWithers: 0, chestWidth: 0, rumpAngle: 0,
  }
  for (const t of result.traits) {
    if (t.key === 'heightAtWithers') excelMeasurements.heightAtWithers = t.measured
    else if (t.key === 'bodyLength') excelMeasurements.bodyLength = t.measured
    else if (t.key === 'chestWidth') excelMeasurements.chestWidth = t.measured
    else if (t.key === 'rumpAngle') excelMeasurements.rumpAngle = t.measured
  }
  const blob = generateATCExcel(
    {
      overallScore: result.overall,
      grade: `${result.grade} - ${result.gradeLabel}`,
      traits: result.traits.map(t => ({
        trait: t.label,
        value: t.measured,
        score: t.score,
        ideal: t.ideal,
        status: t.status.toLowerCase() as 'excellent' | 'good' | 'average' | 'poor',
      })),
      breed,
      category,
      classificationConfidence,
    },
    excelMeasurements
  )
  downloadExcel(blob, `ATC_Report_${breed.replace(/\s/g, '_')}_${Date.now()}.xlsx`)
}
