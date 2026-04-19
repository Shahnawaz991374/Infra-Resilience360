import { useCallback, useEffect, useMemo, useState } from 'react'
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
    try {
      ch = new BroadcastChannel('r360-retrofit-cms')
      ch.onmessage = () => {
        void refetch()
      }
    } catch {
      /* */
    }
    return () => {
      ch?.close()
    }
  }, [refetch])

  const mergedRetrofit = useMemo(() => {
    const ov = language === 'ur' ? payload.textOverrides.ur : payload.textOverrides.en
    return mergeRetrofitCopy(baseRetrofit, ov)
  }, [baseRetrofit, language, payload])

  const retrofitCmsGlobalStyles = payload.globalStyles

  return { mergedRetrofit, retrofitCmsGlobalStyles, payload, refetch }
}
