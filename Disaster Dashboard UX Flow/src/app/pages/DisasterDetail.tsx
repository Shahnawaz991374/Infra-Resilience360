import { useParams, useNavigate } from 'react-router';
import { disasters } from '../data/disasters';
import { useState } from 'react';
import * as LucideIcons from 'lucide-react';
import { ArrowLeft, Calendar, Clock, ChevronDown, ChevronUp } from 'lucide-react';
import PortalBackground from '../components/PortalBackground';

export default function DisasterDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [showGuidance, setShowGuidance] = useState(false);

  const disaster = disasters.find(d => d.id === id);

  if (!disaster) {
    return (
      <PortalBackground>
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-gray-900 mb-2">Disaster Not Found</h2>
          <button 
            onClick={() => navigate('/')}
            className="text-blue-600 hover:text-blue-700"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
      </PortalBackground>
    );
  }

  // Get the icon component dynamically
  const IconComponent = (LucideIcons as any)[
    disaster.icon.split('-').map((word, index) => 
      index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join('')
  ] || LucideIcons.AlertTriangle;

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  return (
    <PortalBackground>
    <div className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back Button */}
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back to Dashboard</span>
        </button>

        {/* Header */}
        <div className="bg-white rounded-2xl shadow-lg p-8 mb-6">
          <div className="flex items-start gap-6">
            <div className={`${disaster.color} w-20 h-20 rounded-xl flex items-center justify-center flex-shrink-0 shadow-md`}>
              <IconComponent className="w-10 h-10 text-white" />
            </div>
            <div className="flex-1">
              <h1 className="text-gray-900 mb-3">{disaster.name}</h1>
              <p className="text-gray-600 leading-relaxed">
                {disaster.description}
              </p>
            </div>
          </div>
        </div>

        {/* Timeline Section */}
        <div className="bg-white rounded-2xl shadow-lg p-8 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <Clock className="w-6 h-6 text-blue-600" />
            <h2 className="text-gray-900">Pakistan History</h2>
          </div>
          <div className="space-y-4">
            {disaster.timeline.map((event, index) => (
              <div key={index} className="flex items-center gap-4 pl-4 border-l-2 border-blue-200">
                <div className="w-3 h-3 bg-blue-600 rounded-full -ml-[25px]"></div>
                <div className="flex-1 py-2">
                  <div className="flex items-baseline gap-3">
                    <span className="text-blue-600 font-mono">{event.year}</span>
                    <span className="text-gray-600">→</span>
                    <span className="text-gray-700">{event.duration}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Seasonal Period Section */}
        <div className="bg-white rounded-2xl shadow-lg p-8 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <Calendar className="w-6 h-6 text-green-600" />
            <h2 className="text-gray-900">Seasonal Period</h2>
          </div>
          <p className="text-gray-700 mb-6">{disaster.seasonalPeriod}</p>
          
          {/* Month Calendar Strip */}
          <div className="grid grid-cols-12 gap-2">
            {monthNames.map((month, index) => {
              const isActive = disaster.seasonalMonths.includes(index);
              return (
                <div
                  key={month}
                  className={`text-center py-3 rounded-lg transition-all ${
                    isActive
                      ? 'bg-green-500 text-white shadow-md scale-105'
                      : 'bg-gray-100 text-gray-400'
                  }`}
                >
                  <div className="text-xs font-medium">{month}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Guidance Section */}
        <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
          <button
            onClick={() => setShowGuidance(!showGuidance)}
            className="w-full px-8 py-6 flex items-center justify-between hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="bg-purple-600 w-10 h-10 rounded-lg flex items-center justify-center">
                <LucideIcons.BookOpen className="w-5 h-5 text-white" />
              </div>
              <h2 className="text-gray-900">View Guidance</h2>
            </div>
            {showGuidance ? (
              <ChevronUp className="w-6 h-6 text-gray-400" />
            ) : (
              <ChevronDown className="w-6 h-6 text-gray-400" />
            )}
          </button>

          {showGuidance && (
            <div className="px-8 pb-8 space-y-6">
              {/* Before Disaster */}
              <div className="border-t pt-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="bg-blue-100 p-2 rounded-lg">
                    <LucideIcons.Shield className="w-5 h-5 text-blue-600" />
                  </div>
                  <h3 className="text-gray-900">Before Disaster (Preparedness)</h3>
                </div>
                <ul className="space-y-3">
                  {disaster.guidance.before.map((item, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <div className="w-2 h-2 bg-blue-600 rounded-full mt-2 flex-shrink-0"></div>
                      <span className="text-gray-700">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* During Disaster */}
              <div className="border-t pt-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="bg-red-100 p-2 rounded-lg">
                    <LucideIcons.AlertTriangle className="w-5 h-5 text-red-600" />
                  </div>
                  <h3 className="text-gray-900">During Disaster</h3>
                </div>
                <ul className="space-y-3">
                  {disaster.guidance.during.map((item, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <div className="w-2 h-2 bg-red-600 rounded-full mt-2 flex-shrink-0"></div>
                      <span className="text-gray-700">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* After Disaster */}
              <div className="border-t pt-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="bg-green-100 p-2 rounded-lg">
                    <LucideIcons.CheckCircle className="w-5 h-5 text-green-600" />
                  </div>
                  <h3 className="text-gray-900">After Disaster</h3>
                </div>
                <ul className="space-y-3">
                  {disaster.guidance.after.map((item, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <div className="w-2 h-2 bg-green-600 rounded-full mt-2 flex-shrink-0"></div>
                      <span className="text-gray-700">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Emergency Note */}
        <div className="mt-6 bg-red-50 border border-red-200 rounded-xl p-6">
          <div className="flex items-start gap-3">
            <LucideIcons.Phone className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
            <div>
              <h4 className="text-red-900 mb-1">Emergency Contacts</h4>
              <p className="text-red-700 text-sm">
                National Emergency: <strong>15</strong> | 
                Rescue Services: <strong>1122</strong> | 
                Police: <strong>15</strong>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
    </PortalBackground>
  );
}
