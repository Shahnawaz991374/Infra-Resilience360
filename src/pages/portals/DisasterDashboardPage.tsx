import { memo, useEffect, useState } from 'react'
import {
  DISASTER_DASHBOARD_BRAND,
  DISASTER_DASHBOARD_HAZARDS,
  type DisasterDashboardHazard,
} from '../../config/disasterDashboard'
import type { Language } from '../../types/sectionKeys'

const HazardImage = memo(function HazardImage({
  hazard,
}: {
  hazard: DisasterDashboardHazard
}) {
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setLoading(true)
    setFailed(false)
  }, [hazard.imageUrl])

  if (failed || !hazard.imageUrl) {
    return <p className="best-practice-image-status">Image unavailable</p>
  }

  return (
    <div className="best-practice-image-wrap">
      {loading && <p className="best-practice-image-status">Loading image...</p>}
      <img
        className="retrofit-preview"
        src={hazard.imageUrl}
        alt={hazard.title}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoading(false)}
        onError={() => {
          setFailed(true)
          setLoading(false)
        }}
      />
    </div>
  )
})

export function DisasterDashboardPage({
  language,
  isAdminMode,
  isEditMode,
}: {
  language: Language
  isAdminMode?: boolean
  isEditMode?: boolean
}) {
  const isUrdu = language === 'ur'

  return (
    <div
      className="portal-page-root portal-page-disaster-dashboard"
      data-admin-mode={isAdminMode ? 'true' : 'false'}
      data-edit-mode={isEditMode ? 'true' : 'false'}
    >
      <section className="retrofit-model-output">
        <div className="inline-controls">
          <img
            src={DISASTER_DASHBOARD_BRAND.backgroundImageUrl}
            alt={isUrdu ? 'آفات کا ڈیش بورڈ' : 'Disaster Dashboard'}
            loading="lazy"
            decoding="async"
            style={{ width: 56, height: 56, borderRadius: 8, objectFit: 'cover' }}
          />
          <h3>{isUrdu ? 'آفات کا ڈیش بورڈ' : 'Disaster Dashboard'}</h3>
        </div>
        <p>
          {isUrdu ?
            'یہ ڈیش بورڈ مکمل طور پر جامد ہے اور تمام مواد براہ راست resilience360 کے S3 اثاثوں سے لوڈ ہوتا ہے۔'
          : 'This dashboard is fully static and loads all content directly from resilience360 S3 assets.'}
        </p>
      </section>

      <section className="retrofit-model-output">
        <h4>{isUrdu ? 'خطرات اور رہنمائی' : 'Hazards and Guidance'}</h4>
        <div className="retrofit-defect-list">
          {DISASTER_DASHBOARD_HAZARDS.map((hazard) => (
            <article key={hazard.id} className="retrofit-defect-card">
              <h4>{hazard.title}</h4>
              <HazardImage hazard={hazard} />
              <p>{hazard.summary}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
