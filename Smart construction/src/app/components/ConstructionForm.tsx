import { Home } from 'lucide-react';

interface ConstructionFormProps {
  data: {
    constructionType: string;
    rooms: number;
    roomSize: { length: number; width: number };
    soil: string;
  };
  onChange: (data: Partial<ConstructionFormProps['data']>) => void;
}

export default function ConstructionForm({ data, onChange }: ConstructionFormProps) {
  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
          <Home className="w-6 h-6 text-green-600" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Construction Details</h2>
          <p className="text-gray-600">Specify your building requirements</p>
        </div>
      </div>

      <div className="space-y-5">
        {/* Construction Type */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Construction Type *
          </label>
          <select
            value={data.constructionType}
            onChange={(e) => onChange({ constructionType: e.target.value })}
            className="w-full px-4 py-3 rounded-lg border-2 border-gray-200 focus:border-indigo-500 focus:outline-none transition-colors bg-white"
          >
            <option value="">Select construction type</option>
            <option value="masonry_gader">Masonry with Gader/T-beam roof</option>
            <option value="masonry_confined">Masonry + Reinforced Columns (Confined)</option>
            <option value="mud_house">Mud house (Kacha)</option>
            <option value="rcc_frame">RCC frame structure (Basic rural)</option>
          </select>
        </div>

        {/* Number of Rooms */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Number of Rooms *
          </label>
          <input
            type="number"
            min="1"
            max="20"
            value={data.rooms}
            onChange={(e) => onChange({ rooms: parseInt(e.target.value) || 1 })}
            className="w-full px-4 py-3 rounded-lg border-2 border-gray-200 focus:border-indigo-500 focus:outline-none transition-colors"
          />
        </div>

        {/* Room Size */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Room Size (feet)
          </label>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-600 mb-1">Length (ft)</label>
              <input
                type="number"
                min="5"
                max="50"
                value={data.roomSize.length}
                onChange={(e) =>
                  onChange({
                    roomSize: { ...data.roomSize, length: parseInt(e.target.value) || 10 },
                  })
                }
                className="w-full px-4 py-2 rounded-lg border-2 border-gray-200 focus:border-indigo-500 focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">Width (ft)</label>
              <input
                type="number"
                min="5"
                max="50"
                value={data.roomSize.width}
                onChange={(e) =>
                  onChange({
                    roomSize: { ...data.roomSize, width: parseInt(e.target.value) || 12 },
                  })
                }
                className="w-full px-4 py-2 rounded-lg border-2 border-gray-200 focus:border-indigo-500 focus:outline-none transition-colors"
              />
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Default: 10×12 ft (120 sq ft per room)
          </p>
        </div>

        {/* Soil Type */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Soil Type *
          </label>
          <select
            value={data.soil}
            onChange={(e) => onChange({ soil: e.target.value })}
            className="w-full px-4 py-3 rounded-lg border-2 border-gray-200 focus:border-indigo-500 focus:outline-none transition-colors bg-white"
          >
            <option value="">Select soil type</option>
            <option value="sandy">Sandy - Light, loose soil</option>
            <option value="clay">Clay - Heavy, compact soil</option>
            <option value="rocky">Rocky - Hard, stable ground</option>
            <option value="mixed">Mixed - Combination of soil types</option>
          </select>
        </div>

        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <p className="text-sm text-green-800">
            <span className="font-semibold">💡 Tip:</span> Soil type affects foundation design and depth. 
            If unsure, consult a local engineer or perform a simple soil test.
          </p>
        </div>
      </div>
    </div>
  );
}
