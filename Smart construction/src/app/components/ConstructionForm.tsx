import { useEffect } from 'react';
import { Home, Plus, Trash2 } from 'lucide-react';
import type { BoundaryWallConfig, OpeningInput, RoomTemplateInput } from '../utils/calculator';

interface ConstructionFormProps {
  data: {
    constructionType: string;
    rooms: number;
    roomSize: { length: number; width: number };
    totalPlotAreaSqFt?: number;
    totalRooms?: number;
    roomTemplates?: RoomTemplateInput[];
    wallHeightFt?: number;
    wallThicknessIn?: number;
    doors?: OpeningInput[];
    windows?: OpeningInput[];
    openingDefaultsLocked?: boolean;
    boundaryWall?: BoundaryWallConfig;
    soil: string;
  };
  onChange: (data: Partial<ConstructionFormProps['data']>) => void;
}

const createId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const suggestRoomTemplates = (totalRooms: number): RoomTemplateInput[] => {
  const rooms = Math.max(1, totalRooms || 1);
  const kitchenCount = rooms >= 2 ? 1 : 0;
  const bathroomCount = rooms >= 2 ? 1 : 0;
  const loungeCount = rooms >= 4 ? 1 : 0;
  const mainCount = Math.max(1, rooms - kitchenCount - bathroomCount - loungeCount);

  const templates: RoomTemplateInput[] = [
    { id: createId('room-main'), roomType: 'Main Room', lengthFt: 10, widthFt: 12, count: mainCount },
  ];

  if (kitchenCount > 0) {
    templates.push({ id: createId('room-kitchen'), roomType: 'Kitchen', lengthFt: 8, widthFt: 10, count: kitchenCount });
  }
  if (bathroomCount > 0) {
    templates.push({ id: createId('room-bathroom'), roomType: 'Bathroom', lengthFt: 5, widthFt: 7, count: bathroomCount });
  }
  if (loungeCount > 0) {
    templates.push({ id: createId('room-lounge'), roomType: 'Lounge', lengthFt: 12, widthFt: 14, count: loungeCount });
  }

  return templates;
};

const suggestBoundaryFromPlot = (plotAreaSqFt: number): BoundaryWallConfig => {
  const area = Math.max(400, Number(plotAreaSqFt) || 1200);
  const ratio = 1.2;
  const width = Math.sqrt(area / ratio);
  const length = ratio * width;

  return {
    enabled: false,
    plotLengthFt: Math.round(length),
    plotWidthFt: Math.round(width),
    heightFt: 7,
    thicknessIn: 9,
    foundationDepthFt: 3,
    materialType: 'masonry',
    gateWidthFt: 10,
    gateHeightFt: 7,
  };
};

const suggestOpenings = (totalRooms: number): { doors: OpeningInput[]; windows: OpeningInput[] } => {
  const rooms = Math.max(1, totalRooms || 1);
  return {
    doors: [
      { id: createId('door-main'), label: 'Main Door', widthFt: 3.5, heightFt: 7, count: 1 },
      { id: createId('door-room'), label: 'Room Door', widthFt: 3, heightFt: 7, count: rooms },
    ],
    windows: [
      { id: createId('window-standard'), label: 'Standard Window', widthFt: 4, heightFt: 4, count: Math.max(2, rooms * 2) },
    ],
  };
};

export default function ConstructionForm({ data, onChange }: ConstructionFormProps) {
  useEffect(() => {
    const totalRooms = Math.max(1, Number(data.totalRooms ?? data.rooms) || 1);
    const updates: Partial<ConstructionFormProps['data']> = {};

    if (!data.totalPlotAreaSqFt) {
      updates.totalPlotAreaSqFt = 1200;
    }

    if (!data.totalRooms) {
      updates.totalRooms = totalRooms;
      updates.rooms = totalRooms;
    }

    if (!data.roomTemplates || data.roomTemplates.length === 0) {
      updates.roomTemplates = suggestRoomTemplates(totalRooms);
    }

    if (!data.boundaryWall) {
      updates.boundaryWall = suggestBoundaryFromPlot(updates.totalPlotAreaSqFt ?? data.totalPlotAreaSqFt ?? 1200);
    }

    if (!data.doors || !data.windows) {
      const openingDefaults = suggestOpenings(totalRooms);
      updates.doors = data.doors ?? openingDefaults.doors;
      updates.windows = data.windows ?? openingDefaults.windows;
    }

    if (Object.keys(updates).length > 0) {
      onChange(updates);
    }
  }, [data.totalPlotAreaSqFt, data.totalRooms, data.rooms, data.roomTemplates, data.boundaryWall, data.doors, data.windows, onChange]);

  const updateRoomTemplate = (templateId: string, field: keyof RoomTemplateInput, value: string) => {
    const templates = (data.roomTemplates ?? []).map((template) => {
      if (template.id !== templateId) return template;
      if (field === 'roomType') return { ...template, roomType: value };
      return { ...template, [field]: Number(value) || 0 };
    });

    onChange({ roomTemplates: templates });
  };

  const addRoomTemplate = () => {
    const templates = data.roomTemplates ?? [];
    onChange({
      roomTemplates: [
        ...templates,
        { id: createId('room-custom'), roomType: `Custom Room ${templates.length + 1}`, lengthFt: 10, widthFt: 10, count: 1 },
      ],
    });
  };

  const removeRoomTemplate = (templateId: string) => {
    const templates = (data.roomTemplates ?? []).filter((template) => template.id !== templateId);
    onChange({ roomTemplates: templates.length > 0 ? templates : suggestRoomTemplates(data.totalRooms ?? 1) });
  };

  const resetSuggestedRooms = () => {
    const rooms = Math.max(1, Number(data.totalRooms ?? data.rooms) || 1);
    onChange({ roomTemplates: suggestRoomTemplates(rooms) });
  };

  const updateBoundary = (field: keyof BoundaryWallConfig, value: string | boolean) => {
    const base = data.boundaryWall ?? suggestBoundaryFromPlot(data.totalPlotAreaSqFt ?? 1200);
    const updated: BoundaryWallConfig = {
      ...base,
      [field]: typeof value === 'boolean' ? value : field === 'materialType' ? value : Number(value) || 0,
    } as BoundaryWallConfig;
    onChange({ boundaryWall: updated });
  };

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
    const list = data[openingType] ?? [];
    const template: OpeningInput =
      openingType === 'doors'
        ? { id: createId('door'), label: `Door ${list.length + 1}`, widthFt: 3, heightFt: 7, count: 1 }
        : { id: createId('window'), label: `Window ${list.length + 1}`, widthFt: 4, heightFt: 4, count: 1 };

    onChange({ [openingType]: [...list, template], openingDefaultsLocked: true });
  };

  const removeOpening = (openingType: 'doors' | 'windows', openingId: string) => {
    const list = (data[openingType] ?? []).filter((item) => item.id !== openingId);
    onChange({ [openingType]: list, openingDefaultsLocked: true });
  };

  const resetSuggestedOpenings = () => {
    const openingDefaults = suggestOpenings(data.totalRooms ?? data.rooms ?? 1);
    onChange({ doors: openingDefaults.doors, windows: openingDefaults.windows, openingDefaultsLocked: false });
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
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Total Plot Area (sq ft) *</label>
          <input
            type="number"
            min="300"
            value={data.totalPlotAreaSqFt ?? 1200}
            onChange={(e) => {
              const area = Number(e.target.value) || 1200;
              onChange({ totalPlotAreaSqFt: area, boundaryWall: suggestBoundaryFromPlot(area) });
            }}
            className="w-full px-4 py-3 rounded-lg border-2 border-gray-200 focus:border-indigo-500 focus:outline-none transition-colors"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Total Number of Rooms *</label>
          <input
            type="number"
            min="1"
            max="30"
            value={data.totalRooms ?? data.rooms ?? 1}
            onChange={(e) => {
              const rooms = Math.max(1, Number(e.target.value) || 1);
              onChange({
                totalRooms: rooms,
                rooms,
                roomTemplates: suggestRoomTemplates(rooms),
              });
            }}
            className="w-full px-4 py-3 rounded-lg border-2 border-gray-200 focus:border-indigo-500 focus:outline-none transition-colors"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Construction Type *</label>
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

        <div className="rounded-lg border border-gray-200 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-800">Room Configuration Templates</h3>
            <div className="flex items-center gap-2">
              <button type="button" onClick={resetSuggestedRooms} className="text-xs px-3 py-1 rounded-md border border-indigo-200 text-indigo-700 hover:bg-indigo-50">Reset Suggested</button>
              <button type="button" onClick={addRoomTemplate} className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border border-gray-300 hover:bg-gray-50"><Plus className="w-3 h-3" /> Add Room Type</button>
            </div>
          </div>

          {(data.roomTemplates ?? []).map((template) => (
            <div key={template.id} className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-4">
                <label className="block text-xs text-gray-600 mb-1">Room Type</label>
                <input
                  type="text"
                  value={template.roomType}
                  onChange={(e) => updateRoomTemplate(template.id, 'roomType', e.target.value)}
                  className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-gray-600 mb-1">L (ft)</label>
                <input
                  type="number"
                  min="4"
                  step="0.5"
                  value={template.lengthFt}
                  onChange={(e) => updateRoomTemplate(template.id, 'lengthFt', e.target.value)}
                  className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-gray-600 mb-1">W (ft)</label>
                <input
                  type="number"
                  min="4"
                  step="0.5"
                  value={template.widthFt}
                  onChange={(e) => updateRoomTemplate(template.id, 'widthFt', e.target.value)}
                  className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-gray-600 mb-1">Count</label>
                <input
                  type="number"
                  min="0"
                  value={template.count}
                  onChange={(e) => updateRoomTemplate(template.id, 'count', e.target.value)}
                  className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm"
                />
              </div>
              <div className="col-span-2">
                <button type="button" onClick={() => removeRoomTemplate(template.id)} className="w-full inline-flex items-center justify-center gap-1 px-2 py-2 rounded-md border border-red-200 text-red-700 hover:bg-red-50 text-xs"><Trash2 className="w-3 h-3" /> Remove</button>
              </div>
            </div>
          ))}
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Main Wall Parameters</label>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-600 mb-1">Wall Height (ft)</label>
              <input
                type="number"
                min="8"
                max="15"
                step="0.5"
                value={data.wallHeightFt ?? 10}
                onChange={(e) => onChange({ wallHeightFt: Number(e.target.value) || 10 })}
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
                onChange={(e) => onChange({ wallThicknessIn: Number(e.target.value) || 9 })}
                className="w-full px-4 py-2 rounded-lg border-2 border-gray-200 focus:border-indigo-500 focus:outline-none transition-colors"
              />
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-gray-200 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-800">Boundary Wall</h3>
            <label className="inline-flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={Boolean(data.boundaryWall?.enabled)}
                onChange={(e) => updateBoundary('enabled', e.target.checked)}
              />
              Enable boundary wall
            </label>
          </div>

          {data.boundaryWall?.enabled && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <label className="block">
                <span className="text-xs text-gray-600">Plot Length (ft)</span>
                <input type="number" min="10" value={data.boundaryWall.plotLengthFt} onChange={(e) => updateBoundary('plotLengthFt', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" />
              </label>
              <label className="block">
                <span className="text-xs text-gray-600">Plot Width (ft)</span>
                <input type="number" min="10" value={data.boundaryWall.plotWidthFt} onChange={(e) => updateBoundary('plotWidthFt', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" />
              </label>
              <label className="block">
                <span className="text-xs text-gray-600">Height (ft)</span>
                <input type="number" min="6" max="8" step="0.5" value={data.boundaryWall.heightFt} onChange={(e) => updateBoundary('heightFt', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" />
              </label>
              <label className="block">
                <span className="text-xs text-gray-600">Thickness (in)</span>
                <input type="number" min="9" step="0.5" value={data.boundaryWall.thicknessIn} onChange={(e) => updateBoundary('thicknessIn', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" />
              </label>
              <label className="block">
                <span className="text-xs text-gray-600">Foundation Depth (ft)</span>
                <input type="number" min="2" step="0.5" value={data.boundaryWall.foundationDepthFt} onChange={(e) => updateBoundary('foundationDepthFt', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" />
              </label>
              <label className="block">
                <span className="text-xs text-gray-600">Material Type</span>
                <select value={data.boundaryWall.materialType} onChange={(e) => updateBoundary('materialType', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm bg-white">
                  <option value="masonry">Masonry</option>
                  <option value="block">Concrete Block</option>
                  <option value="rcc">RCC</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs text-gray-600">Gate Width (ft)</span>
                <input type="number" min="0" step="0.5" value={data.boundaryWall.gateWidthFt} onChange={(e) => updateBoundary('gateWidthFt', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" />
              </label>
              <label className="block">
                <span className="text-xs text-gray-600">Gate Height (ft)</span>
                <input type="number" min="0" step="0.5" value={data.boundaryWall.gateHeightFt} onChange={(e) => updateBoundary('gateHeightFt', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" />
              </label>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-gray-200 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-800">Openings (Doors & Windows)</h3>
            <button type="button" onClick={resetSuggestedOpenings} className="text-xs px-3 py-1 rounded-md border border-indigo-200 text-indigo-700 hover:bg-indigo-50">Reset Suggested</button>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Doors</p>
              <button type="button" onClick={() => addOpening('doors')} className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border border-gray-300 hover:bg-gray-50"><Plus className="w-3 h-3" /> Add Door</button>
            </div>
            {(data.doors ?? []).map((door) => (
              <div key={door.id} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-4"><label className="block text-xs text-gray-600 mb-1">Label</label><input type="text" value={door.label} onChange={(e) => updateOpening('doors', door.id, 'label', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" /></div>
                <div className="col-span-2"><label className="block text-xs text-gray-600 mb-1">W (ft)</label><input type="number" min="1" step="0.1" value={door.widthFt} onChange={(e) => updateOpening('doors', door.id, 'widthFt', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" /></div>
                <div className="col-span-2"><label className="block text-xs text-gray-600 mb-1">H (ft)</label><input type="number" min="1" step="0.1" value={door.heightFt} onChange={(e) => updateOpening('doors', door.id, 'heightFt', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" /></div>
                <div className="col-span-2"><label className="block text-xs text-gray-600 mb-1">Count</label><input type="number" min="0" value={door.count} onChange={(e) => updateOpening('doors', door.id, 'count', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" /></div>
                <div className="col-span-2"><button type="button" onClick={() => removeOpening('doors', door.id)} className="w-full inline-flex items-center justify-center gap-1 px-2 py-2 rounded-md border border-red-200 text-red-700 hover:bg-red-50 text-xs"><Trash2 className="w-3 h-3" /> Remove</button></div>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Windows</p>
              <button type="button" onClick={() => addOpening('windows')} className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border border-gray-300 hover:bg-gray-50"><Plus className="w-3 h-3" /> Add Window</button>
            </div>
            {(data.windows ?? []).map((windowItem) => (
              <div key={windowItem.id} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-4"><label className="block text-xs text-gray-600 mb-1">Label</label><input type="text" value={windowItem.label} onChange={(e) => updateOpening('windows', windowItem.id, 'label', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" /></div>
                <div className="col-span-2"><label className="block text-xs text-gray-600 mb-1">W (ft)</label><input type="number" min="1" step="0.1" value={windowItem.widthFt} onChange={(e) => updateOpening('windows', windowItem.id, 'widthFt', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" /></div>
                <div className="col-span-2"><label className="block text-xs text-gray-600 mb-1">H (ft)</label><input type="number" min="1" step="0.1" value={windowItem.heightFt} onChange={(e) => updateOpening('windows', windowItem.id, 'heightFt', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" /></div>
                <div className="col-span-2"><label className="block text-xs text-gray-600 mb-1">Count</label><input type="number" min="0" value={windowItem.count} onChange={(e) => updateOpening('windows', windowItem.id, 'count', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" /></div>
                <div className="col-span-2"><button type="button" onClick={() => removeOpening('windows', windowItem.id)} className="w-full inline-flex items-center justify-center gap-1 px-2 py-2 rounded-md border border-red-200 text-red-700 hover:bg-red-50 text-xs"><Trash2 className="w-3 h-3" /> Remove</button></div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Soil Type *</label>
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
            <span className="font-semibold">💡 Tip:</span> Templates are editable. Use counts for repeated similar rooms to avoid duplicate manual entries.
          </p>
        </div>
      </div>
    </div>
  );
}
