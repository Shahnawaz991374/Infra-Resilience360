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

    /** Admin runs in another tab (`admin.html`); `cms-updated` does not cross tabs — mirror PublicPageConfigHydration. */
    let ch: BroadcastChannel | null = null
    try {
      ch = new BroadcastChannel('r360-page-config')
      ch.onmessage = () => {
        void reload()
      }
    } catch {
      /* BroadcastChannel unsupported */
    }

    return () => {
      window.removeEventListener(CMS_UPDATED_EVENT, onCms as EventListener)
      ch?.close()
    }
  }, [reload])

  return { elements, reload }
}
