import { useParams, useNavigate } from 'react-router';
import { disasters } from '../data/disasters';
import { useState } from 'react';
import * as LucideIcons from 'lucide-react';
import { ArrowLeft, Calendar, Clock, ChevronDown, ChevronUp } from 'lucide-react';
import PortalBackground from '../components/PortalBackground';
import { DisasterGuidanceMedia } from '../components/DisasterGuidanceMedia';

type DisasterDetailTheme = {
  iconGradient: string;
  iconRing: string;
  cardTint: string;
  cardBorder: string;
  cardShadow: string;
  timelineLine: string;
  timelineDot: string;
  timelineYear: string;
  seasonalIcon: string;
  seasonalActive: string;
  seasonalInactive: string;
  guidanceButton: string;
  guidanceIcon: string;
  guidanceChevron: string;
};

const DETAIL_THEMES: Record<string, DisasterDetailTheme> = {
  flood: {
    iconGradient: 'from-sky-500 to-blue-600',
    iconRing: 'ring-blue-100',
    cardTint: 'from-sky-50/85 to-blue-100/70',
    cardBorder: 'border-blue-200/80',
    cardShadow: 'shadow-blue-200/65',
    timelineLine: 'border-blue-200',
    timelineDot: 'bg-blue-600',
    timelineYear: 'text-blue-700',
    seasonalIcon: 'text-blue-600',
    seasonalActive: 'bg-blue-500 text-white shadow-blue-300/60',
    seasonalInactive: 'bg-blue-50/60 text-blue-200',
    guidanceButton: 'hover:bg-blue-50/70',
    guidanceIcon: 'from-blue-500 to-indigo-600',
    guidanceChevron: 'text-blue-300'
  },
  earthquake: {
    iconGradient: 'from-orange-500 to-red-500',
    iconRing: 'ring-orange-100',
    cardTint: 'from-orange-50/85 to-red-100/65',
    cardBorder: 'border-orange-200/80',
    cardShadow: 'shadow-orange-200/60',
    timelineLine: 'border-orange-200',
    timelineDot: 'bg-orange-600',
    timelineYear: 'text-orange-700',
    seasonalIcon: 'text-orange-600',
    seasonalActive: 'bg-orange-500 text-white shadow-orange-300/60',
    seasonalInactive: 'bg-orange-50/60 text-orange-200',
    guidanceButton: 'hover:bg-orange-50/70',
    guidanceIcon: 'from-orange-500 to-red-500',
    guidanceChevron: 'text-orange-300'
  },
  'urban-fire': {
    iconGradient: 'from-red-500 to-rose-600',
    iconRing: 'ring-red-100',
    cardTint: 'from-red-50/85 to-rose-100/65',
    cardBorder: 'border-red-200/80',
    cardShadow: 'shadow-red-200/60',
    timelineLine: 'border-red-200',
    timelineDot: 'bg-red-600',
    timelineYear: 'text-red-700',
    seasonalIcon: 'text-red-600',
    seasonalActive: 'bg-red-500 text-white shadow-red-300/60',
    seasonalInactive: 'bg-red-50/60 text-red-200',
    guidanceButton: 'hover:bg-red-50/70',
    guidanceIcon: 'from-red-500 to-orange-500',
    guidanceChevron: 'text-red-300'
  },
  'crop-fire': {
    iconGradient: 'from-amber-500 to-orange-500',
    iconRing: 'ring-amber-100',
    cardTint: 'from-amber-50/85 to-orange-100/65',
    cardBorder: 'border-amber-200/80',
    cardShadow: 'shadow-amber-200/65',
    timelineLine: 'border-amber-200',
    timelineDot: 'bg-amber-600',
    timelineYear: 'text-amber-700',
    seasonalIcon: 'text-amber-600',
    seasonalActive: 'bg-amber-500 text-white shadow-amber-300/60',
    seasonalInactive: 'bg-amber-50/60 text-amber-200',
    guidanceButton: 'hover:bg-amber-50/70',
    guidanceIcon: 'from-amber-500 to-orange-500',
    guidanceChevron: 'text-amber-300'
  },
  heatwave: {
    iconGradient: 'from-yellow-400 to-orange-500',
    iconRing: 'ring-yellow-100',
    cardTint: 'from-yellow-50/85 to-orange-100/65',
    cardBorder: 'border-yellow-200/80',
    cardShadow: 'shadow-yellow-200/65',
    timelineLine: 'border-yellow-200',
    timelineDot: 'bg-yellow-500',
    timelineYear: 'text-yellow-700',
    seasonalIcon: 'text-yellow-600',
    seasonalActive: 'bg-yellow-500 text-white shadow-yellow-300/60',
    seasonalInactive: 'bg-yellow-50/60 text-yellow-200',
    guidanceButton: 'hover:bg-yellow-50/70',
    guidanceIcon: 'from-yellow-500 to-orange-500',
    guidanceChevron: 'text-yellow-300'
  },
  'load-shedding': {
    iconGradient: 'from-violet-500 to-indigo-600',
    iconRing: 'ring-violet-100',
    cardTint: 'from-violet-50/85 to-indigo-100/65',
    cardBorder: 'border-violet-200/80',
    cardShadow: 'shadow-violet-200/60',
    timelineLine: 'border-violet-200',
    timelineDot: 'bg-violet-600',
    timelineYear: 'text-violet-700',
    seasonalIcon: 'text-violet-600',
    seasonalActive: 'bg-violet-500 text-white shadow-violet-300/60',
    seasonalInactive: 'bg-violet-50/60 text-violet-200',
    guidanceButton: 'hover:bg-violet-50/70',
    guidanceIcon: 'from-violet-500 to-indigo-600',
    guidanceChevron: 'text-violet-300'
  },
  'storm-cyclone': {
    iconGradient: 'from-indigo-500 to-blue-600',
    iconRing: 'ring-indigo-100',
    cardTint: 'from-indigo-50/85 to-blue-100/70',
    cardBorder: 'border-indigo-200/80',
    cardShadow: 'shadow-indigo-200/60',
    timelineLine: 'border-indigo-200',
    timelineDot: 'bg-indigo-600',
    timelineYear: 'text-indigo-700',
    seasonalIcon: 'text-indigo-600',
    seasonalActive: 'bg-indigo-500 text-white shadow-indigo-300/60',
    seasonalInactive: 'bg-indigo-50/60 text-indigo-200',
    guidanceButton: 'hover:bg-indigo-50/70',
    guidanceIcon: 'from-indigo-500 to-blue-600',
    guidanceChevron: 'text-indigo-300'
  },
  landslide: {
    iconGradient: 'from-amber-700 to-stone-600',
    iconRing: 'ring-amber-100',
    cardTint: 'from-amber-50/85 to-stone-100/65',
    cardBorder: 'border-amber-200/80',
    cardShadow: 'shadow-amber-200/60',
    timelineLine: 'border-amber-200',
    timelineDot: 'bg-amber-700',
    timelineYear: 'text-amber-800',
    seasonalIcon: 'text-amber-700',
    seasonalActive: 'bg-amber-700 text-white shadow-amber-300/60',
    seasonalInactive: 'bg-amber-50/60 text-amber-200',
    guidanceButton: 'hover:bg-amber-50/70',
    guidanceIcon: 'from-amber-700 to-stone-600',
    guidanceChevron: 'text-amber-300'
  },
  'cold-wave': {
    iconGradient: 'from-cyan-500 to-blue-600',
    iconRing: 'ring-cyan-100',
    cardTint: 'from-cyan-50/85 to-blue-100/65',
    cardBorder: 'border-cyan-200/80',
    cardShadow: 'shadow-cyan-200/60',
    timelineLine: 'border-cyan-200',
    timelineDot: 'bg-cyan-600',
    timelineYear: 'text-cyan-700',
    seasonalIcon: 'text-cyan-600',
    seasonalActive: 'bg-cyan-500 text-white shadow-cyan-300/60',
    seasonalInactive: 'bg-cyan-50/60 text-cyan-200',
    guidanceButton: 'hover:bg-cyan-50/70',
    guidanceIcon: 'from-cyan-500 to-blue-600',
    guidanceChevron: 'text-cyan-300'
  },
  smog: {
    iconGradient: 'from-slate-500 to-gray-600',
    iconRing: 'ring-slate-100',
    cardTint: 'from-slate-50/85 to-gray-100/65',
    cardBorder: 'border-slate-200/80',
    cardShadow: 'shadow-slate-200/60',
    timelineLine: 'border-slate-200',
    timelineDot: 'bg-slate-600',
    timelineYear: 'text-slate-700',
    seasonalIcon: 'text-slate-600',
    seasonalActive: 'bg-slate-500 text-white shadow-slate-300/60',
    seasonalInactive: 'bg-slate-100 text-slate-300',
    guidanceButton: 'hover:bg-slate-50/70',
    guidanceIcon: 'from-slate-500 to-gray-600',
    guidanceChevron: 'text-slate-300'
  }
};

const DASHBOARD_BACK_BUTTON_CLASS =
  'inline-flex items-center gap-2 rounded-xl px-4 py-2 font-semibold text-white bg-gradient-to-b from-indigo-400 via-blue-500 to-cyan-600 border border-cyan-300/75 transition-all duration-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_0_rgb(8,98,146),0_10px_20px_rgba(8,98,146,0.35)] hover:-translate-y-[2px] hover:from-indigo-300 hover:via-blue-400 hover:to-cyan-500 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_5px_0_rgb(8,98,146),0_14px_24px_rgba(8,98,146,0.42)] active:translate-y-[1px] active:scale-[0.99]';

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
            className={DASHBOARD_BACK_BUTTON_CLASS}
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
  const theme = DETAIL_THEMES[disaster.id] ?? DETAIL_THEMES.flood;

  return (
    <PortalBackground>
    <div className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back Button */}
        <button
          onClick={() => navigate('/')}
          className={`${DASHBOARD_BACK_BUTTON_CLASS} mb-6`}
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back to Dashboard</span>
        </button>

        {/* Header */}
        <div className={`rounded-2xl border ${theme.cardBorder} bg-gradient-to-br ${theme.cardTint} shadow-lg ${theme.cardShadow} backdrop-blur-md p-8 mb-6 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl`}>
          <div className="flex items-start gap-6">
            <div className={`bg-gradient-to-br ${theme.iconGradient} ring-4 ${theme.iconRing} w-20 h-20 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-md`}>
              <IconComponent className="w-10 h-10 text-white" />
            </div>
            <div className="flex-1">
              <h1 className="text-slate-900 mb-3 font-bold">{disaster.name}</h1>
              <p className="text-slate-700 leading-relaxed">
                {disaster.description}
              </p>
            </div>
          </div>
        </div>

        {/* Timeline Section */}
        <div className={`rounded-2xl border ${theme.cardBorder} bg-gradient-to-br ${theme.cardTint} shadow-lg ${theme.cardShadow} backdrop-blur-md p-8 mb-6 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl`}>
          <div className="flex items-center gap-3 mb-6">
            <Clock className={`w-6 h-6 ${theme.timelineYear}`} />
            <h2 className="text-slate-900">Pakistan History</h2>
          </div>
          <div className="space-y-4">
            {disaster.timeline.map((event, index) => (
              <div key={index} className={`flex items-center gap-4 pl-4 border-l-2 ${theme.timelineLine}`}>
                <div className={`w-3 h-3 ${theme.timelineDot} rounded-full shadow-sm -ml-[25px]`}></div>
                <div className="flex-1 py-2">
                  <div className="flex items-baseline gap-3">
                    <span className={`${theme.timelineYear} font-mono`}>{event.year}</span>
                    <span className="text-slate-500">→</span>
                    <span className="text-slate-700">{event.duration}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Seasonal Period Section */}
        <div className={`rounded-2xl border ${theme.cardBorder} bg-gradient-to-br ${theme.cardTint} shadow-lg ${theme.cardShadow} backdrop-blur-md p-8 mb-6 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl`}>
          <div className="flex items-center gap-3 mb-6">
            <Calendar className={`w-6 h-6 ${theme.seasonalIcon}`} />
            <h2 className="text-slate-900">Seasonal Period</h2>
          </div>
          <p className="text-slate-700 mb-6">{disaster.seasonalPeriod}</p>
          
          {/* Month Calendar Strip */}
          <div className="grid grid-cols-12 gap-2">
            {monthNames.map((month, index) => {
              const isActive = disaster.seasonalMonths.includes(index);
              return (
                <div
                  key={month}
                  className={`text-center py-3 rounded-lg transition-all ${
                    isActive
                      ? `${theme.seasonalActive} shadow-md scale-105`
                      : `${theme.seasonalInactive}`
                  }`}
                >
                  <div className="text-xs font-medium">{month}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Guidance Section */}
        <DisasterGuidanceMedia disasterId={disaster.id} disasterName={disaster.name} />

        <div className={`rounded-2xl border ${theme.cardBorder} bg-gradient-to-br ${theme.cardTint} shadow-lg ${theme.cardShadow} backdrop-blur-md overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl`}>
          <button
            onClick={() => setShowGuidance(!showGuidance)}
            className={`w-full px-8 py-6 flex items-center justify-between ${theme.guidanceButton} transition-colors`}
          >
            <div className="flex items-center gap-3">
              <div className={`bg-gradient-to-br ${theme.guidanceIcon} w-10 h-10 rounded-xl flex items-center justify-center shadow-md`}>
                <LucideIcons.BookOpen className="w-5 h-5 text-white" />
              </div>
              <h2 className="text-slate-900">View Guidance</h2>
            </div>
            {showGuidance ? (
              <ChevronUp className={`w-6 h-6 ${theme.guidanceChevron}`} />
            ) : (
              <ChevronDown className={`w-6 h-6 ${theme.guidanceChevron}`} />
            )}
          </button>

          {showGuidance && (
            <div className="px-8 pb-8 space-y-6">
              {/* Before Disaster */}
              <div className="border-t pt-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className={`bg-white/80 border ${theme.cardBorder} p-2 rounded-lg`}> 
                    <LucideIcons.Shield className={`w-5 h-5 ${theme.timelineYear}`} />
                  </div>
                  <h3 className="text-slate-900">Before Disaster (Preparedness)</h3>
                </div>
                <ul className="space-y-3">
                  {disaster.guidance.before.map((item, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <div className={`w-2 h-2 ${theme.timelineDot} rounded-full mt-2 flex-shrink-0`}></div>
                      <span className="text-slate-700">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* During Disaster */}
              <div className="border-t pt-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="bg-red-100/90 border border-red-200 p-2 rounded-lg">
                    <LucideIcons.AlertTriangle className="w-5 h-5 text-red-600" />
                  </div>
                  <h3 className="text-slate-900">During Disaster</h3>
                </div>
                <ul className="space-y-3">
                  {disaster.guidance.during.map((item, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <div className="w-2 h-2 bg-red-600 rounded-full mt-2 flex-shrink-0"></div>
                      <span className="text-slate-700">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* After Disaster */}
              <div className="border-t pt-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="bg-green-100/90 border border-green-200 p-2 rounded-lg">
                    <LucideIcons.CheckCircle className="w-5 h-5 text-green-600" />
                  </div>
                  <h3 className="text-slate-900">After Disaster</h3>
                </div>
                <ul className="space-y-3">
                  {disaster.guidance.after.map((item, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <div className="w-2 h-2 bg-green-600 rounded-full mt-2 flex-shrink-0"></div>
                      <span className="text-slate-700">{item}</span>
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
