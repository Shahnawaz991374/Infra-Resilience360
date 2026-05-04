import { useCallback, useEffect, useMemo, useState } from 'react'
import { CMS_UPDATED_EVENT } from '../admin/cmsEditorScope'
import { fetchRetrofitCms } from '../services/retrofitCms'
import { mergeRetrofitCopy, mergeRetrofitCmsPublicPayload } from '../utils/retrofitCmsMerge'
import type { RetrofitCmsPayload } from '../types/retrofitCms'

export function useRetrofitCms(language: 'en' | 'ur', baseRetrofit: Record<string, string>) {
  const [payload, setPayload] = useState<RetrofitCmsPayload>(() => mergeRetrofitCmsPublicPayload(null))

  const refetch = useCallback(async () => {
    try {
      const data = await fetchRetrofitCms()
      setPayload(data)
    } catch {
      setPayload(mergeRetrofitCmsPublicPayload(null))
    }
  }, [])

  useEffect(() => {
    void refetch()
  }, [refetch])

  useEffect(() => {
    let ch: BroadcastChannel | null = null
    let cancelled = false
    let socketUnsub: (() => void) | undefined
    try {
      ch = new BroadcastChannel('r360-retrofit-cms')
      ch.onmessage = () => {
        void refetch()
      }
    } catch {
      /* */
    }
    const onCms = (ev: Event) => {
      const ce = ev as CustomEvent<{ page?: string }>
      if (ce.detail?.page != null && ce.detail.page !== 'retrofit') return
      void refetch()
    }
    window.addEventListener(CMS_UPDATED_EVENT, onCms as EventListener)
    void import('../services/uiRealtimeSocket').then(({ subscribeUiUpdated }) => {
      if (cancelled) return
      socketUnsub = subscribeUiUpdated((payload) => {
        const page = String(payload?.page || '').trim().toLowerCase()
        const section = String(payload?.section || '').trim().toLowerCase()
        if (page === 'retrofit' || section === 'retrofit') void refetch()
      })
    })
    return () => {
      cancelled = true
      ch?.close()
      socketUnsub?.()
      window.removeEventListener(CMS_UPDATED_EVENT, onCms as EventListener)
    }
  }, [refetch])

  const mergedRetrofit = useMemo(() => {
    const ov = language === 'ur' ? payload.textOverrides.ur : payload.textOverrides.en
    return mergeRetrofitCopy(baseRetrofit, ov)
  }, [baseRetrofit, language, payload])

  const retrofitCmsGlobalStyles = payload.globalStyles

  return { mergedRetrofit, retrofitCmsGlobalStyles, payload, refetch }
}
