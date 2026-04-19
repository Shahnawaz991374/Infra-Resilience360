import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { UniversalEditedByPage, UniversalElementPayload } from './universalEditTypes'

type Ctx = {
  editedByPage: UniversalEditedByPage
  patchElement: (page: string, id: string, patch: Partial<UniversalElementPayload>) => void
  /** Replace stored payload for one id (used for cancel/revert). Pass null to remove. */
  replaceElement: (page: string, id: string, payload: UniversalElementPayload | null) => void
  mergeServerElements: (page: string, elements: Record<string, UniversalElementPayload>) => void
  clearPage: (page: string) => void
}

const UniversalEditContext = createContext<Ctx | null>(null)

export function UniversalEditProvider({ children }: { children: ReactNode }) {
  const [editedByPage, setEditedByPage] = useState<UniversalEditedByPage>({})

  const patchElement = useCallback((page: string, id: string, patch: Partial<UniversalElementPayload>) => {
    setEditedByPage((prev) => {
      const pageMap = { ...(prev[page] ?? {}) }
      const cur = pageMap[id] ?? {}
      pageMap[id] = {
        ...cur,
        ...patch,
        styles: { ...cur.styles, ...patch.styles },
        media:
          patch.media === null
            ? null
            : patch.media !== undefined
              ? { ...(cur.media ?? {}), ...patch.media }
              : cur.media,
      }
      return { ...prev, [page]: pageMap }
    })
  }, [])

  const replaceElement = useCallback((page: string, id: string, payload: UniversalElementPayload | null) => {
    setEditedByPage((prev) => {
      const pageMap = { ...(prev[page] ?? {}) }
      if (payload === null) {
        delete pageMap[id]
      } else {
        pageMap[id] = payload
      }
      return { ...prev, [page]: pageMap }
    })
  }, [])

  const mergeServerElements = useCallback((page: string, elements: Record<string, UniversalElementPayload>) => {
    setEditedByPage((prev) => {
      const cur = prev[page] ?? {}
      const next: Record<string, UniversalElementPayload> = { ...cur }
      for (const [id, payload] of Object.entries(elements)) {
        const a = cur[id] ?? {}
        next[id] = {
          ...a,
          ...payload,
          styles: { ...a.styles, ...payload.styles },
          media:
            payload.media === null
              ? null
              : payload.media !== undefined
                ? { ...(a.media ?? {}), ...payload.media }
                : a.media,
        }
      }
      return { ...prev, [page]: next }
    })
  }, [])

  const clearPage = useCallback((page: string) => {
    setEditedByPage((prev) => {
      const n = { ...prev }
      delete n[page]
      return n
    })
  }, [])

  const value = useMemo(
    () => ({ editedByPage, patchElement, replaceElement, mergeServerElements, clearPage }),
    [editedByPage, patchElement, replaceElement, mergeServerElements, clearPage],
  )

  return <UniversalEditContext.Provider value={value}>{children}</UniversalEditContext.Provider>
}

export function useUniversalEdit(): Ctx | null {
  return useContext(UniversalEditContext)
}
