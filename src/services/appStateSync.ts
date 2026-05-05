import { buildApiTargets, fetchApi } from './apiBase'

export type SharedAppState = {
  offlineMode: boolean
  lightweightMode: boolean
  emergencyKitChecks: Record<string, boolean>
  updatedAt?: string
}

type SharedAppStateResponse = {
  ok?: boolean
  state?: SharedAppState
  error?: string
}

const sanitizeEmergencyKitChecks = (value: unknown): Record<string, boolean> => {
  if (!value || typeof value !== 'object') return {}

  const normalized: Record<string, boolean> = {}
  for (const [key, rawFlag] of Object.entries(value as Record<string, unknown>)) {
    const cleanKey = String(key ?? '').trim()
    if (!cleanKey) continue
    normalized[cleanKey] = Boolean(rawFlag)
  }

  return normalized
}

const sanitizeSharedAppState = (value: unknown): SharedAppState => {
  const source = (value && typeof value === 'object' ? value : {}) as Partial<SharedAppState>
  return {
    offlineMode: Boolean(source.offlineMode),
    lightweightMode: Boolean(source.lightweightMode),
    emergencyKitChecks: sanitizeEmergencyKitChecks(source.emergencyKitChecks),
    updatedAt: source.updatedAt,
  }
}

const fetchJsonWithFallback = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const targets = buildApiTargets(path)
  let lastError: Error | null = null

  for (const target of targets) {
    try {
      const response = await fetchApi(target, init)
      if (!response.ok) {
        lastError = new Error(`Request failed on ${target} (${response.status})`)
        continue
      }

      const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''
      if (!contentType.includes('application/json')) {
        lastError = new Error(`Unexpected non-JSON response from ${target}`)
        continue
      }

      return (await response.json()) as T
    } catch (error) {
      lastError = error instanceof Error ? error : new Error('Network request failed')
    }
  }

  throw lastError ?? new Error('Request failed')
}

export const loadSharedAppState = async (): Promise<SharedAppState | null> => {
  try {
    const body = await fetchJsonWithFallback<SharedAppStateResponse>('/api/app/state')
    if (!body?.state) return null
    return sanitizeSharedAppState(body.state)
  } catch {
    return null
  }
}

export const saveSharedAppState = async (state: SharedAppState): Promise<SharedAppState | null> => {
  try {
    const body = await fetchJsonWithFallback<SharedAppStateResponse>('/api/app/state', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(sanitizeSharedAppState(state)),
    })

    if (!body?.state) return null
    return sanitizeSharedAppState(body.state)
  } catch {
    return null
  }
}
