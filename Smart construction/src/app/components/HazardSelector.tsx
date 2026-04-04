import { AlertTriangle, Waves, Flame, Sun, Wind, AlertCircle } from 'lucide-react';

interface HazardSelectorProps {
  selected: string[];
  onChange: (hazards: string[]) => void;
}

const hazards = [
  {
    id: 'earthquake',
    name: 'Earthquake',
    icon: AlertTriangle,
    description: 'Seismic activity and tremors',
    color: 'red',
  },
  {
    id: 'flood',
    name: 'Flood',
    icon: Waves,
    description: 'Water logging and inundation',
    color: 'blue',
  },
  {
    id: 'fire',
    name: 'Fire',
    icon: Flame,
    description: 'Fire hazards and risks',
    color: 'orange',
  },
  {
    id: 'heatwave',
    name: 'Heatwave',
    icon: Sun,
    description: 'Extreme heat conditions',
    color: 'yellow',
  },
  {
    id: 'wind',
    name: 'Wind/Storm',
    icon: Wind,
    description: 'Strong winds and storms',
    color: 'cyan',
  },
  {
    id: 'other',
    name: 'Other',
    icon: AlertCircle,
    description: 'Other natural hazards',
    color: 'gray',
  },
];

const colorClasses = {
  red: {
    bg: 'bg-red-50',
    border: 'border-red-300',
    selectedBg: 'bg-red-500',
    selectedBorder: 'border-red-500',
    icon: 'text-red-600',
    selectedIcon: 'text-white',
  },
  blue: {
    bg: 'bg-blue-50',
    border: 'border-blue-300',
    selectedBg: 'bg-blue-500',
    selectedBorder: 'border-blue-500',
    icon: 'text-blue-600',
    selectedIcon: 'text-white',
  },
  orange: {
    bg: 'bg-orange-50',
    border: 'border-orange-300',
    selectedBg: 'bg-orange-500',
    selectedBorder: 'border-orange-500',
    icon: 'text-orange-600',
    selectedIcon: 'text-white',
  },
  yellow: {
    bg: 'bg-amber-50',
    border: 'border-amber-300',
    selectedBg: 'bg-amber-500',
    selectedBorder: 'border-amber-500',
    icon: 'text-amber-600',
    selectedIcon: 'text-white',
  },
  cyan: {
    bg: 'bg-cyan-50',
    border: 'border-cyan-300',
    selectedBg: 'bg-cyan-500',
    selectedBorder: 'border-cyan-500',
    icon: 'text-cyan-600',
    selectedIcon: 'text-white',
  },
  gray: {
    bg: 'bg-gray-50',
    border: 'border-gray-300',
    selectedBg: 'bg-gray-500',
    selectedBorder: 'border-gray-500',
    icon: 'text-gray-600',
    selectedIcon: 'text-white',
  },
};

export default function HazardSelector({ selected, onChange }: HazardSelectorProps) {
  const toggleHazard = (hazardId: string) => {
    if (selected.includes(hazardId)) {
      onChange(selected.filter((id) => id !== hazardId));
    } else {
      onChange([...selected, hazardId]);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
          <AlertTriangle className="w-6 h-6 text-orange-600" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Potential Hazards</h2>
          <p className="text-gray-600">Select all hazards your location might face</p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4 mb-6">
        {hazards.map((hazard) => {
          const isSelected = selected.includes(hazard.id);
          const colors = colorClasses[hazard.color as keyof typeof colorClasses];
          const Icon = hazard.icon;

          return (
            <button
              key={hazard.id}
              onClick={() => toggleHazard(hazard.id)}
              className={`p-4 rounded-lg border-2 transition-all text-left ${
                isSelected
                  ? `${colors.selectedBg} ${colors.selectedBorder} shadow-lg`
                  : `${colors.bg} ${colors.border} hover:shadow-md`
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    isSelected ? 'bg-white/20' : 'bg-white'
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 ${isSelected ? colors.selectedIcon : colors.icon}`}
                  />
                </div>
                <div className="flex-1">
                  <h3
                    className={`font-semibold mb-1 ${
                      isSelected ? 'text-white' : 'text-gray-900'
                    }`}
                  >
                    {hazard.name}
                  </h3>
                  <p
                    className={`text-sm ${
                      isSelected ? 'text-white/90' : 'text-gray-600'
                    }`}
                  >
                    {hazard.description}
                  </p>
                </div>
                <div
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                    isSelected
                      ? 'bg-white border-white'
                      : `border-gray-300 ${colors.bg}`
                  }`}
                >
                  {isSelected && (
                    <div className={`w-3 h-3 rounded-full ${colors.selectedBg}`} />
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {selected.length === 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <p className="text-sm text-amber-800">
            <span className="font-semibold">⚠️ Note:</span> Please select at least one hazard to receive 
            specific resilience recommendations for your construction.
          </p>
        </div>
      )}

      {selected.length > 0 && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <p className="text-sm text-green-800">
            <span className="font-semibold">✅ Selected {selected.length} hazard{selected.length > 1 ? 's' : ''}:</span>{' '}
            You'll receive tailored resilience recommendations for{' '}
            {selected.map((id) => hazards.find((h) => h.id === id)?.name).join(', ')}.
          </p>
        </div>
      )}
    </div>
  );
}
