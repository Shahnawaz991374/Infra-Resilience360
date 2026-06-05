import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  Phone,
  Shield,
} from 'lucide-react'
import { DISASTER_DASHBOARD_DISASTERS } from '@/config/disasterDashboardCatalog'
import { DisasterGuidanceMultimedia } from '../components/DisasterGuidanceMultimedia'
import { resolveLucideIcon } from '../utils/lucideIcon'

const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function DisasterDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [showGuidance, setShowGuidance] = useState(false)

  const disaster = DISASTER_DASHBOARD_DISASTERS.find((d) => d.id === id)

  if (!disaster) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="text-center">
          <h2 className="text-gray-900 mb-2 font-semibold">Disaster Not Found</h2>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-blue-600 hover:text-blue-700"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    )
  }

  const IconComponent = resolveLucideIcon(disaster.icon)

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6 transition-colors min-h-[44px]"
        >
          <ArrowLeft className="w-5 h-5 shrink-0" />
          <span>Back to Dashboard</span>
        </button>

        <div className="bg-white rounded-2xl shadow-lg p-6 sm:p-8 mb-6">
          <div className="flex items-start gap-6">
            <div
              className={`${disaster.color} w-16 h-16 sm:w-20 sm:h-20 rounded-xl flex items-center justify-center flex-shrink-0 shadow-md`}
            >
              <IconComponent className="w-8 h-8 sm:w-10 sm:h-10 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 mb-3">{disaster.name}</h1>
              <p className="text-gray-600 leading-relaxed text-sm sm:text-base">{disaster.description}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-lg p-6 sm:p-8 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <Clock className="w-6 h-6 text-blue-600 shrink-0" />
            <h2 className="text-lg sm:text-xl font-bold text-gray-900">Pakistan History</h2>
          </div>
          <div className="space-y-4">
            {disaster.timeline.map((event, index) => (
              <div key={index} className="flex items-center gap-4 pl-4 border-l-2 border-blue-200">
                <div className="w-3 h-3 bg-blue-600 rounded-full -ml-[25px] shrink-0" />
                <div className="flex-1 py-2">
                  <div className="flex flex-wrap items-baseline gap-2 sm:gap-3">
                    <span className="text-blue-600 font-mono">{event.year}</span>
                    <span className="text-gray-600">→</span>
                    <span className="text-gray-700">{event.duration}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-lg p-6 sm:p-8 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <Calendar className="w-6 h-6 text-green-600 shrink-0" />
            <h2 className="text-lg sm:text-xl font-bold text-gray-900">Seasonal Period</h2>
          </div>
          <p className="text-gray-700 mb-6 text-sm sm:text-base">{disaster.seasonalPeriod}</p>
          <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5 sm:gap-2">
            {monthNames.map((month, index) => {
              const isActive = disaster.seasonalMonths.includes(index)
              return (
                <div
                  key={month}
                  className={`text-center py-2 sm:py-3 rounded-lg transition-all ${
                    isActive ? 'bg-green-500 text-white shadow-md scale-105' : 'bg-gray-100 text-gray-400'
                  }`}
                >
                  <div className="text-[10px] sm:text-xs font-medium">{month}</div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
          <button
            type="button"
            onClick={() => setShowGuidance(!showGuidance)}
            className="w-full px-6 sm:px-8 py-5 sm:py-6 flex items-center justify-between hover:bg-gray-50 transition-colors min-h-[44px]"
          >
            <div className="flex items-center gap-3">
              <div className="bg-purple-600 w-10 h-10 rounded-lg flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5 text-white" />
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-gray-900">View Guidance</h2>
            </div>
            {showGuidance ? (
              <ChevronUp className="w-6 h-6 text-gray-400 shrink-0" />
            ) : (
              <ChevronDown className="w-6 h-6 text-gray-400 shrink-0" />
            )}
          </button>

          {showGuidance && (
            <div className="px-6 sm:px-8 pb-6 sm:pb-8 space-y-6">
              <div className="border-t pt-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="bg-blue-100 p-2 rounded-lg shrink-0">
                    <Shield className="w-5 h-5 text-blue-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Before Disaster (Preparedness)</h3>
                </div>
                <ul className="space-y-3">
                  {disaster.guidance.before.map((item, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <div className="w-2 h-2 bg-blue-600 rounded-full mt-2 flex-shrink-0" />
                      <span className="text-gray-700 text-sm sm:text-base">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t pt-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="bg-red-100 p-2 rounded-lg shrink-0">
                    <AlertTriangle className="w-5 h-5 text-red-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">During Disaster</h3>
                </div>
                <ul className="space-y-3">
                  {disaster.guidance.during.map((item, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <div className="w-2 h-2 bg-red-600 rounded-full mt-2 flex-shrink-0" />
                      <span className="text-gray-700 text-sm sm:text-base">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t pt-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="bg-green-100 p-2 rounded-lg shrink-0">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">After Disaster</h3>
                </div>
                <ul className="space-y-3">
                  {disaster.guidance.after.map((item, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <div className="w-2 h-2 bg-green-600 rounded-full mt-2 flex-shrink-0" />
                      <span className="text-gray-700 text-sm sm:text-base">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <DisasterGuidanceMultimedia disasterId={disaster.id} disasterName={disaster.name} />
            </div>
          )}
        </div>

        <div className="mt-6 bg-red-50 border border-red-200 rounded-xl p-4 sm:p-6">
          <div className="flex items-start gap-3">
            <Phone className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
            <div>
              <h4 className="text-red-900 mb-1 font-semibold">Emergency Contacts</h4>
              <p className="text-red-700 text-sm">
                National Emergency: <strong>15</strong> | Rescue Services: <strong>1122</strong> | Police:{' '}
                <strong>15</strong>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
