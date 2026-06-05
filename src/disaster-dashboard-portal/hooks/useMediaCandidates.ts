import { useCallback, useEffect, useState } from 'react'

export function useMediaCandidates(candidates: string[]) {
  const key = candidates.join('|')
  const [index, setIndex] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setIndex(0)
    setLoaded(false)
    setFailed(false)
  }, [key])

  const src = candidates[index] ?? ''

  const onLoad = useCallback(() => {
    setLoaded(true)
    setFailed(false)
  }, [])

  const onError = useCallback(() => {
    if (index + 1 < candidates.length) {
      setIndex((i) => i + 1)
      setLoaded(false)
      return
    }
    setFailed(true)
    setLoaded(false)
  }, [index, candidates.length])

  return {
    src,
    loaded,
    failed: failed || !src,
    pending: Boolean(src) && !loaded && !failed,
    onLoad,
    onError,
  }
}
