import { ReactNode, useEffect, useState } from 'react'
import { getDisasterFolderCache, loadDisasterDashboardMediaFromApi, toWebSafeUrl } from '../../utils/guidanceVideoUrls'

type PortalBackgroundProps = {
  children: ReactNode
}

export default function PortalBackground({ children }: PortalBackgroundProps) {
  const [bgUrl, setBgUrl] = useState<string | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        await loadDisasterDashboardMediaFromApi()
        if (cancelled) return
        const row = getDisasterFolderCache()?.['portal']
        const raw = row?.image?.trim()
        setBgUrl(raw ? toWebSafeUrl(raw) : undefined)
      } catch {
        if (!cancelled) setBgUrl(undefined)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div
      className="min-h-screen w-full bg-cover bg-center bg-no-repeat"
      style={
        bgUrl
          ? { backgroundImage: `url('${bgUrl}')` }
          : { background: 'linear-gradient(165deg, rgb(15 23 42) 0%, rgb(30 41 59) 55%, rgb(15 23 42) 100%)' }
      }
    >
      <div className="min-h-screen w-full bg-black/20">{children}</div>
    </div>
  )
}
