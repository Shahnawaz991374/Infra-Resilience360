import { ShieldAlert } from 'lucide-react'
import { DISASTER_DASHBOARD_DISASTERS } from '@/config/disasterDashboardCatalog'
import { DISASTER_DASHBOARD_BRAND } from '@/config/disasterDashboard'
import { DisasterCard } from '../components/DisasterCard'

export function Dashboard() {
  return (
    <div className="dd-page dd-page--dashboard">
      <div className="dd-page__bg" aria-hidden />
      <div className="dd-container">
        <header className="dd-hero dd-animate-in">
          <div className="dd-hero__panel">
            <div className="dd-hero__badge">
              <ShieldAlert className="w-6 h-6" aria-hidden />
              <span>NDMA Pakistan</span>
            </div>
            <h1 className="dd-hero__title">Disaster Dashboard</h1>
            <p className="dd-hero__lead">
              National hazard intelligence for preparedness, response, and recovery. Select a disaster to
              explore history, seasonal risk, safety guidance, and multimedia briefings from S3.
            </p>
          </div>
        </header>

        <div className="dd-hazard-grid">
          {DISASTER_DASHBOARD_DISASTERS.map((disaster, index) => (
            <div key={disaster.id} className="dd-animate-in" style={{ animationDelay: `${index * 45}ms` }}>
              <DisasterCard
                id={disaster.id}
                name={disaster.name}
                description={disaster.description}
                icon={disaster.icon}
                color={disaster.color}
              />
            </div>
          ))}
        </div>

        <p className="dd-footer-note">Stay informed. Stay prepared. Stay safe.</p>
      </div>
      <div
        className="dd-page__watermark"
        style={{ backgroundImage: `url(${DISASTER_DASHBOARD_BRAND.backgroundImageUrl})` }}
        aria-hidden
      />
    </div>
  )
}
