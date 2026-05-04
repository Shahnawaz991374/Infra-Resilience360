import { buildApiTargets } from './apiBase'

const wait = (ms: number) => new Promise<void>((resolve) => {
  window.setTimeout(resolve, ms)
})

const fetchWithTimeout = async (input: RequestInfo | URL, init: RequestInit, timeoutMs = 70000): Promise<Response> => {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(input, { ...init, signal: controller.signal })
  } finally {
    window.clearTimeout(timer)
  }
}

export type DefectDetection = {
  type: 'crack' | 'spalling' | 'corrosion' | 'moisture' | 'deformation' | 'other'
  severity: 'low' | 'medium' | 'high'
  confidence: number
  location: string
  evidence: string
  retrofitAction: string
}

const buildVisionFormData = (payload: {
  image: File
  structureType: string
  province: string
  location: string
  riskProfile: string
}) => {
  const formData = new FormData()
  formData.append('image', payload.image)
  formData.append('structureType', payload.structureType)
  formData.append('province', payload.province)
  formData.append('location', payload.location)
  formData.append('riskProfile', payload.riskProfile)
  return formData
}

export type VisionAnalysisResult = {
  model: string
  requestId?: string
  analyzedAt: string
  summary: string
  imageQuality: {
    visibility: 'excellent' | 'good' | 'fair' | 'poor'
    notes: string
  }
  defectFeatures?: Array<{
    damageType: string
    component: string
    pattern: string
    crackWidthMinMm: number
    crackWidthMaxMm: number
    estimatedExtentM: number
    locationDetail: string
    confidence: number
  }>
  defects: DefectDetection[]
  costSignals?: {
    assessedDamageLevel: 'low' | 'medium' | 'high'
    recommendedScope: 'basic' | 'standard' | 'comprehensive'
    estimatedAffectedAreaPercent: number
    severityScore: number
    urgencyLevel: 'routine' | 'priority' | 'critical'
  }
  priorityActions: string[]
  retrofitPlan: {
    immediate: string[]
    shortTerm: string[]
    longTerm: string[]
  }
  structuredGuidance?: {
    damageClassification: {
      primary: string
      detected: string[]
      featureEvidence: string[]
    }
    severity: {
      level: 'Low' | 'Moderate' | 'High' | 'Critical'
      rationale: string
    }
    probableCauses: string[]
    risk: {
      lifeSafety: string
      serviceability: string
      progressionRisk: string
    }
    retrofitMethods: Array<{
      step: number
      technique: string
      targetCondition: string
      procedure: string
      materials: Array<{
        name: string
        spec: string
        unit: string
        estimatedQty: number
      }>
      tools: string[]
      qaChecks: string[]
    }>
    safetyPrecautions: string[]
    localizedCostEstimation: {
      province: string
      currency: 'PKR'
      lineItems: Array<{
        item: string
        quantity: string
        unitRatePkr: number
        costPkr: number
      }>
      totalEstimatedCostPkr: number
      assumptions: string[]
    }
  }
  safetyNote: string
}

/** Minimal valid result so the retrofit workflow can continue when the API is unreachable. */
export const buildVisionOfflineFallback = (payload: {
  structureType: string
  province: string
  location: string
}): VisionAnalysisResult => {
  const analyzedAt = new Date().toISOString()
  return {
    model: 'offline-estimate',
    analyzedAt,
    summary:
      'Vision service was unreachable (network, CORS, or server). This placeholder lets you continue the workflow — fix API connectivity or keys and run analysis again for full AI output.',
    imageQuality: {
      visibility: 'fair',
      notes: 'Offline fallback — image was not processed by cloud vision models.',
    },
    defects: [
      {
        type: 'crack',
        severity: 'medium',
        confidence: 0.42,
        location: String(payload.location || 'surface').slice(0, 220),
        evidence: 'API unreachable; assumed distress for workflow continuity only.',
        retrofitAction:
          'Engage a structural engineer for inspection, crack mapping, and targeted repair (e.g. epoxy injection or jacketing) after connectivity is restored.',
      },
    ],
    defectFeatures: [
      {
        damageType: 'crack',
        component: String(payload.structureType || 'structural member'),
        pattern: 'unconfirmed — pending successful analysis',
        crackWidthMinMm: 0.3,
        crackWidthMaxMm: 1.2,
        estimatedExtentM: 1,
        locationDetail: 'Fallback estimate',
        confidence: 0.42,
      },
    ],
    costSignals: {
      assessedDamageLevel: 'medium',
      recommendedScope: 'standard',
      estimatedAffectedAreaPercent: 28,
      severityScore: 52,
      urgencyLevel: 'priority',
    },
    priorityActions: [
      'Confirm the API is running and reachable (same-origin `/api/vision/analyze` or set `VITE_API_URL`).',
      'Retry Start AI Analysis after the backend is healthy.',
    ],
    retrofitPlan: {
      immediate: ['Restrict unsafe loads until a site inspection is completed.'],
      shortTerm: ['Photo-document distress; plan crack repair or cover after engineering sign-off.'],
      longTerm: ['Align retrofit scope with performance targets once full AI analysis succeeds.'],
    },
    safetyNote:
      'Offline fallback is not a substitute for inspection or engineering judgment. Costs and severity shown are placeholders.',
  }
}

export const analyzeBuildingWithVision = async (payload: {
  image: File
  structureType: string
  province: string
  location: string
  riskProfile: string
}): Promise<VisionAnalysisResult> => {
  console.info('[vision] sending image for analysis:', payload.image?.name, payload.image?.size, 'bytes')

  const targets = buildApiTargets('/api/vision/analyze')
  let lastError: Error | null = null
  const maxAttemptsPerTarget = 3

  for (const target of targets) {
    for (let attempt = 1; attempt <= maxAttemptsPerTarget; attempt += 1) {
      try {
        const formData = buildVisionFormData(payload)
        const response = await fetchWithTimeout(target, {
          method: 'POST',
          body: formData,
        })

        const raw = await response.text()
        const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''
        const isJsonResponse = contentType.includes('application/json')

        if ((response.status === 404 || response.status === 405) && !isJsonResponse) {
          lastError = new Error(`Vision route unavailable on ${target} (${response.status})`)
          break
        }

        if (!isJsonResponse) {
          lastError = new Error(`Vision API returned non-JSON response (${response.status}) from ${target}.`)
          break
        }

        let body: VisionAnalysisResult | { error?: string } | null = null

        try {
          body = JSON.parse(raw) as VisionAnalysisResult | { error?: string }
        } catch {
          lastError = new Error(response.ok ? 'Vision API returned invalid JSON response.' : `Vision API returned non-JSON response (${response.status}).`)
          break
        }

        if (!response.ok) {
          const apiError = (body as { error?: string }).error ?? 'Vision analysis failed'
          const isHardQuota = /insufficient_quota|quota|billing|hard\s*limit/i.test(apiError)
          const isRateLimit = /rate\s*limit|too\s*many\s*requests|429/i.test(apiError)

          if (response.status === 429 && isRateLimit && !isHardQuota && attempt < maxAttemptsPerTarget) {
            await wait(800 * attempt)
            continue
          }

          if (response.status === 429 && isHardQuota) {
            throw new Error('OpenAI quota exceeded for current key. Please add billing/credits or switch to a funded key.')
          }

          throw new Error(apiError)
        }

        return body as VisionAnalysisResult
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Vision API request failed')

        const isNetworkError = /failed to fetch|network|timeout/i.test(lastError.message)
        if (attempt < maxAttemptsPerTarget && isNetworkError) {
          await wait(600 * attempt)
          continue
        }
      }
    }
  }

  if (lastError && /quota|insufficient_quota|billing|401|403|incorrect api key|invalid api key/i.test(lastError.message)) {
    throw lastError
  }

  console.error('[vision] all targets failed; using offline fallback', lastError)

  return buildVisionOfflineFallback({
    structureType: payload.structureType,
    province: payload.province,
    location: payload.location,
  })
}
