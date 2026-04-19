import { buildApiTargets } from './apiBase'
import type { AdminEditedElement } from '../admin/AdminEditStateContext'

export type PageConfigPayload = {
  page: string
  elements: AdminEditedElement[]
  updatedAt: string | null
}

export async function fetchPageConfig(page: string): Promise<PageConfigPayload> {
  const q = encodeURIComponent(page)
  for (const base of buildApiTargets(`/api/page-config?page=${q}`)) {
    try {
      const res = await fetch(base, { cache: 'no-store' })
      if (!res.ok) continue
      const data = (await res.json()) as Record<string, unknown>
      return {
        page: typeof data.page === 'string' ? data.page : page,
        elements: Array.isArray(data.elements) ? (data.elements as AdminEditedElement[]) : [],
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
      }
    } catch {
      /* next */
    }
  }
  return { page, elements: [], updatedAt: null }
}

export async function postAdminPageConfig(body: PageConfigPayload): Promise<PageConfigPayload | null> {
  for (const base of buildApiTargets('/api/admin/page-config')) {
    try {
      const res = await fetch(base, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ page: body.page, elements: body.elements }),
      })
      if (!res.ok) continue
      const data = (await res.json()) as Record<string, unknown>
      return {
        page: typeof data.page === 'string' ? data.page : body.page,
        elements: Array.isArray(data.elements) ? (data.elements as AdminEditedElement[]) : body.elements,
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
      }
    } catch {
      /* next */
    }
  }
  return null
}
