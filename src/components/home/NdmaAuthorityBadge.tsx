import type { AppLocaleStrings } from '../../i18n/appLocale'

const PLACEHOLDER = '{NDMA}'

type NdmaAuthorityBadgeProps = {
  t: AppLocaleStrings
  /** Match page text direction for Urdu. */
  isUrdu?: boolean
  /** Header usage across all pages or standalone home usage. */
  variant?: 'default' | 'topbar'
}

function BadgeLine({ t }: { t: AppLocaleStrings }) {
  const raw = t.ndmaAuthorityBadgeText
  if (!raw.includes(PLACEHOLDER)) {
    return (
      <>
        Powered by <strong className="ndma-authority-badge__org">{t.ndmaAuthorityBadgeOrgMark}</strong> for Disaster
        Preparedness {'&'} Resilience
      </>
    )
  }
  const [before, after] = raw.split(PLACEHOLDER)
  return (
    <>
      {before}
      <strong className="ndma-authority-badge__org">{t.ndmaAuthorityBadgeOrgMark}</strong>
      {after}
    </>
  )
}

/**
 * Official-style partnership line below the home hero, above the feature card grid.
 * Stays in the top shell (does not scroll away with a short viewport) as part of the header flow.
 */
export function NdmaAuthorityBadge({ t, isUrdu = false, variant = 'default' }: NdmaAuthorityBadgeProps) {
  const containerClass =
    variant === 'topbar' ?
      'ndma-authority-badge-container ndma-authority-badge-container--topbar'
    : 'ndma-authority-badge-container'
  return (
    <div
      className={containerClass}
      role="complementary"
      aria-label={t.ndmaAuthorityBadgeAria}
    >
      <div className="ndma-authority-badge" dir={isUrdu ? 'rtl' : 'ltr'}>
        <span className="ndma-authority-badge__text">
          <BadgeLine t={t} />
        </span>
      </div>
    </div>
  )
}
