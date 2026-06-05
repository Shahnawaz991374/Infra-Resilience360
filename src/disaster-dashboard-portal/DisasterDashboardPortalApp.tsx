import { useEffect } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'

const S3_ORIGIN = 'https://pak-population-data.s3.amazonaws.com'

function useS3Preconnect() {
  useEffect(() => {
    const rels = ['preconnect', 'dns-prefetch'] as const
    for (const rel of rels) {
      const id = `dd-${rel}-s3`
      if (document.getElementById(id)) continue
      const link = document.createElement('link')
      link.id = id
      link.rel = rel
      link.href = S3_ORIGIN
      link.crossOrigin = 'anonymous'
      document.head.appendChild(link)
    }
  }, [])
}
import { Dashboard } from './pages/Dashboard'
import { DisasterDetail } from './pages/DisasterDetail'

/** Native Disaster Dashboard UX Flow (static S3-backed data, no iframe/CMS). */
export function DisasterDashboardPortalApp() {
  useS3Preconnect()

  return (
    <div className="disaster-dashboard-portal-root min-h-0 w-full max-w-full overflow-x-hidden">
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/disaster/:id" element={<DisasterDetail />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </MemoryRouter>
    </div>
  )
}
