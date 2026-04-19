import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { mergeBilingual } from '../utils/bilingualText'
import {
  mergeServerElementOverLocal,
  type UniversalEditedByPage,
  type UniversalElementPayload,
} from './universalEditTypes'

type Ctx = {
  editedByPage: UniversalEditedByPage
  /** Deep clone of latest draft map; use before Sync so POST never reads a stale render snapshot. */
  getEditedSnapshot: () => UniversalEditedByPage
  patchElement: (page: string, id: string, patch: Partial<UniversalElementPayload>) => void
  /** Replace stored payload for one id (used for cancel/revert). Pass null to remove. */
  replaceElement: (page: string, id: string, payload: UniversalElementPayload | null) => void
  mergeServerElements: (page: string, elements: Record<string, UniversalElementPayload>) => void
  clearPage: (page: string) => void
}

const UniversalEditContext = createContext<Ctx | null>(null)

export function UniversalEditProvider({ children }: { children: ReactNode }) {
  const [editedByPage, setEditedByPage] = useState<UniversalEditedByPage>({})
  const editedByPageRef = useRef<UniversalEditedByPage>({})

  const getEditedSnapshot = useCallback((): UniversalEditedByPage => {
    return JSON.parse(JSON.stringify(editedByPageRef.current)) as UniversalEditedByPage
  }, [])

  const patchElement = useCallback((page: string, id: string, patch: Partial<UniversalElementPayload>) => {
    setEditedByPage((prev) => {
      const pageMap = { ...(prev[page] ?? {}) }
      const cur = pageMap[id] ?? {}
      const {
        text: pText,
        placeholder: pPlaceholder,
        styles: pStyles,
        media: pMedia,
        ...patchRest
      } = patch
      pageMap[id] = {
        ...cur,
        ...patchRest,
        styles: { ...cur.styles, ...pStyles },
        text: pText !== undefined ? mergeBilingual(pText, cur.text) : cur.text,
        placeholder:
          pPlaceholder !== undefined ? mergeBilingual(pPlaceholder, cur.placeholder) : cur.placeholder,
        media:
          pMedia === null
            ? null
            : pMedia !== undefined
              ? { ...(cur.media ?? {}), ...pMedia }
              : cur.media,
      }
      const nextRoot = { ...prev, [page]: pageMap }
      editedByPageRef.current = nextRoot
      return nextRoot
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
      const nextRoot = { ...prev, [page]: pageMap }
      editedByPageRef.current = nextRoot
      return nextRoot
    })
  }, [])

  const mergeServerElements = useCallback((page: string, elements: Record<string, UniversalElementPayload>) => {
    setEditedByPage((prev) => {
      const cur = prev[page] ?? {}
      const next: Record<string, UniversalElementPayload> = { ...cur }
      for (const [id, payload] of Object.entries(elements)) {
        next[id] = mergeServerElementOverLocal(cur[id], payload)
      }
      const nextRoot = { ...prev, [page]: next }
      editedByPageRef.current = nextRoot
      return nextRoot
    })
  }, [])

  const clearPage = useCallback((page: string) => {
    setEditedByPage((prev) => {
      const n = { ...prev }
      delete n[page]
      editedByPageRef.current = n
      return n
    })
  }, [])

  const value = useMemo(
    () => ({ editedByPage, getEditedSnapshot, patchElement, replaceElement, mergeServerElements, clearPage }),
    [editedByPage, getEditedSnapshot, patchElement, replaceElement, mergeServerElements, clearPage],
  )

  return <UniversalEditContext.Provider value={value}>{children}</UniversalEditContext.Provider>
}

export function useUniversalEdit(): Ctx | null {
  return useContext(UniversalEditContext)
}
