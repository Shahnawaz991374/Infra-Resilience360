import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import type { AppLocaleStrings } from '../../i18n/appLocale'
import {
  APP_BRAND_ICON_URL_CANDIDATES,
  DEFAULT_SHELL_LOGO_URL,
} from '../../services/globalShellConfig'
import {
  fetchAuthMe,
  loginWithPassword,
  readStoredAuthToken,
  recoverPassword,
  registerAccount,
  writeStoredAuthToken,
  type AuthUser,
} from '../../services/authClient'
import { buildApiUrl } from '../../services/apiBase'
import { getProfilePromoUrls } from '../../utils/profilePromoUrls'

type TabKey = 'login' | 'register' | 'recover'

export type ProfileAccountPageProps = {
  t: AppLocaleStrings
  globalLogoUrl?: string
  onNavigateHome: () => void
}

export function ProfileAccountPage({ t, globalLogoUrl, onNavigateHome }: ProfileAccountPageProps) {
  const promo = useMemo(() => getProfilePromoUrls(), [])
  const [brandIconIndex, setBrandIconIndex] = useState(0)
  const [tab, setTab] = useState<TabKey>('login')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [user, setUser] = useState<AuthUser | null>(null)

  const whatsappHref = String(import.meta.env.VITE_WHATSAPP_ADMIN_URL ?? '').trim() || 'https://wa.me'

  useEffect(() => {
    let active = true
    void (async () => {
      const me = await fetchAuthMe(readStoredAuthToken())
      if (active) setUser(me)
    })()
    return () => {
      active = false
    }
  }, [])

  const apiLoginUrlDisplay = buildApiUrl('/api/auth/login')

  const headerLogoSrc =
    globalLogoUrl && /^https?:\/\//i.test(String(globalLogoUrl).trim()) ?
      String(globalLogoUrl).trim()
    : DEFAULT_SHELL_LOGO_URL

  const onLogin = useCallback(
    async (ev: FormEvent) => {
      ev.preventDefault()
      setBusy(true)
      setError(null)
      setInfo(null)
      try {
        const out = await loginWithPassword(email, password)
        setUser(out.user)
        setPassword('')
      } catch (e) {
        const msg =
          e instanceof Error ? e.message : 'Authentication failed.'
        setError(
          `${msg}. If this persists: confirm the API at ${apiLoginUrlDisplay} (NET360: use https://api.net360preparation.com, not apex), ` +
            `JWT_SECRET + MONGODB_URI are set server-side with /net360 in the URI, Atlas allows the EC2 IP, and rebuild with VITE_API_BASE_URL if needed.`,
        )
      } finally {
        setBusy(false)
      }
    },
    [email, password, apiLoginUrlDisplay],
  )

  const onRegister = useCallback(
    async (ev: FormEvent) => {
      ev.preventDefault()
      setBusy(true)
      setError(null)
      setInfo(null)
      try {
        const out = await registerAccount(name || 'Learner', email, password)
        setUser(out.user)
        setPassword('')
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Signup failed.')
      } finally {
        setBusy(false)
      }
    },
    [email, password, name],
  )

  const onRecover = useCallback(
    async (ev: FormEvent) => {
      ev.preventDefault()
      setBusy(true)
      setError(null)
      setInfo(null)
      try {
        await recoverPassword(email)
        setInfo('If that email exists, password reset instructions would be sent shortly (email delivery wiring pending).')
      } finally {
        setBusy(false)
      }
    },
    [email],
  )

  const appIcon = APP_BRAND_ICON_URL_CANDIDATES[Math.min(brandIconIndex, APP_BRAND_ICON_URL_CANDIDATES.length - 1)]

  const signOut = () => {
    writeStoredAuthToken(null)
    setUser(null)
    setPassword('')
  }

  return (
    <div className="net360-profile">
      <div className="net360-profile-head">
        <button type="button" className="net360-profile-back net360-linkish" onClick={onNavigateHome}>
          ← {t.commonBackToHome}
        </button>
      </div>
      <div className="net360-profile-shell">
        <section className="net360-profile-card">
          <div className="net360-profile-title-row">
            <img
              src={headerLogoSrc}
              alt=""
              className="net360-profile-mini-logo"
              width={52}
              height={52}
              decoding="async"
              loading="lazy"
            />
            <div>
              <h1 className="net360-profile-h1">{t.profile.title}</h1>
              <p className="net360-profile-sub">{t.profile.subtitle}</p>
            </div>
          </div>

          {!user ?
            <>
              <div className="net360-profile-tabbar" role="tablist">
                <button type="button" className={`net360-chip ${tab === 'login' ? 'active' : ''}`} onClick={() => setTab('login')}>
                  {t.profile.loginTab}
                </button>
                <button
                  type="button"
                  className={`net360-chip ${tab === 'register' ? 'active' : ''}`}
                  onClick={() => setTab('register')}
                >
                  {t.profile.registerTab}
                </button>
                <button
                  type="button"
                  className={`net360-chip ${tab === 'recover' ? 'active' : ''}`}
                  onClick={() => setTab('recover')}
                >
                  {t.profile.recoverTab}
                </button>
              </div>

              {tab === 'login' ?
                <form className="net360-form" onSubmit={onLogin}>
                  <label className="net360-field">
                    <span>{t.profile.email}</span>
                    <input autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </label>
                  <label className="net360-field">
                    <span>{t.profile.password}</span>
                    <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                  </label>
                  <button className="net360-primary-btn" type="submit" disabled={busy}>
                    {busy ? t.profile.working : t.profile.signInSubmit}
                  </button>
                  {info ? <p className="net360-info">{info}</p> : null}
                  {error ?
                    <p className="net360-error">
                      Network or API error reaching <strong>{apiLoginUrlDisplay}</strong>. {error}
                    </p>
                  : <p className="net360-hint">{t.profile.apiHintLead}</p>}
                </form>
              : tab === 'register' ?
                <form className="net360-form" onSubmit={onRegister}>
                  <label className="net360-field">
                    <span>{t.profile.fullName}</span>
                    <input value={name} onChange={(e) => setName(e.target.value)} />
                  </label>
                  <label className="net360-field">
                    <span>{t.profile.email}</span>
                    <input autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </label>
                  <label className="net360-field">
                    <span>{t.profile.password}</span>
                    <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
                  </label>
                  <button className="net360-primary-btn" type="submit" disabled={busy}>
                    {t.profile.registerSubmit}
                  </button>
                  {error ? <p className="net360-error">{error}</p> : null}
                </form>
              : <form className="net360-form" onSubmit={onRecover}>
                  <label className="net360-field">
                    <span>{t.profile.email}</span>
                    <input autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </label>
                  <button className="net360-secondary-btn" type="submit" disabled={busy}>
                    {t.profile.recoverSubmit}
                  </button>
                  {info ? <p className="net360-info">{info}</p> : null}
                </form>
              }
              <div className="net360-muted">
                WhatsApp Admin:{' '}
                <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                  {t.profile.whatsappAdmin}
                </a>
              </div>
            </>
          : <div className="net360-welcome-body">
              <img
                src={appIcon}
                alt=""
                width={96}
                height={96}
                className="net360-app-icon-rounded"
                onError={() => setBrandIconIndex((i) => (i + 1 < APP_BRAND_ICON_URL_CANDIDATES.length ? i + 1 : i))}
              />
              <h2>{t.profile.signedInAs}</h2>
              <p className="net360-email-strong">{user.email}</p>
              {user.displayName ? <p className="net360-display-name">{user.displayName}</p> : null}
              <button type="button" className="net360-secondary-btn" onClick={signOut}>
                {t.profile.signOut}
              </button>
            </div>
          }
        </section>

        <aside className="net360-profile-aside">
          <h2>{t.profile.guideTitle}</h2>
          <div className="net360-guide-video-frame">
            {promo.guideVideoUrl ?
              <video controls playsInline className="net360-guide-video" src={promo.guideVideoUrl} />
            : <div className="net360-muted">{t.profile.guideUnset}</div>
            }
          </div>
          <h3>{t.profile.adHeading}</h3>
          <div className="net360-ad-slot">
            {promo.adImageUrl ?
              <img src={promo.adImageUrl} alt="" className="net360-ad-img" loading="lazy" />
            : <div className="net360-muted">{t.profile.adUnset}</div>
            }
          </div>
        </aside>
      </div>
    </div>
  )
}
