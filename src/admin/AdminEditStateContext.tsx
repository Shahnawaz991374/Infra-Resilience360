import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

/** Draft inline-edit payload for generic page CMS (Mongo `page_config`). Homepage hero/cards still use /api/admin/homepage-config; uploads register in `cms_media_library`. */
export type AdminEditedElement = {
  id: string
  type?: string
  styles?: Record<string, unknown>
  text?: Record<string, unknown>
  media?: Record<string, unknown>
}

export type AdminEditedState = {
  page: string
  elements: AdminEditedElement[]
}

const defaultState: AdminEditedState = { page: 'homepage', elements: [] }

const AdminEditStateContext = createContext<{
  editedState: AdminEditedState
  setEditedState: (next: AdminEditedState | ((prev: AdminEditedState) => AdminEditedState)) => void
  patchElements: (elements: AdminEditedElement[]) => void
} | null>(null)

export function AdminEditStateProvider({
  children,
  initialPage = 'homepage',
}: {
  children: ReactNode
  initialPage?: string
}) {
  const [editedState, setEditedState] = useState<AdminEditedState>({
    ...defaultState,
    page: initialPage,
  })

  const patchElements = useCallback((elements: AdminEditedElement[]) => {
    setEditedState((prev) => ({ ...prev, elements }))
  }, [])

  const value = useMemo(
    () => ({ editedState, setEditedState, patchElements }),
    [editedState, patchElements],
  )

  return <AdminEditStateContext.Provider value={value}>{children}</AdminEditStateContext.Provider>
}

export function useAdminEditState() {
  const ctx = useContext(AdminEditStateContext)
  if (!ctx) return null
  return ctx
}
