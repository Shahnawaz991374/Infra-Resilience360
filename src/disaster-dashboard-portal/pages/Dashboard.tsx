import { ShieldAlert } from 'lucide-react'
import { DISASTER_DASHBOARD_DISASTERS } from '@/config/disasterDashboardCatalog'
import { DisasterCard } from '../components/DisasterCard'

export function Dashboard() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="text-center mb-8 sm:mb-12">
          <div className="flex justify-center mb-4">
            <div className="bg-blue-600 w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center shadow-lg">
              <ShieldAlert className="w-8 h-8 sm:w-10 sm:h-10 text-white" />
            </div>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-3">Disaster Dashboard</h1>
          <p className="text-gray-600 max-w-2xl mx-auto text-sm sm:text-base px-2">
            Comprehensive disaster information and safety guidance for Pakistan. Select a disaster type to
            learn about preparedness, response, and recovery measures.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
          {DISASTER_DASHBOARD_DISASTERS.map((disaster) => (
            <DisasterCard
              key={disaster.id}
              id={disaster.id}
              name={disaster.name}
              icon={disaster.icon}
              color={disaster.color}
            />
          ))}
        </div>

        <div className="mt-8 sm:mt-12 text-center">
          <p className="text-gray-500 text-sm">Stay informed. Stay prepared. Stay safe.</p>
        </div>
      </div>
    </div>
  )
}
