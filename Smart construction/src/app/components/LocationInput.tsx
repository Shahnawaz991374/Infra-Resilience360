import { MapPin } from 'lucide-react';

interface LocationInputProps {
  data: {
    country: string;
    province: string;
    district: string;
  };
  onChange: (data: { country: string; province: string; district: string }) => void;
}

export default function LocationInput({ data, onChange }: LocationInputProps) {
  const handleChange = (field: string, value: string) => {
    onChange({ ...data, [field]: value });
  };

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
          <MapPin className="w-6 h-6 text-blue-600" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Location Information</h2>
          <p className="text-gray-600">Enter your construction site location</p>
        </div>
      </div>

      <div className="space-y-5">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Country *
          </label>
          <input
            type="text"
            value={data.country}
            onChange={(e) => handleChange('country', e.target.value)}
            placeholder="e.g., Pakistan, India, Bangladesh"
            className="w-full px-4 py-3 rounded-lg border-2 border-gray-200 focus:border-indigo-500 focus:outline-none transition-colors"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Province/State *
          </label>
          <input
            type="text"
            value={data.province}
            onChange={(e) => handleChange('province', e.target.value)}
            placeholder="e.g., Punjab, Sindh, KPK"
            className="w-full px-4 py-3 rounded-lg border-2 border-gray-200 focus:border-indigo-500 focus:outline-none transition-colors"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            District (Optional)
          </label>
          <input
            type="text"
            value={data.district}
            onChange={(e) => handleChange('district', e.target.value)}
            placeholder="e.g., Lahore, Karachi"
            className="w-full px-4 py-3 rounded-lg border-2 border-gray-200 focus:border-indigo-500 focus:outline-none transition-colors"
          />
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <p className="text-sm text-blue-800">
            <span className="font-semibold">💡 Note:</span> Location helps us provide seismic zone information, 
            flood risk assessment, and local soil type recommendations.
          </p>
        </div>
      </div>
    </div>
  );
}
