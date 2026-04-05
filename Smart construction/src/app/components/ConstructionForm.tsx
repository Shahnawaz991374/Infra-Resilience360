import { useEffect } from 'react';
import { Home, Plus, Trash2 } from 'lucide-react';
import type {
  BoundaryWallConfig,
  CeilingConfig,
  FloorConfig,
  OpeningInput,
  RoomCategory,
  RoomTemplateInput,
} from '../utils/calculator';

type FormData = {
  constructionType: string;
  rooms: number;
  roomSize: { length: number; width: number };
  totalPlotAreaSqFt?: number;
  totalRooms?: number;
  kitchens?: number;
  bathrooms?: number;
  lounges?: number;
  stores?: number;
  otherRooms?: number;
  roomTemplates?: RoomTemplateInput[];
  livingSpaces?: RoomTemplateInput[];
  kitchenSpaces?: RoomTemplateInput[];
  bathroomSpaces?: RoomTemplateInput[];
  loungeSpaces?: RoomTemplateInput[];
  otherSpaces?: RoomTemplateInput[];
  wallHeightFt?: number;
  ceilingHeightFt?: number;
  wallThicknessIn?: number;
  doors?: OpeningInput[];
  windows?: OpeningInput[];
  openingDefaultsLocked?: boolean;
  boundaryWall?: BoundaryWallConfig;
  floorConfig?: FloorConfig;
  ceilingConfig?: CeilingConfig;
  soil: string;
};

interface ConstructionFormProps {
  data: FormData;
  onChange: (data: Partial<FormData>) => void;
}

const createId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const roomCatalog: Array<{ category: RoomCategory; label: string; lengthFt: number; widthFt: number; defaultDoors: number; defaultWindows: number }> = [
  { category: 'living', label: 'Living Room', lengthFt: 10, widthFt: 12, defaultDoors: 1, defaultWindows: 2 },
  { category: 'kitchen', label: 'Kitchen', lengthFt: 8, widthFt: 10, defaultDoors: 1, defaultWindows: 1 },
  { category: 'bathroom', label: 'Bathroom', lengthFt: 5, widthFt: 7, defaultDoors: 1, defaultWindows: 1 },
  { category: 'lounge', label: 'Lounge', lengthFt: 12, widthFt: 14, defaultDoors: 1, defaultWindows: 2 },
  { category: 'store', label: 'Store', lengthFt: 6, widthFt: 8, defaultDoors: 1, defaultWindows: 0 },
  { category: 'other', label: 'Other Room', lengthFt: 10, widthFt: 10, defaultDoors: 1, defaultWindows: 1 },
];

const getCatalogItem = (category: RoomCategory) => roomCatalog.find((item) => item.category === category) ?? roomCatalog[0];

const buildRoomTemplate = (category: RoomCategory, count: number): RoomTemplateInput => {
  const item = getCatalogItem(category);
  return {
    id: createId(`room-${category}`),
    roomType: item.label,
    category,
    lengthFt: item.lengthFt,
    widthFt: item.widthFt,
    count,
    adjacentToPrevious: false,
    wallHeightFt: 10,
    floorConfig: defaultFloorConfig(),
    ceilingConfig: defaultCeilingConfig(''),
    doors: [{ id: createId(`door-${category}`), label: `${item.label} Door`, widthFt: 3, heightFt: 7, count: item.defaultDoors, roomCategory: category }],
    windows: [{ id: createId(`window-${category}`), label: `${item.label} Window`, widthFt: 4, heightFt: 4, count: item.defaultWindows, roomCategory: category }],
  };
};

const suggestRoomTemplates = (counts: { totalRooms: number; kitchens: number; bathrooms: number; lounges: number; stores: number; otherRooms: number }): RoomTemplateInput[] => {
  const kitchens = Math.max(0, counts.kitchens);
  const bathrooms = Math.max(0, counts.bathrooms);
  const lounges = Math.max(0, counts.lounges);
  const stores = Math.max(0, counts.stores);
  const others = Math.max(0, counts.otherRooms);

  const livingCount = Math.max(1, counts.totalRooms - kitchens - bathrooms - lounges - stores - others);

  const templates: RoomTemplateInput[] = [buildRoomTemplate('living', livingCount)];
  if (kitchens > 0) templates.push(buildRoomTemplate('kitchen', kitchens));
  if (bathrooms > 0) templates.push(buildRoomTemplate('bathroom', bathrooms));
  if (lounges > 0) templates.push(buildRoomTemplate('lounge', lounges));
  if (stores > 0) templates.push(buildRoomTemplate('store', stores));
  if (others > 0) templates.push(buildRoomTemplate('other', others));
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
    foundationWidthFt: 1.5,
    materialType: 'masonry',
    gateWidthFt: 10,
    gateHeightFt: 7,
    gatesCount: 1,
    boundaryDoors: [{ id: createId('boundary-door'), label: 'Main Gate', widthFt: 10, heightFt: 7, count: 1, roomCategory: 'boundary' }],
    boundaryWindows: [],
  };
};

const defaultFloorConfig = (): FloorConfig => ({
  floorType: 'tiles',
  finishThicknessIn: 2,
  tileLengthMm: 600,
  tileWidthMm: 600,
  tileWastagePercent: 10,
});

const defaultCeilingConfig = (constructionType: string): CeilingConfig => ({
  ceilingType: constructionType === 'masonry_gader' ? 't_beam_girder' : 'rcc_slab',
  ceilingHeightFt: 10,
  slabThicknessIn: 5,
  steelGrade: 'Grade-60',
  barDiameterMm: 12,
  barSpacingIn: 6,
});

const defaultCounts = (totalRooms: number) => ({
  kitchens: totalRooms >= 2 ? 1 : 0,
  bathrooms: totalRooms >= 2 ? 1 : 0,
  lounges: totalRooms >= 4 ? 1 : 0,
  stores: totalRooms >= 5 ? 1 : 0,
  otherRooms: 0,
});

const numberValue = (value: string, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const splitTemplateBuckets = (templates: RoomTemplateInput[]) => ({
  livingSpaces: templates.filter((item) => (item.category ?? 'other') === 'living' || (item.category ?? 'other') === 'bedroom'),
  kitchenSpaces: templates.filter((item) => (item.category ?? 'other') === 'kitchen'),
  bathroomSpaces: templates.filter((item) => (item.category ?? 'other') === 'bathroom'),
  loungeSpaces: templates.filter((item) => (item.category ?? 'other') === 'lounge'),
  otherSpaces: templates.filter((item) => !['living', 'bedroom', 'kitchen', 'bathroom', 'lounge'].includes(item.category ?? 'other')),
});

export default function ConstructionForm({ data, onChange }: ConstructionFormProps) {
  const applyRoomTemplates = (templates: RoomTemplateInput[]) => {
    onChange({ roomTemplates: templates, ...splitTemplateBuckets(templates) });
  };

  useEffect(() => {
    const totalRooms = Math.max(1, Number(data.totalRooms ?? data.rooms) || 1);
    const suggestedCounts = defaultCounts(totalRooms);
    const updates: Partial<FormData> = {};

    if (!data.totalPlotAreaSqFt) updates.totalPlotAreaSqFt = 1200;
    if (!data.totalRooms) {
      updates.totalRooms = totalRooms;
      updates.rooms = totalRooms;
    }

    if (data.kitchens === undefined) updates.kitchens = suggestedCounts.kitchens;
    if (data.bathrooms === undefined) updates.bathrooms = suggestedCounts.bathrooms;
    if (data.lounges === undefined) updates.lounges = suggestedCounts.lounges;
    if (data.stores === undefined) updates.stores = suggestedCounts.stores;
    if (data.otherRooms === undefined) updates.otherRooms = suggestedCounts.otherRooms;

    if (!data.roomTemplates || data.roomTemplates.length === 0) {
      const templates = suggestRoomTemplates({
        totalRooms,
        kitchens: data.kitchens ?? suggestedCounts.kitchens,
        bathrooms: data.bathrooms ?? suggestedCounts.bathrooms,
        lounges: data.lounges ?? suggestedCounts.lounges,
        stores: data.stores ?? suggestedCounts.stores,
        otherRooms: data.otherRooms ?? suggestedCounts.otherRooms,
      });
      updates.roomTemplates = templates;
      Object.assign(updates, splitTemplateBuckets(templates));
    }

    if (!data.boundaryWall) updates.boundaryWall = suggestBoundaryFromPlot(updates.totalPlotAreaSqFt ?? data.totalPlotAreaSqFt ?? 1200);
    if (!data.floorConfig) updates.floorConfig = defaultFloorConfig();
    if (!data.ceilingConfig) updates.ceilingConfig = defaultCeilingConfig(data.constructionType || '');
    if (!data.wallHeightFt) updates.wallHeightFt = 10;
    if (!data.ceilingHeightFt) updates.ceilingHeightFt = 10;
    if (!data.wallThicknessIn) updates.wallThicknessIn = 9;

    if (Object.keys(updates).length > 0) onChange(updates);
  }, [data, onChange]);

  const roomCounts = {
    totalRooms: Math.max(1, Number(data.totalRooms ?? data.rooms) || 1),
    kitchens: Math.max(0, Number(data.kitchens) || 0),
    bathrooms: Math.max(0, Number(data.bathrooms) || 0),
    lounges: Math.max(0, Number(data.lounges) || 0),
    stores: Math.max(0, Number(data.stores) || 0),
    otherRooms: Math.max(0, Number(data.otherRooms) || 0),
  };

  const resetRoomTemplatesFromCounts = (partial?: Partial<typeof roomCounts>) => {
    const merged = { ...roomCounts, ...(partial ?? {}) };
    applyRoomTemplates(suggestRoomTemplates(merged));
  };

  const updateRoomTemplate = (templateId: string, field: keyof RoomTemplateInput, value: string) => {
    const templates = (data.roomTemplates ?? []).map((template) => {
      if (template.id !== templateId) return template;
      if (field === 'roomType') return { ...template, roomType: value };
      if (field === 'category') return { ...template, category: value as RoomCategory };
      return { ...template, [field]: Number(value) || 0 };
    });
    applyRoomTemplates(templates);
  };

  const updateRoomFlag = (templateId: string, field: 'adjacentToPrevious', checked: boolean) => {
    const templates = (Array.isArray(data.roomTemplates) ? data.roomTemplates : []).map((template) =>
      template.id === templateId ? { ...template, [field]: checked } : template,
    );
    applyRoomTemplates(templates);
  };

  const updateRoomFloorConfig = (templateId: string, field: keyof FloorConfig, value: string) => {
    const templates = (Array.isArray(data.roomTemplates) ? data.roomTemplates : []).map((template) => {
      if (template.id !== templateId) return template;
      const base = template.floorConfig ?? defaultFloorConfig();
      return {
        ...template,
        floorConfig: {
          ...base,
          [field]: field === 'floorType' ? value : Number(value) || 0,
        } as FloorConfig,
      };
    });
    applyRoomTemplates(templates);
  };

  const updateRoomCeilingConfig = (templateId: string, field: keyof CeilingConfig, value: string) => {
    const templates = (Array.isArray(data.roomTemplates) ? data.roomTemplates : []).map((template) => {
      if (template.id !== templateId) return template;
      const base = template.ceilingConfig ?? defaultCeilingConfig(data.constructionType || '');
      return {
        ...template,
        ceilingConfig: {
          ...base,
          [field]: field === 'ceilingType' || field === 'steelGrade' ? value : Number(value) || 0,
        } as CeilingConfig,
      };
    });
    applyRoomTemplates(templates);
  };

  const updateRoomOpening = (
    templateId: string,
    openingType: 'doors' | 'windows',
    openingId: string,
    field: keyof OpeningInput,
    value: string,
  ) => {
    const templates = (data.roomTemplates ?? []).map((template) => {
      if (template.id !== templateId) return template;
      const list = template[openingType] ?? [];
      const updatedList = list.map((item) => {
        if (item.id !== openingId) return item;
        if (field === 'label') return { ...item, label: value };
        return { ...item, [field]: Number(value) || 0 };
      });
      return { ...template, [openingType]: updatedList };
    });
    applyRoomTemplates(templates);
  };

  const addRoomOpening = (templateId: string, openingType: 'doors' | 'windows') => {
    const templates = (data.roomTemplates ?? []).map((template) => {
      if (template.id !== templateId) return template;
      const base = openingType === 'doors'
        ? { id: createId('door'), label: 'Room Door', widthFt: 3, heightFt: 7, count: 1 }
        : { id: createId('window'), label: 'Room Window', widthFt: 4, heightFt: 4, count: 1 };
      const list = template[openingType] ?? [];
      return { ...template, [openingType]: [...list, { ...base, roomCategory: template.category }] };
    });
    applyRoomTemplates(templates);
  };

  const removeRoomOpening = (templateId: string, openingType: 'doors' | 'windows', openingId: string) => {
    const templates = (data.roomTemplates ?? []).map((template) => {
      if (template.id !== templateId) return template;
      const list = (template[openingType] ?? []).filter((item) => item.id !== openingId);
      return { ...template, [openingType]: list };
    });
    onChange({ roomTemplates: templates });
  };

  const addRoomTemplate = () => {
    const templates = data.roomTemplates ?? [];
    applyRoomTemplates([...templates, buildRoomTemplate('other', 1)]);
  };

  const removeRoomTemplate = (templateId: string) => {
    const templates = (data.roomTemplates ?? []).filter((template) => template.id !== templateId);
    applyRoomTemplates(templates.length > 0 ? templates : suggestRoomTemplates(roomCounts));
  };

  const updateBoundary = (field: keyof BoundaryWallConfig, value: string | boolean) => {
    const base = data.boundaryWall ?? suggestBoundaryFromPlot(data.totalPlotAreaSqFt ?? 1200);
    const next: BoundaryWallConfig = {
      ...base,
      [field]: typeof value === 'boolean' ? value : field === 'materialType' ? value : Number(value) || 0,
    } as BoundaryWallConfig;
    onChange({ boundaryWall: next });
  };

  const updateBoundaryOpening = (
    openingType: 'boundaryDoors' | 'boundaryWindows',
    openingId: string,
    field: keyof OpeningInput,
    value: string,
  ) => {
    const base = data.boundaryWall ?? suggestBoundaryFromPlot(data.totalPlotAreaSqFt ?? 1200);
    const list = base[openingType] ?? [];
    const updatedList = list.map((item) => {
      if (item.id !== openingId) return item;
      if (field === 'label') return { ...item, label: value };
      return { ...item, [field]: Number(value) || 0 };
    });
    onChange({ boundaryWall: { ...base, [openingType]: updatedList } });
  };

  const addBoundaryOpening = (openingType: 'boundaryDoors' | 'boundaryWindows') => {
    const base = data.boundaryWall ?? suggestBoundaryFromPlot(data.totalPlotAreaSqFt ?? 1200);
    const list = base[openingType] ?? [];
    const opening: OpeningInput = openingType === 'boundaryDoors'
      ? { id: createId('boundary-door'), label: `Boundary Door ${list.length + 1}`, widthFt: 3.5, heightFt: 7, count: 1, roomCategory: 'boundary' }
      : { id: createId('boundary-window'), label: `Boundary Vent ${list.length + 1}`, widthFt: 2.5, heightFt: 2, count: 1, roomCategory: 'boundary' };
    onChange({ boundaryWall: { ...base, [openingType]: [...list, opening] } });
  };

  const removeBoundaryOpening = (openingType: 'boundaryDoors' | 'boundaryWindows', openingId: string) => {
    const base = data.boundaryWall ?? suggestBoundaryFromPlot(data.totalPlotAreaSqFt ?? 1200);
    onChange({ boundaryWall: { ...base, [openingType]: (base[openingType] ?? []).filter((item) => item.id !== openingId) } });
  };

  const updateFloorConfig = (field: keyof FloorConfig, value: string) => {
    const floor = data.floorConfig ?? defaultFloorConfig();
    onChange({
      floorConfig: {
        ...floor,
        [field]: field === 'floorType' ? value : Number(value) || 0,
      } as FloorConfig,
    });
  };

  const updateCeilingConfig = (field: keyof CeilingConfig, value: string) => {
    const ceiling = data.ceilingConfig ?? defaultCeilingConfig(data.constructionType || '');
    onChange({
      ceilingConfig: {
        ...ceiling,
        [field]: field === 'ceilingType' || field === 'steelGrade' ? value : Number(value) || 0,
      } as CeilingConfig,
    });
  };

  const changeCountField = (field: 'totalRooms' | 'kitchens' | 'bathrooms' | 'lounges' | 'stores' | 'otherRooms', value: string) => {
    const parsed = Math.max(0, numberValue(value, 0));
    const payload: Partial<FormData> = { [field]: parsed };
    if (field === 'totalRooms') {
      payload.rooms = Math.max(1, parsed);
      payload.totalRooms = Math.max(1, parsed);
    }
    onChange(payload);
  };

  const boundary = data.boundaryWall ?? suggestBoundaryFromPlot(data.totalPlotAreaSqFt ?? 1200);
  const floor = data.floorConfig ?? defaultFloorConfig();
  const ceiling = data.ceilingConfig ?? defaultCeilingConfig(data.constructionType || '');
  const usedAreaSqFt = (Array.isArray(data.roomTemplates) ? data.roomTemplates : []).reduce(
    (sum, room) => sum + room.lengthFt * room.widthFt * Math.max(1, room.count || 1),
    0,
  );
  const plotAreaSqFt = data.totalPlotAreaSqFt ?? 0;
  const remainingAreaSqFt = Math.max(0, plotAreaSqFt - usedAreaSqFt);

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
          <Home className="w-6 h-6 text-green-600" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Construction Details</h2>
          <p className="text-gray-600">Comprehensive building configuration with editable engineering defaults</p>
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
              const area = Math.max(300, Number(e.target.value) || 1200);
              onChange({ totalPlotAreaSqFt: area, boundaryWall: suggestBoundaryFromPlot(area) });
            }}
            className="w-full px-4 py-3 rounded-lg border-2 border-gray-200 focus:border-indigo-500 focus:outline-none transition-colors"
          />
        </div>

        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
          <div>Used built-up area: <span className="font-semibold">{usedAreaSqFt.toFixed(1)} sq ft</span></div>
          <div>Remaining plot area (auto treated as circulation/lounge space): <span className="font-semibold">{remainingAreaSqFt.toFixed(1)} sq ft</span></div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Construction Type *</label>
          <select
            value={data.constructionType}
            onChange={(e) => onChange({ constructionType: e.target.value, ceilingConfig: defaultCeilingConfig(e.target.value) })}
            className="w-full px-4 py-3 rounded-lg border-2 border-gray-200 focus:border-indigo-500 focus:outline-none transition-colors bg-white"
          >
            <option value="">Select construction type</option>
            <option value="masonry_gader">Masonry with Gader/T-beam roof</option>
            <option value="masonry_confined">Masonry + Reinforced Columns (Confined)</option>
            <option value="mud_house">Mud house (Kacha)</option>
            <option value="rcc_frame">RCC frame structure</option>
          </select>
        </div>

        <div className="rounded-lg border border-gray-200 p-4 space-y-3">
          <h3 className="text-sm font-semibold text-gray-800">Room Count Planning</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <label className="block"><span className="text-xs text-gray-600">Total Rooms *</span><input type="number" min="1" value={roomCounts.totalRooms} onChange={(e) => changeCountField('totalRooms', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none" /></label>
            <label className="block"><span className="text-xs text-gray-600">Kitchens</span><input type="number" min="0" value={roomCounts.kitchens} onChange={(e) => changeCountField('kitchens', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none" /></label>
            <label className="block"><span className="text-xs text-gray-600">Bathrooms</span><input type="number" min="0" value={roomCounts.bathrooms} onChange={(e) => changeCountField('bathrooms', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none" /></label>
            <label className="block"><span className="text-xs text-gray-600">Lounges</span><input type="number" min="0" value={roomCounts.lounges} onChange={(e) => changeCountField('lounges', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none" /></label>
            <label className="block"><span className="text-xs text-gray-600">Stores</span><input type="number" min="0" value={roomCounts.stores} onChange={(e) => changeCountField('stores', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none" /></label>
            <label className="block"><span className="text-xs text-gray-600">Other Spaces</span><input type="number" min="0" value={roomCounts.otherRooms} onChange={(e) => changeCountField('otherRooms', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none" /></label>
          </div>
        </div>

        <div className="rounded-lg border border-gray-200 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-800">Room Templates, Dimensions, and Openings</h3>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => resetRoomTemplatesFromCounts()} className="text-xs px-3 py-1 rounded-md border border-indigo-200 text-indigo-700 hover:bg-indigo-50">Reset Suggested</button>
              <button type="button" onClick={addRoomTemplate} className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border border-gray-300 hover:bg-gray-50"><Plus className="w-3 h-3" /> Add Room Type</button>
            </div>
          </div>

          {(Array.isArray(data.roomTemplates) ? data.roomTemplates : []).map((template) => (
            <div key={template.id} className="rounded-md border border-gray-200 p-3 space-y-3">
              <div className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-3">
                  <label className="block text-xs text-gray-600 mb-1">Category</label>
                  <select value={template.category ?? 'other'} onChange={(e) => updateRoomTemplate(template.id, 'category', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm bg-white">
                    <option value="living">Living</option>
                    <option value="bedroom">Bedroom</option>
                    <option value="kitchen">Kitchen</option>
                    <option value="bathroom">Bathroom</option>
                    <option value="lounge">Lounge</option>
                    <option value="store">Store</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div className="col-span-3"><label className="block text-xs text-gray-600 mb-1">Room Type</label><input type="text" value={template.roomType} onChange={(e) => updateRoomTemplate(template.id, 'roomType', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" /></div>
                <div className="col-span-1"><label className="block text-xs text-gray-600 mb-1">L</label><input type="number" min="4" step="0.5" value={template.lengthFt} onChange={(e) => updateRoomTemplate(template.id, 'lengthFt', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" /></div>
                <div className="col-span-1"><label className="block text-xs text-gray-600 mb-1">W</label><input type="number" min="4" step="0.5" value={template.widthFt} onChange={(e) => updateRoomTemplate(template.id, 'widthFt', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" /></div>
                <div className="col-span-2"><label className="block text-xs text-gray-600 mb-1">Count</label><input type="number" min="1" value={template.count} onChange={(e) => updateRoomTemplate(template.id, 'count', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:outline-none text-sm" /></div>
                <div className="col-span-2"><button type="button" onClick={() => removeRoomTemplate(template.id)} className="w-full inline-flex items-center justify-center gap-1 px-2 py-2 rounded-md border border-red-200 text-red-700 hover:bg-red-50 text-xs"><Trash2 className="w-3 h-3" /> Remove</button></div>
              </div>

              <div className="grid grid-cols-12 gap-2 items-end">
                <label className="col-span-3 inline-flex items-center gap-2 text-xs text-gray-700">
                  <input
                    type="checkbox"
                    checked={Boolean(template.adjacentToPrevious)}
                    onChange={(e) => updateRoomFlag(template.id, 'adjacentToPrevious', e.target.checked)}
                  />
                  Adjacent to previous space
                </label>
                <div className="col-span-3">
                  <label className="block text-xs text-gray-600 mb-1">Wall Height (ft)</label>
                  <input
                    type="number"
                    min="8"
                    max="15"
                    step="0.5"
                    value={template.wallHeightFt ?? 10}
                    onChange={(e) => updateRoomTemplate(template.id, 'wallHeightFt', e.target.value)}
                    className="w-full px-2 py-2 rounded-md border border-gray-300 text-sm"
                  />
                </div>
                <div className="col-span-3">
                  <label className="block text-xs text-gray-600 mb-1">Floor Type</label>
                  <select
                    value={(template.floorConfig ?? floor).floorType}
                    onChange={(e) => updateRoomFloorConfig(template.id, 'floorType', e.target.value)}
                    className="w-full px-2 py-2 rounded-md border border-gray-300 bg-white text-sm"
                  >
                    <option value="tiles">Tiles</option>
                    <option value="concrete">Concrete</option>
                    <option value="masonry">Masonry</option>
                  </select>
                </div>
                <div className="col-span-3">
                  <label className="block text-xs text-gray-600 mb-1">Ceiling Type</label>
                  <select
                    value={(template.ceilingConfig ?? ceiling).ceilingType}
                    onChange={(e) => updateRoomCeilingConfig(template.id, 'ceilingType', e.target.value)}
                    className="w-full px-2 py-2 rounded-md border border-gray-300 bg-white text-sm"
                  >
                    <option value="rcc_slab">RCC Slab</option>
                    <option value="t_beam_girder">T-beam/Girder</option>
                    <option value="wooden">Wooden</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Tile L (mm)</label>
                  <input type="number" min="100" value={(template.floorConfig ?? floor).tileLengthMm} onChange={(e) => updateRoomFloorConfig(template.id, 'tileLengthMm', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 text-xs" />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Tile W (mm)</label>
                  <input type="number" min="100" value={(template.floorConfig ?? floor).tileWidthMm} onChange={(e) => updateRoomFloorConfig(template.id, 'tileWidthMm', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 text-xs" />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Tile Waste %</label>
                  <input type="number" min="0" max="25" step="0.5" value={(template.floorConfig ?? floor).tileWastagePercent} onChange={(e) => updateRoomFloorConfig(template.id, 'tileWastagePercent', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 text-xs" />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Steel Dia (mm)</label>
                  <input type="number" min="8" value={(template.ceilingConfig ?? ceiling).barDiameterMm} onChange={(e) => updateRoomCeilingConfig(template.id, 'barDiameterMm', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 text-xs" />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Bar Spacing (in)</label>
                  <input type="number" min="3" step="0.5" value={(template.ceilingConfig ?? ceiling).barSpacingIn} onChange={(e) => updateRoomCeilingConfig(template.id, 'barSpacingIn', e.target.value)} className="w-full px-2 py-2 rounded-md border border-gray-300 text-xs" />
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Doors</p>
                    <button type="button" onClick={() => addRoomOpening(template.id, 'doors')} className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border border-gray-300 hover:bg-gray-50"><Plus className="w-3 h-3" /> Add</button>
                  </div>
                  {(Array.isArray(template.doors) ? template.doors : []).map((door) => (
                    <div key={door.id} className="grid grid-cols-12 gap-1 items-end">
                      <div className="col-span-4"><input type="text" value={door.label} onChange={(e) => updateRoomOpening(template.id, 'doors', door.id, 'label', e.target.value)} className="w-full px-2 py-1 rounded-md border border-gray-300 text-xs" /></div>
                      <div className="col-span-2"><input type="number" min="1" step="0.1" value={door.widthFt} onChange={(e) => updateRoomOpening(template.id, 'doors', door.id, 'widthFt', e.target.value)} className="w-full px-2 py-1 rounded-md border border-gray-300 text-xs" /></div>
                      <div className="col-span-2"><input type="number" min="1" step="0.1" value={door.heightFt} onChange={(e) => updateRoomOpening(template.id, 'doors', door.id, 'heightFt', e.target.value)} className="w-full px-2 py-1 rounded-md border border-gray-300 text-xs" /></div>
                      <div className="col-span-2"><input type="number" min="0" value={door.count} onChange={(e) => updateRoomOpening(template.id, 'doors', door.id, 'count', e.target.value)} className="w-full px-2 py-1 rounded-md border border-gray-300 text-xs" /></div>
                      <div className="col-span-2"><button type="button" onClick={() => removeRoomOpening(template.id, 'doors', door.id)} className="w-full px-1 py-1 rounded-md border border-red-200 text-red-700 text-xs">Del</button></div>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Windows</p>
                    <button type="button" onClick={() => addRoomOpening(template.id, 'windows')} className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border border-gray-300 hover:bg-gray-50"><Plus className="w-3 h-3" /> Add</button>
                  </div>
                  {(Array.isArray(template.windows) ? template.windows : []).map((windowItem) => (
                    <div key={windowItem.id} className="grid grid-cols-12 gap-1 items-end">
                      <div className="col-span-4"><input type="text" value={windowItem.label} onChange={(e) => updateRoomOpening(template.id, 'windows', windowItem.id, 'label', e.target.value)} className="w-full px-2 py-1 rounded-md border border-gray-300 text-xs" /></div>
                      <div className="col-span-2"><input type="number" min="1" step="0.1" value={windowItem.widthFt} onChange={(e) => updateRoomOpening(template.id, 'windows', windowItem.id, 'widthFt', e.target.value)} className="w-full px-2 py-1 rounded-md border border-gray-300 text-xs" /></div>
                      <div className="col-span-2"><input type="number" min="1" step="0.1" value={windowItem.heightFt} onChange={(e) => updateRoomOpening(template.id, 'windows', windowItem.id, 'heightFt', e.target.value)} className="w-full px-2 py-1 rounded-md border border-gray-300 text-xs" /></div>
                      <div className="col-span-2"><input type="number" min="0" value={windowItem.count} onChange={(e) => updateRoomOpening(template.id, 'windows', windowItem.id, 'count', e.target.value)} className="w-full px-2 py-1 rounded-md border border-gray-300 text-xs" /></div>
                      <div className="col-span-2"><button type="button" onClick={() => removeRoomOpening(template.id, 'windows', windowItem.id)} className="w-full px-1 py-1 rounded-md border border-red-200 text-red-700 text-xs">Del</button></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-gray-200 p-4 space-y-3">
          <h3 className="text-sm font-semibold text-gray-800">Wall and Height Parameters</h3>
          <div className="grid grid-cols-3 gap-3">
            <label className="block"><span className="text-xs text-gray-600">Wall Height (ft)</span><input type="number" min="8" max="15" step="0.5" value={data.wallHeightFt ?? 10} onChange={(e) => onChange({ wallHeightFt: numberValue(e.target.value, 10) })} className="mt-1 w-full px-3 py-2 rounded-md border border-gray-300" /></label>
            <label className="block"><span className="text-xs text-gray-600">Ceiling Height (ft)</span><input type="number" min="8" max="15" step="0.5" value={data.ceilingHeightFt ?? ceiling.ceilingHeightFt} onChange={(e) => { const h = numberValue(e.target.value, 10); onChange({ ceilingHeightFt: h, ceilingConfig: { ...ceiling, ceilingHeightFt: h } }); }} className="mt-1 w-full px-3 py-2 rounded-md border border-gray-300" /></label>
            <label className="block"><span className="text-xs text-gray-600">Wall Thickness (in)</span><input type="number" min="4.5" max="13.5" step="0.5" value={data.wallThicknessIn ?? 9} onChange={(e) => onChange({ wallThicknessIn: numberValue(e.target.value, 9) })} className="mt-1 w-full px-3 py-2 rounded-md border border-gray-300" /></label>
          </div>
        </div>

        <div className="rounded-lg border border-gray-200 p-4 space-y-3">
          <h3 className="text-sm font-semibold text-gray-800">Floor Configuration</h3>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <label className="block"><span className="text-xs text-gray-600">Floor Type</span><select value={floor.floorType} onChange={(e) => updateFloorConfig('floorType', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300 bg-white"><option value="tiles">Tiles</option><option value="concrete">Concrete</option><option value="masonry">Masonry</option></select></label>
            <label className="block"><span className="text-xs text-gray-600">Finish Thickness (in)</span><input type="number" min="1" step="0.5" value={floor.finishThicknessIn} onChange={(e) => updateFloorConfig('finishThicknessIn', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
            <label className="block"><span className="text-xs text-gray-600">Tile L (mm)</span><input type="number" min="100" value={floor.tileLengthMm} onChange={(e) => updateFloorConfig('tileLengthMm', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
            <label className="block"><span className="text-xs text-gray-600">Tile W (mm)</span><input type="number" min="100" value={floor.tileWidthMm} onChange={(e) => updateFloorConfig('tileWidthMm', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
            <label className="block"><span className="text-xs text-gray-600">Tile Wastage (%)</span><input type="number" min="0" max="25" step="0.5" value={floor.tileWastagePercent} onChange={(e) => updateFloorConfig('tileWastagePercent', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
          </div>
        </div>

        <div className="rounded-lg border border-gray-200 p-4 space-y-3">
          <h3 className="text-sm font-semibold text-gray-800">Ceiling/Roof Configuration</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <label className="block"><span className="text-xs text-gray-600">Ceiling Type</span><select value={ceiling.ceilingType} onChange={(e) => updateCeilingConfig('ceilingType', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300 bg-white"><option value="rcc_slab">RCC Slab</option><option value="t_beam_girder">T-beam/Girder</option><option value="wooden">Wooden</option></select></label>
            <label className="block"><span className="text-xs text-gray-600">Ceiling Height (ft)</span><input type="number" min="8" step="0.5" value={ceiling.ceilingHeightFt} onChange={(e) => updateCeilingConfig('ceilingHeightFt', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
            <label className="block"><span className="text-xs text-gray-600">Slab Thickness (in)</span><input type="number" min="3" step="0.5" value={ceiling.slabThicknessIn} onChange={(e) => updateCeilingConfig('slabThicknessIn', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
            <label className="block"><span className="text-xs text-gray-600">Steel Grade</span><input type="text" value={ceiling.steelGrade} onChange={(e) => updateCeilingConfig('steelGrade', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
          </div>

          {(ceiling.ceilingType === 't_beam_girder' || data.constructionType === 'masonry_gader') && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 p-3 rounded-md bg-amber-50 border border-amber-200">
              <p className="col-span-full text-xs text-amber-800 font-semibold">T-beam/Girder parameters (editable engineering defaults)</p>
              <label className="block"><span className="text-xs text-gray-600">Bar Diameter (mm)</span><input type="number" min="8" step="1" value={ceiling.barDiameterMm} onChange={(e) => updateCeilingConfig('barDiameterMm', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
              <label className="block"><span className="text-xs text-gray-600">Bar Spacing (in)</span><input type="number" min="3" step="0.5" value={ceiling.barSpacingIn} onChange={(e) => updateCeilingConfig('barSpacingIn', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
              <label className="block"><span className="text-xs text-gray-600">Slab Thickness (in)</span><input type="number" min="4" step="0.5" value={ceiling.slabThicknessIn} onChange={(e) => updateCeilingConfig('slabThicknessIn', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-gray-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-800">Boundary Wall</h3>
            <label className="inline-flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={Boolean(boundary.enabled)} onChange={(e) => updateBoundary('enabled', e.target.checked)} /> Enable
            </label>
          </div>

          {boundary.enabled && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <label className="block"><span className="text-xs text-gray-600">Length (ft)</span><input type="number" min="10" value={boundary.plotLengthFt} onChange={(e) => updateBoundary('plotLengthFt', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
                <label className="block"><span className="text-xs text-gray-600">Width (ft)</span><input type="number" min="10" value={boundary.plotWidthFt} onChange={(e) => updateBoundary('plotWidthFt', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
                <label className="block"><span className="text-xs text-gray-600">Height (ft)</span><input type="number" min="5" step="0.5" value={boundary.heightFt} onChange={(e) => updateBoundary('heightFt', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
                <label className="block"><span className="text-xs text-gray-600">Thickness (in)</span><input type="number" min="4.5" step="0.5" value={boundary.thicknessIn} onChange={(e) => updateBoundary('thicknessIn', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
                <label className="block"><span className="text-xs text-gray-600">Foundation Depth (ft)</span><input type="number" min="1.5" step="0.5" value={boundary.foundationDepthFt} onChange={(e) => updateBoundary('foundationDepthFt', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
                <label className="block"><span className="text-xs text-gray-600">Foundation Width (ft)</span><input type="number" min="1" step="0.1" value={boundary.foundationWidthFt ?? 1.5} onChange={(e) => updateBoundary('foundationWidthFt', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
                <label className="block"><span className="text-xs text-gray-600">Material Type</span><select value={boundary.materialType} onChange={(e) => updateBoundary('materialType', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300 bg-white"><option value="masonry">Masonry</option><option value="block">Block</option><option value="rcc">RCC</option></select></label>
                <label className="block"><span className="text-xs text-gray-600">No. of Gates</span><input type="number" min="1" value={boundary.gatesCount ?? 1} onChange={(e) => updateBoundary('gatesCount', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <label className="block"><span className="text-xs text-gray-600">Gate Width (ft)</span><input type="number" min="0" step="0.5" value={boundary.gateWidthFt} onChange={(e) => updateBoundary('gateWidthFt', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
                <label className="block"><span className="text-xs text-gray-600">Gate Height (ft)</span><input type="number" min="0" step="0.5" value={boundary.gateHeightFt} onChange={(e) => updateBoundary('gateHeightFt', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-gray-300" /></label>
              </div>

              <div className="grid md:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between"><p className="text-xs font-semibold text-gray-700 uppercase">Boundary Doors/Gates</p><button type="button" onClick={() => addBoundaryOpening('boundaryDoors')} className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border border-gray-300"><Plus className="w-3 h-3" /> Add</button></div>
                  {(Array.isArray(boundary.boundaryDoors) ? boundary.boundaryDoors : []).map((door) => (
                    <div key={door.id} className="grid grid-cols-12 gap-1 items-end">
                      <div className="col-span-4"><input type="text" value={door.label} onChange={(e) => updateBoundaryOpening('boundaryDoors', door.id, 'label', e.target.value)} className="w-full px-2 py-1 rounded-md border border-gray-300 text-xs" /></div>
                      <div className="col-span-2"><input type="number" min="1" step="0.1" value={door.widthFt} onChange={(e) => updateBoundaryOpening('boundaryDoors', door.id, 'widthFt', e.target.value)} className="w-full px-2 py-1 rounded-md border border-gray-300 text-xs" /></div>
                      <div className="col-span-2"><input type="number" min="1" step="0.1" value={door.heightFt} onChange={(e) => updateBoundaryOpening('boundaryDoors', door.id, 'heightFt', e.target.value)} className="w-full px-2 py-1 rounded-md border border-gray-300 text-xs" /></div>
                      <div className="col-span-2"><input type="number" min="0" value={door.count} onChange={(e) => updateBoundaryOpening('boundaryDoors', door.id, 'count', e.target.value)} className="w-full px-2 py-1 rounded-md border border-gray-300 text-xs" /></div>
                      <div className="col-span-2"><button type="button" onClick={() => removeBoundaryOpening('boundaryDoors', door.id)} className="w-full px-1 py-1 rounded-md border border-red-200 text-red-700 text-xs">Del</button></div>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between"><p className="text-xs font-semibold text-gray-700 uppercase">Boundary Windows/Vents</p><button type="button" onClick={() => addBoundaryOpening('boundaryWindows')} className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border border-gray-300"><Plus className="w-3 h-3" /> Add</button></div>
                  {(Array.isArray(boundary.boundaryWindows) ? boundary.boundaryWindows : []).map((windowItem) => (
                    <div key={windowItem.id} className="grid grid-cols-12 gap-1 items-end">
                      <div className="col-span-4"><input type="text" value={windowItem.label} onChange={(e) => updateBoundaryOpening('boundaryWindows', windowItem.id, 'label', e.target.value)} className="w-full px-2 py-1 rounded-md border border-gray-300 text-xs" /></div>
                      <div className="col-span-2"><input type="number" min="1" step="0.1" value={windowItem.widthFt} onChange={(e) => updateBoundaryOpening('boundaryWindows', windowItem.id, 'widthFt', e.target.value)} className="w-full px-2 py-1 rounded-md border border-gray-300 text-xs" /></div>
                      <div className="col-span-2"><input type="number" min="1" step="0.1" value={windowItem.heightFt} onChange={(e) => updateBoundaryOpening('boundaryWindows', windowItem.id, 'heightFt', e.target.value)} className="w-full px-2 py-1 rounded-md border border-gray-300 text-xs" /></div>
                      <div className="col-span-2"><input type="number" min="0" value={windowItem.count} onChange={(e) => updateBoundaryOpening('boundaryWindows', windowItem.id, 'count', e.target.value)} className="w-full px-2 py-1 rounded-md border border-gray-300 text-xs" /></div>
                      <div className="col-span-2"><button type="button" onClick={() => removeBoundaryOpening('boundaryWindows', windowItem.id)} className="w-full px-1 py-1 rounded-md border border-red-200 text-red-700 text-xs">Del</button></div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Soil Type *</label>
          <select value={data.soil} onChange={(e) => onChange({ soil: e.target.value })} className="w-full px-4 py-3 rounded-lg border-2 border-gray-200 focus:border-indigo-500 focus:outline-none transition-colors bg-white">
            <option value="">Select soil type</option>
            <option value="sandy">Sandy - Light, loose soil</option>
            <option value="clay">Clay - Heavy, compact soil</option>
            <option value="rocky">Rocky - Hard, stable ground</option>
            <option value="mixed">Mixed - Combination of soil types</option>
          </select>
        </div>

        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <p className="text-sm text-green-800">
            <span className="font-semibold">Tip:</span> Suggested dimensions follow practical civil engineering norms and remain fully editable.
          </p>
        </div>
      </div>
    </div>
  );
}
