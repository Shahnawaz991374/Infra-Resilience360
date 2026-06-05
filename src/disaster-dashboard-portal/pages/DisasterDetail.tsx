import { useLayoutEffect } from 'react'
import { useNavigate, useParams } from 'react-router'
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle,
  Clock,
  Phone,
  Shield,
  Sparkles,
} from 'lucide-react'
import { DISASTER_DASHBOARD_DISASTERS } from '@/config/disasterDashboardCatalog'
import { disasterDashboardGuidanceMedia, preloadDisasterMedia } from '@/config/disasterDashboardMedia'
import { DisasterGuidanceMultimedia } from '../components/DisasterGuidanceMultimedia'
import { useMediaCandidates } from '../hooks/useMediaCandidates'
import { DisasterMediaSkeleton } from '../components/DisasterMediaSkeleton'
import { resolveLucideIcon } from '../utils/lucideIcon'

const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function GuidanceList({ items, tone }: { items: string[]; tone: 'before' | 'during' | 'after' }) {
  const dot =
    tone === 'before' ? 'dd-guidance-dot--blue' : tone === 'during' ? 'dd-guidance-dot--red' : 'dd-guidance-dot--green'
  return (
    <ul className="dd-guidance-list">
      {items.map((item, index) => (
        <li key={index}>
          <span className={`dd-guidance-dot ${dot}`} aria-hidden />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}

export function DisasterDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const disaster = DISASTER_DASHBOARD_DISASTERS.find((d) => d.id === id)
  const media = disaster ? disasterDashboardGuidanceMedia(disaster.id) : null
  const heroImage = useMediaCandidates(media?.imageCandidates ?? [])

  useLayoutEffect(() => {
    if (disaster?.id) preloadDisasterMedia(disaster.id)
  }, [disaster?.id])

  if (!disaster) {
    return (
      <div className="dd-page dd-page--detail flex items-center justify-center px-4">
        <div className="dd-glass-panel p-8 text-center">
          <h2 className="text-lg font-semibold text-slate-900 mb-2">Disaster Not Found</h2>
          <button type="button" onClick={() => navigate('/')} className="dd-btn dd-btn--primary">
            Return to Dashboard
          </button>
        </div>
      </div>
    )
  }

  const IconComponent = resolveLucideIcon(disaster.icon)
  const riskFactors = disaster.guidance.during.slice(0, 4)

  return (
    <div className="dd-page dd-page--detail">
      <div className="dd-page__bg" aria-hidden />
      <div className="dd-container dd-container--narrow">
        <button type="button" onClick={() => navigate('/')} className="dd-back-btn dd-animate-in">
          <ArrowLeft className="w-5 h-5 shrink-0" aria-hidden />
          Back to Dashboard
        </button>

        <section className="dd-hero-banner dd-glass-panel dd-animate-in" aria-labelledby="dd-disaster-title">
          <div className="dd-hero-banner__media">
            {heroImage.pending ? <DisasterMediaSkeleton variant="image" className="dd-skeleton--fill" /> : null}
            {heroImage.src && !heroImage.failed ? (
              <img
                src={heroImage.src}
                alt=""
                className={`dd-hero-banner__img${heroImage.loaded ? ' is-loaded' : ''}`}
                loading="eager"
                decoding="async"
                fetchPriority="high"
                onLoad={heroImage.onLoad}
                onError={heroImage.onError}
              />
            ) : (
              <div className={`dd-hero-banner__fallback ${disaster.color}`}>
                <IconComponent className="w-16 h-16 text-white opacity-90" aria-hidden />
              </div>
            )}
            <div className="dd-hero-banner__overlay" aria-hidden />
          </div>
          <div className="dd-hero-banner__content">
            <div className={`dd-hero-banner__icon ${disaster.color}`}>
              <IconComponent className="w-8 h-8 text-white" aria-hidden />
            </div>
            <h1 id="dd-disaster-title" className="dd-hero-banner__title">
              {disaster.name}
            </h1>
            <p className="dd-hero-banner__desc">{disaster.description}</p>
          </div>
        </section>

        <section className="dd-section dd-glass-panel dd-animate-in" aria-labelledby="dd-overview">
          <header className="dd-section__head">
            <div className="dd-section__icon">
              <Sparkles className="w-5 h-5" aria-hidden />
            </div>
            <h2 id="dd-overview" className="dd-section__title">
              Overview
            </h2>
          </header>
          <p className="dd-section__prose">{disaster.description}</p>
        </section>

        <section className="dd-section dd-glass-panel dd-animate-in" aria-labelledby="dd-history">
          <header className="dd-section__head">
            <div className="dd-section__icon">
              <Clock className="w-5 h-5" aria-hidden />
            </div>
            <h2 id="dd-history" className="dd-section__title">
              Historical Events
            </h2>
          </header>
          <div className="dd-timeline">
            {disaster.timeline.map((event, index) => (
              <div key={index} className="dd-timeline__item">
                <span className="dd-timeline__year">{event.year}</span>
                <span className="dd-timeline__duration">{event.duration}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="dd-section dd-glass-panel dd-animate-in" aria-labelledby="dd-seasonal">
          <header className="dd-section__head">
            <div className="dd-section__icon">
              <Calendar className="w-5 h-5" aria-hidden />
            </div>
            <h2 id="dd-seasonal" className="dd-section__title">
              Seasonal Information
            </h2>
          </header>
          <p className="dd-section__prose mb-4">{disaster.seasonalPeriod}</p>
          <div className="dd-month-grid">
            {monthNames.map((month, index) => {
              const active = disaster.seasonalMonths.includes(index)
              return (
                <div key={month} className={`dd-month-cell${active ? ' is-active' : ''}`}>
                  {month}
                </div>
              )
            })}
          </div>
        </section>

        <section className="dd-section dd-glass-panel dd-animate-in" aria-labelledby="dd-risk">
          <header className="dd-section__head">
            <div className="dd-section__icon dd-section__icon--amber">
              <AlertTriangle className="w-5 h-5" aria-hidden />
            </div>
            <h2 id="dd-risk" className="dd-section__title">
              Risk Factors
            </h2>
          </header>
          <GuidanceList items={riskFactors} tone="during" />
        </section>

        <section className="dd-section dd-glass-panel dd-animate-in" aria-labelledby="dd-guidance">
          <header className="dd-section__head">
            <div className="dd-section__icon dd-section__icon--indigo">
              <BookOpen className="w-5 h-5" aria-hidden />
            </div>
            <h2 id="dd-guidance" className="dd-section__title">
              Safety Guidance
            </h2>
          </header>

          <div className="dd-guidance-blocks">
            <article>
              <h3 className="dd-guidance-block__title">
                <Shield className="w-4 h-4 text-blue-600" aria-hidden />
                Before Disaster (Preparedness)
              </h3>
              <GuidanceList items={disaster.guidance.before} tone="before" />
            </article>
            <article>
              <h3 className="dd-guidance-block__title">
                <AlertTriangle className="w-4 h-4 text-red-600" aria-hidden />
                During Disaster
              </h3>
              <GuidanceList items={disaster.guidance.during} tone="during" />
            </article>
            <article>
              <h3 className="dd-guidance-block__title">
                <CheckCircle className="w-4 h-4 text-emerald-600" aria-hidden />
                After Disaster
              </h3>
              <GuidanceList items={disaster.guidance.after} tone="after" />
            </article>
          </div>
        </section>

        <DisasterGuidanceMultimedia disasterId={disaster.id} disasterName={disaster.name} />

        <section className="dd-emergency dd-glass-panel dd-animate-in" aria-labelledby="dd-emergency">
          <Phone className="w-6 h-6 text-red-600 shrink-0" aria-hidden />
          <div>
            <h2 id="dd-emergency" className="dd-emergency__title">
              Emergency Contacts
            </h2>
            <p className="dd-emergency__text">
              National Emergency: <strong>15</strong> · Rescue: <strong>1122</strong> · Police: <strong>15</strong>
            </p>
          </div>
        </section>
      </div>
    </div>
  )
}
