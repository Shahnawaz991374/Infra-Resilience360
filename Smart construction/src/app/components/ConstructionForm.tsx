import { useEffect } from 'react';
import { Home, Plus, Trash2 } from 'lucide-react';
import type { OpeningInput } from '../utils/calculator';

interface ConstructionFormProps {
  data: {
    constructionType: string;
    rooms: number;
    roomSize: { length: number; width: number };
    wallHeightFt?: number;
    wallThicknessIn?: number;
    doors?: OpeningInput[];
    windows?: OpeningInput[];
    openingDefaultsLocked?: boolean;
    soil: string;
  };
  onChange: (data: Partial<ConstructionFormProps['data']>) => void;
}

const createId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const buildSuggestedOpenings = (rooms: number, roomSize: { length: number; width: number }) => {
  const safeRooms = Math.max(1, rooms || 1);
  const roomArea = Math.max(1, roomSize.length * roomSize.width);
  const windowsPerRoom = roomArea <= 140 ? 1 : 2;

  const doors: OpeningInput[] = [
    { id: createId('door-main'), label: 'Main Door', widthFt: 3.5, heightFt: 7, count: 1 },
    { id: createId('door-room'), label: 'Room Door', widthFt: 3, heightFt: 7, count: safeRooms },
  ];

  const windows: OpeningInput[] = [
    {
      id: createId('window-standard'),
      label: 'Standard Window',
      widthFt: 4,
      heightFt: 4,
      count: safeRooms * windowsPerRoom,
    },
  ];

  return { doors, windows };
};

export default function ConstructionForm({ data, onChange }: ConstructionFormProps) {
  useEffect(() => {
    if (data.doors && data.windows) {
      return;
    }

    const suggested = buildSuggestedOpenings(data.rooms, data.roomSize);
    onChange({
      wallHeightFt: data.wallHeightFt ?? 10,
      wallThicknessIn: data.wallThicknessIn ?? 9,
      doors: data.doors ?? suggested.doors,
      windows: data.windows ?? suggested.windows,
    });
  }, [data.doors, data.roomSize, data.rooms, data.wallHeightFt, data.wallThicknessIn, data.windows, onChange]);

  const updateOpening = (
    openingType: 'doors' | 'windows',
    openingId: string,
    field: keyof OpeningInput,
    value: string,
  ) => {
    const list = data[openingType] ?? [];
    const updated = list.map((item) => {
      if (item.id !== openingId) return item;
      if (field === 'label') {
        return { ...item, label: value };
      }
      return { ...item, [field]: Number(value) || 0 };
    });

    onChange({ [openingType]: updated, openingDefaultsLocked: true });
  };

  const addOpening = (openingType: 'doors' | 'windows') => {
    const current = data[openingType] ?? [];
    const template: OpeningInput =
      openingType === 'doors'
        ? { id: createId('door'), label: `Door ${current.length + 1}`, widthFt: 3, heightFt: 7, count: 1 }
        : { id: createId('window'), label: `Window ${current.length + 1}`, widthFt: 4, heightFt: 4, count: 1 };

    onChange({ [openingType]: [...current, template], openingDefaultsLocked: true });
  };

  const removeOpening = (openingType: 'doors' | 'windows', openingId: string) => {
    const current = data[openingType] ?? [];
    onChange({
      [openingType]: current.filter((item) => item.id !== openingId),
      openingDefaultsLocked: true,
    });
  };

  const resetSuggestedOpenings = () => {
    const suggested = buildSuggestedOpenings(data.rooms, data.roomSize);
    onChange({
      doors: suggested.doors,
      windows: suggested.windows,
      openingDefaultsLocked: false,
    });
  };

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

        {/* Wall Geometry */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Wall Geometry
          </label>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-600 mb-1">Wall Height (ft)</label>
              <input
                type="number"
                min="8"
                max="15"
                step="0.5"
                value={data.wallHeightFt ?? 10}
                onChange={(e) => onChange({ wallHeightFt: parseFloat(e.target.value) || 10 })}
                className="w-full px-4 py-2 rounded-lg border-2 border-gray-200 focus:border-indigo-500 focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">Wall Thickness (in)</label>
              <input
                type="number"
                min="4.5"
                max="13.5"
                step="0.5"
                value={data.wallThicknessIn ?? 9}
                onChange={(e) => onChange({ wallThicknessIn: parseFloat(e.target.value) || 9 })}
                className="w-full px-4 py-2 rounded-lg border-2 border-gray-200 focus:border-indigo-500 focus:outline-none transition-colors"
              />
            </div>
          </div>
        </div>

        {/* Openings */}
        <div className="rounded-lg border border-gray-200 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-800">Openings (Doors & Windows)</h3>
            <button
              type="button"
              onClick={resetSuggestedOpenings}
              className="text-xs px-3 py-1 rounded-md border border-indigo-200 text-indigo-700 hover:bg-indigo-50"
            >
              Reset Suggested
            </button>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Doors</p>
              <button
                type="button"
                onClick={() => addOpening('doors')}
                className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border border-gray-300 hover:bg-gray-50"
              >
                <Plus className="w-3 h-3" /> Add Door
              </button>
            </div>
            {(data.doors ?? []).map((door) => (
              <div key={door.id} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-4">
                  <label className="block text-xs text-gray-600 mb-1">Label</label>
                  <input
                    type="text"
                    value={door.label}
                    onChange={(e) => updateOpening('doors', door.id, 'label', e.target.value)}
                    className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs text-gray-600 mb-1">W (ft)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.1"
                    value={door.widthFt}
                    onChange={(e) => updateOpening('doors', door.id, 'widthFt', e.target.value)}
                    className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs text-gray-600 mb-1">H (ft)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.1"
                    value={door.heightFt}
                    onChange={(e) => updateOpening('doors', door.id, 'heightFt', e.target.value)}
                    className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs text-gray-600 mb-1">Count</label>
                  <input
                    type="number"
                    min="0"
                    value={door.count}
                    onChange={(e) => updateOpening('doors', door.id, 'count', e.target.value)}
                    className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <button
                    type="button"
                    onClick={() => removeOpening('doors', door.id)}
                    className="w-full inline-flex items-center justify-center gap-1 px-2 py-2 rounded-md border border-red-200 text-red-700 hover:bg-red-50 text-xs"
                  >
                    <Trash2 className="w-3 h-3" /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Windows</p>
              <button
                type="button"
                onClick={() => addOpening('windows')}
                className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border border-gray-300 hover:bg-gray-50"
              >
                <Plus className="w-3 h-3" /> Add Window
              </button>
            </div>
            {(data.windows ?? []).map((windowItem) => (
              <div key={windowItem.id} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-4">
                  <label className="block text-xs text-gray-600 mb-1">Label</label>
                  <input
                    type="text"
                    value={windowItem.label}
                    onChange={(e) => updateOpening('windows', windowItem.id, 'label', e.target.value)}
                    className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs text-gray-600 mb-1">W (ft)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.1"
                    value={windowItem.widthFt}
                    onChange={(e) => updateOpening('windows', windowItem.id, 'widthFt', e.target.value)}
                    className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs text-gray-600 mb-1">H (ft)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.1"
                    value={windowItem.heightFt}
                    onChange={(e) => updateOpening('windows', windowItem.id, 'heightFt', e.target.value)}
                    className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs text-gray-600 mb-1">Count</label>
                  <input
                    type="number"
                    min="0"
                    value={windowItem.count}
                    onChange={(e) => updateOpening('windows', windowItem.id, 'count', e.target.value)}
                    className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <button
                    type="button"
                    onClick={() => removeOpening('windows', windowItem.id)}
                    className="w-full inline-flex items-center justify-center gap-1 px-2 py-2 rounded-md border border-red-200 text-red-700 hover:bg-red-50 text-xs"
                  >
                    <Trash2 className="w-3 h-3" /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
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
