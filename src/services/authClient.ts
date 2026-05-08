import { buildApiUrl, fetchApi } from './apiBase'

const TOKEN_LS = 'net360_auth_token'

export type AuthUser = {
  id: string
  email: string
  displayName?: string
}

export function readStoredAuthToken(): string {
  try {
    return String(localStorage.getItem(TOKEN_LS) ?? '').trim()
  } catch {
    return ''
  }
}

export function writeStoredAuthToken(token: string | null) {
  try {
    if (!token) localStorage.removeItem(TOKEN_LS)
    else localStorage.setItem(TOKEN_LS, token)
  } catch {
    /* ignore */
  }
}

export async function loginWithPassword(email: string, password: string): Promise<{ token: string; user: AuthUser }> {
  const url = buildApiUrl('/api/auth/login')
  const res = await fetchApi(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password }),
    credentials: 'omit',
    mode: 'cors',
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg =
      typeof (data as { error?: unknown })?.error === 'string' ?
        String((data as { error?: string }).error)
      : `Login failed (${res.status})`
    throw new Error(msg)
  }
  const token = String((data as { token?: unknown })?.token ?? '').trim()
  const userRaw = (data as { user?: Record<string, unknown> })?.user
  const userEmail = String(userRaw?.email ?? email.trim())
  const id = String(userRaw?.id ?? '')
  const displayName = String(userRaw?.displayName ?? '')
  if (!token || !userEmail || !id) {
    throw new Error('Malformed login response.')
  }
  writeStoredAuthToken(token)
  return {
    token,
    user: { id, email: userEmail.toLowerCase(), displayName },
  }
}

export async function registerAccount(name: string, email: string, password: string): Promise<{ token: string; user: AuthUser }> {
  const url = buildApiUrl('/api/auth/register')
  const res = await fetchApi(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password, name }),
    credentials: 'omit',
    mode: 'cors',
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg =
      typeof (data as { error?: unknown })?.error === 'string' ?
        String((data as { error?: string }).error)
      : `Signup failed (${res.status})`
    throw new Error(msg)
  }
  const token = String((data as { token?: unknown })?.token ?? '').trim()
  const userRaw = (data as { user?: Record<string, unknown> })?.user
  const userEmail = String(userRaw?.email ?? email.trim())
  const id = String(userRaw?.id ?? '')
  const displayName = String(userRaw?.displayName ?? name)
  if (!token || !userEmail || !id) {
    throw new Error('Malformed registration response.')
  }
  writeStoredAuthToken(token)
  return {
    token,
    user: { id, email: userEmail.toLowerCase(), displayName },
  }
}

export async function fetchAuthMe(token?: string): Promise<AuthUser | null> {
  const tkn = token || readStoredAuthToken()
  if (!tkn) return null
  const url = buildApiUrl('/api/auth/me')
  const res = await fetchApi(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${tkn}` },
    credentials: 'omit',
    mode: 'cors',
  })
  if (!res.ok) {
    if (res.status === 401 || res.status === 404) writeStoredAuthToken(null)
    return null
  }
  const data = await res.json().catch(() => ({}))
  const userRaw = (data as { user?: Record<string, unknown> }).user
  if (!userRaw) return null
  return {
    id: String(userRaw.id ?? ''),
    email: String(userRaw.email ?? ''),
    displayName: String(userRaw.displayName ?? ''),
  }
}

export async function recoverPassword(email: string) {
  const url = buildApiUrl('/api/auth/recovery')
  await fetchApi(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
    credentials: 'omit',
    mode: 'cors',
  }).catch(() => {
    /* best-effort */
  })
}
