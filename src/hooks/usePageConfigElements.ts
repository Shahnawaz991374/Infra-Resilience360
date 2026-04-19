import { useCallback, useEffect, useState } from 'react'
import type { UniversalElementPayload } from '../admin/universalEditTypes'
import { CMS_UPDATED_EVENT } from '../admin/cmsEditorScope'
import { fetchPageConfigRecord } from '../services/pageConfig'

/**
 * Loads Mongo `page_config.elements` for a single `page` slug and refetches on `cms-updated`.
 */
export function usePageConfigElements(page: string) {
  const [elements, setElements] = useState<Record<string, UniversalElementPayload>>({})

  const reload = useCallback(async () => {
    try {
      const r = await fetchPageConfigRecord(page)
      setElements(r.elements ?? {})
    } catch {
      setElements({})
    }
  }, [page])

  useEffect(() => {
    void reload()
    const onCms = () => {
      void reload()
    }
    window.addEventListener(CMS_UPDATED_EVENT, onCms as EventListener)
    return () => window.removeEventListener(CMS_UPDATED_EVENT, onCms as EventListener)
  }, [reload])

  return { elements, reload }
}
