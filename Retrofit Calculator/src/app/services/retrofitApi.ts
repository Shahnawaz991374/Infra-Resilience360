export type DefectDetection = {
  type: 'crack' | 'spalling' | 'corrosion' | 'moisture' | 'deformation' | 'other'
  severity: 'low' | 'medium' | 'high'
  confidence: number
  location: string
  evidence: string
  retrofitAction: string
}

export type VisionAnalysisResult = {
  model: string
  analyzedAt: string
  summary: string
  imageQuality: {
    visibility: 'excellent' | 'good' | 'fair' | 'poor'
    notes: string
  }
  defects: DefectDetection[]
  costSignals?: {
    assessedDamageLevel: 'low' | 'medium' | 'high'
    recommendedScope: 'basic' | 'standard' | 'comprehensive'
    estimatedAffectedAreaPercent: number
    severityScore: number
    urgencyLevel: 'routine' | 'priority' | 'critical'
  }
  priorityActions: string[]
  safetyNote: string
}

export type MlRetrofitEstimate = {
  model: string
  predictedScope: 'basic' | 'standard' | 'comprehensive'
  predictedDamage: 'low' | 'medium' | 'high'
  predictedCostPerSqft: number
  predictedDurationWeeks: number
  confidence: number
  guidance: string[]
}

const localBackendFallback = 'http://localhost:8787'
const productionBackendFallback = 'https://resilience360-backend.onrender.com'

const configuredApiBase = String(import.meta.env.VITE_API_URL ?? import.meta.env.VITE_API_BASE_URL ?? '')
  .trim()
  .replace(/\/+$/, '')

const buildApiUrl = (path: string): string => {
  if (!path.startsWith('/')) {
    throw new Error(`API path must start with '/': ${path}`)
  }

  if (!configuredApiBase) return path
  return `${configuredApiBase}${path}`
}

/** Same-origin `/api/...` first in browser (matches main app `apiBase.ts`). */
const buildApiTargets = (path: string): string[] => {
  if (!path.startsWith('/')) {
    throw new Error(`API path must start with '/': ${path}`)
  }
  const preferred = buildApiUrl(path)
  const targets: string[] = []

  targets.push(path)
  if (preferred !== path && !targets.includes(preferred)) {
    targets.push(preferred)
  }

  const hostname = window.location.hostname
  const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1'
  if (isLocalhost) {
    const direct = `${localBackendFallback}${path}`
    if (!targets.includes(direct)) targets.push(direct)
  }
  if (!configuredApiBase && !isLocalhost) {
    const remote = `${productionBackendFallback}${path}`
    if (!targets.includes(remote)) targets.push(remote)
  }

  return [...new Set(targets)]
}

const buildVisionFormData = (payload: {
  image: File
  structureType: string
  province: string
  location: string
  riskProfile: string
}) => {
  const fd = new FormData()
  fd.append('image', payload.image)
  fd.append('structureType', payload.structureType)
  fd.append('province', payload.province)
  fd.append('location', payload.location)
  fd.append('riskProfile', payload.riskProfile)
  return fd
}

const visionOfflineFallback = (payload: {
  structureType: string
  province: string
  location: string
}): VisionAnalysisResult => ({
  model: 'offline-estimate',
  analyzedAt: new Date().toISOString(),
  summary:
    'Vision API unreachable. Placeholder result so you can continue — check backend URL, CORS, and API keys, then retry.',
  imageQuality: {
    visibility: 'fair',
    notes: 'Offline fallback — image not processed by cloud models.',
  },
  defects: [
    {
      type: 'crack',
      severity: 'medium',
      confidence: 0.42,
      location: String(payload.location || 'Structural surface').slice(0, 220),
      evidence: 'Connectivity fallback only.',
      retrofitAction: 'Arrange site inspection and crack assessment before repair.',
    },
  ],
  costSignals: {
    assessedDamageLevel: 'medium',
    recommendedScope: 'standard',
    estimatedAffectedAreaPercent: 28,
    severityScore: 52,
    urgencyLevel: 'priority',
  },
  priorityActions: ['Restore API connectivity and retry analysis for engineering-grade output.'],
  safetyNote: 'Placeholder mode — do not rely on numeric estimates until analysis succeeds.',
})

export const analyzeBuildingWithVision = async (payload: {
  image: File
  structureType: string
  province: string
  location: string
  riskProfile: string
}): Promise<VisionAnalysisResult> => {
  console.info('[retrofit vision] sending image:', payload.image?.name, payload.image?.size, 'bytes')

  const targets = buildApiTargets('/api/vision/analyze')
  let lastError: Error | null = null

  for (const target of targets) {
    try {
      const response = await fetch(target, {
        method: 'POST',
        body: buildVisionFormData(payload),
      })

      const raw = await response.text()
      const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''

      if (!contentType.includes('application/json')) {
        lastError = new Error(`Vision API returned non-JSON response (${response.status})`)
        continue
      }

      const body = JSON.parse(raw) as VisionAnalysisResult | { error?: string }

      if (!response.ok) {
        throw new Error((body as { error?: string }).error ?? 'Vision analysis failed')
      }

      return body as VisionAnalysisResult
    } catch (error) {
      lastError = error instanceof Error ? error : new Error('Vision API request failed')
    }
  }

  if (lastError && /quota|insufficient_quota|billing|401|403|incorrect api key|invalid api key/i.test(lastError.message)) {
    throw lastError
  }

  console.error('[retrofit vision] using offline fallback', lastError)
  return visionOfflineFallback({
    structureType: payload.structureType,
    province: payload.province,
    location: payload.location,
  })
}

export const getMlRetrofitEstimate = async (payload: {
  structureType: string
  province: string
  city: string
  areaSqft: number
  severityScore: number
  affectedAreaPercent: number
  urgencyLevel: 'routine' | 'priority' | 'critical'
  laborDaily?: number
  materialIndex?: number
  equipmentIndex?: number
  logisticsIndex?: number
}): Promise<MlRetrofitEstimate> => {
  const targets = buildApiTargets('/api/ml/retrofit-estimate')
  let lastError: Error | null = null

  for (const target of targets) {
    try {
      const response = await fetch(target, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      const raw = await response.text()
      const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''

      if (!contentType.includes('application/json')) {
        lastError = new Error(`ML API returned non-JSON response (${response.status})`)
        continue
      }

      const body = JSON.parse(raw) as MlRetrofitEstimate | { error?: string }

      if (!response.ok) {
        throw new Error((body as { error?: string }).error ?? 'ML retrofit estimate failed')
      }

      return body as MlRetrofitEstimate
    } catch (error) {
      lastError = error instanceof Error ? error : new Error('ML API request failed')
    }
  }

  throw lastError ?? new Error('ML API request failed')
}
