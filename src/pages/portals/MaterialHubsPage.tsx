import { memo, useEffect, useState } from 'react'
import {
  MATERIAL_HUB_BRAND_ASSETS,
  MATERIAL_HUB_GUIDES,
  MATERIAL_HUB_LOCATIONS,
  MATERIAL_HUB_MATERIALS,
  type MaterialHubAsset,
} from '../../config/materialHubs'
import type { Language } from '../../types/sectionKeys'

const MaterialHubImage = memo(function MaterialHubImage({
  asset,
  className,
}: {
  asset: MaterialHubAsset
  className?: string
}) {
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setLoading(true)
    setFailed(false)
  }, [asset.imageUrl])

  if (failed || !asset.imageUrl) {
    return <p className="best-practice-image-status">Image unavailable</p>
  }

  return (
    <div className="best-practice-image-wrap">
      {loading && <p className="best-practice-image-status">Loading image...</p>}
      <img
        className={className}
        src={asset.imageUrl}
        alt={asset.title}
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

export function MaterialHubsPage({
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
      className="portal-page-root portal-page-material-hubs"
      data-admin-mode={isAdminMode ? 'true' : 'false'}
      data-edit-mode={isEditMode ? 'true' : 'false'}
    >
      <section className="retrofit-model-output">
        <div className="inline-controls">
          <img
            src={MATERIAL_HUB_BRAND_ASSETS.logoUrl}
            alt={isUrdu ? 'این ڈی ایم اے لوگو' : 'NDMA Logo'}
            loading="lazy"
            decoding="async"
            style={{ width: 56, height: 56, objectFit: 'contain' }}
          />
          <h3>{isUrdu ? 'مواد کے ڈیجیٹل مرکز' : 'Digital Material Hubs'}</h3>
        </div>
        <p>
          {isUrdu ?
            'مٹیریل ہب اب مکمل طور پر جامد ہے اور تمام اثاثے براہ راست resilience360 کے S3 اسٹوریج سے لوڈ ہوتے ہیں۔'
          : 'Material Hubs now runs fully static and loads all assets directly from resilience360 S3 storage.'}
        </p>
      </section>

      <section className="retrofit-model-output">
        <h4>{isUrdu ? 'حب مقامات' : 'Hub Locations'}</h4>
        <div className="retrofit-defect-list">
          {MATERIAL_HUB_LOCATIONS.map((asset) => (
            <article key={asset.id} className="retrofit-defect-card">
              <h4>{asset.title}</h4>
              <MaterialHubImage asset={asset} className="retrofit-preview" />
              <p>{asset.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="retrofit-model-output">
        <h4>{isUrdu ? 'دستیاب مواد' : 'Available Materials'}</h4>
        <div className="retrofit-defect-list">
          {MATERIAL_HUB_MATERIALS.map((asset) => (
            <article key={asset.id} className="retrofit-defect-card">
              <h4>{asset.title}</h4>
              <MaterialHubImage asset={asset} className="retrofit-preview" />
              <p>{asset.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="retrofit-model-output">
        <h4>{isUrdu ? 'عملی رہنمائی' : 'Technical Guidance'}</h4>
        <div className="retrofit-defect-list">
          {MATERIAL_HUB_GUIDES.map((asset) => (
            <article key={asset.id} className="retrofit-defect-card">
              <h4>{asset.title}</h4>
              <MaterialHubImage asset={asset} className="retrofit-preview" />
              <p>{asset.description}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
