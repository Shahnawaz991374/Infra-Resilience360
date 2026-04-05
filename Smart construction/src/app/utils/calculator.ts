export interface OpeningInput {
  id: string;
  label: string;
  widthFt: number;
  heightFt: number;
  count: number;
}

export interface RoomTemplateInput {
  id: string;
  roomType: string;
  lengthFt: number;
  widthFt: number;
  count: number;
}

export interface BoundaryWallConfig {
  enabled: boolean;
  plotLengthFt: number;
  plotWidthFt: number;
  heightFt: number;
  thicknessIn: number;
  foundationDepthFt: number;
  materialType: 'masonry' | 'block' | 'rcc';
  gateWidthFt: number;
  gateHeightFt: number;
}

export interface ConstructionInput {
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
  hazards: string[];
  location: {
    country: string;
    province: string;
    district: string;
  };
  rates?: ProvinceRateCard;
}

export interface ProvinceRateCard {
  province: string;
  country: string;
  currency: string;
  source: string;
  fetchedAt: string;
  materialRates: {
    brickPerPiece: number;
    cementPerBag: number;
    sandPerCft: number;
    aggregatePerCft: number;
    steelPerKg: number;
  };
  laborRates: {
    dailyWageMason: number;
    dailyWageHelper: number;
    workersPer100SqFt: number;
    productivitySqFtPerWorkerDay: number;
  };
  notes: string[];
}

const DEFAULT_PROVINCE_RATES: ProvinceRateCard = {
  province: 'Punjab',
  country: 'Pakistan',
  currency: 'PKR',
  source: 'Default baseline',
  fetchedAt: new Date().toISOString(),
  materialRates: {
    brickPerPiece: 15,
    cementPerBag: 800,
    sandPerCft: 50,
    aggregatePerCft: 60,
    steelPerKg: 150,
  },
  laborRates: {
    dailyWageMason: 2500,
    dailyWageHelper: 1800,
    workersPer100SqFt: 2.4,
    productivitySqFtPerWorkerDay: 11,
  },
  notes: [],
};

export interface MaterialEstimate {
  bricks: number;
  cementBags: number;
  sand: number;
  aggregate: number;
  steel: number;
  mortarM3: number;
  mortarCft: number;
  masonryVolumeM3: number;
}

export interface FoundationRecommendation {
  type: string;
  depth: string;
  description: string;
}

export interface LaborEstimate {
  workers: string;
  days: string;
  workerCount: number;
  durationDays: number;
  totalLaborCost: number;
}

export interface GeometryEstimate {
  houseWallVolumeCft: number;
  boundaryWallVolumeCft: number;
  boundaryFoundationVolumeCft: number;
  openingsAreaSqFt: number;
  openingsVolumeCft: number;
  netHouseWallVolumeCft: number;
  netBoundaryWallVolumeCft: number;
  netTotalMasonryVolumeCft: number;
}

export interface CalculationResult {
  totalArea: number;
  materials: MaterialEstimate;
  geometry: GeometryEstimate;
  foundation: FoundationRecommendation;
  labor: LaborEstimate;
  estimatedCost: number;
  constructionSteps: string[];
  resilienceTips: {
    [key: string]: string[];
  };
  appliedRates: ProvinceRateCard;
}

const FT3_TO_M3 = 0.0283168;
const M3_TO_FT3 = 35.3147;
const CEMENT_BAG_VOLUME_M3 = 0.0347;
const DEFAULT_WALL_HEIGHT_FT = 10;
const DEFAULT_WALL_THICKNESS_IN = 9;
const BRICK_DENSITY_PER_M3 = 500;
const MORTAR_SHARE = 0.27;
const MASONRY_MIX_CEMENT_PART = 1;
const MASONRY_MIX_SAND_PART = 6;
const CONCRETE_DRY_FACTOR = 1.54;

const asPositiveNumber = (value: unknown, fallback: number): number => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return fallback;
  return numeric;
};

const resolveRateCard = (rateCard: ProvinceRateCard | undefined, province: string): ProvinceRateCard => {
  if (!rateCard) {
    return {
      ...DEFAULT_PROVINCE_RATES,
      province: province || DEFAULT_PROVINCE_RATES.province,
      fetchedAt: new Date().toISOString(),
    };
  }

  return {
    ...DEFAULT_PROVINCE_RATES,
    ...rateCard,
    province: String(rateCard.province || province || DEFAULT_PROVINCE_RATES.province),
    country: 'Pakistan',
    currency: 'PKR',
    materialRates: {
      brickPerPiece: asPositiveNumber(rateCard.materialRates?.brickPerPiece, DEFAULT_PROVINCE_RATES.materialRates.brickPerPiece),
      cementPerBag: asPositiveNumber(rateCard.materialRates?.cementPerBag, DEFAULT_PROVINCE_RATES.materialRates.cementPerBag),
      sandPerCft: asPositiveNumber(rateCard.materialRates?.sandPerCft, DEFAULT_PROVINCE_RATES.materialRates.sandPerCft),
      aggregatePerCft: asPositiveNumber(rateCard.materialRates?.aggregatePerCft, DEFAULT_PROVINCE_RATES.materialRates.aggregatePerCft),
      steelPerKg: asPositiveNumber(rateCard.materialRates?.steelPerKg, DEFAULT_PROVINCE_RATES.materialRates.steelPerKg),
    },
    laborRates: {
      dailyWageMason: asPositiveNumber(rateCard.laborRates?.dailyWageMason, DEFAULT_PROVINCE_RATES.laborRates.dailyWageMason),
      dailyWageHelper: asPositiveNumber(rateCard.laborRates?.dailyWageHelper, DEFAULT_PROVINCE_RATES.laborRates.dailyWageHelper),
      workersPer100SqFt: asPositiveNumber(rateCard.laborRates?.workersPer100SqFt, DEFAULT_PROVINCE_RATES.laborRates.workersPer100SqFt),
      productivitySqFtPerWorkerDay: asPositiveNumber(
        rateCard.laborRates?.productivitySqFtPerWorkerDay,
        DEFAULT_PROVINCE_RATES.laborRates.productivitySqFtPerWorkerDay,
      ),
    },
    notes: Array.isArray(rateCard.notes) ? rateCard.notes.map((item) => String(item)) : [],
  };
};

const normalizeRoomTemplates = (input: ConstructionInput): RoomTemplateInput[] => {
  const templates = (input.roomTemplates ?? []).filter((item) => (Number(item.count) || 0) > 0);
  if (templates.length > 0) {
    return templates.map((item) => ({
      ...item,
      lengthFt: Math.max(4, Number(item.lengthFt) || 10),
      widthFt: Math.max(4, Number(item.widthFt) || 10),
      count: Math.max(1, Number(item.count) || 1),
    }));
  }

  const rooms = Math.max(1, Number(input.totalRooms ?? input.rooms) || 1);
  const length = Math.max(5, Number(input.roomSize?.length) || 10);
  const width = Math.max(5, Number(input.roomSize?.width) || 12);
  return [
    {
      id: 'main-template-fallback',
      roomType: 'Main Room',
      lengthFt: length,
      widthFt: width,
      count: rooms,
    },
  ];
};

const getOpeningTotals = (openings: OpeningInput[], wallThicknessFt: number): { areaSqFt: number; volumeCft: number } => {
  return openings.reduce(
    (acc, opening) => {
      const width = Math.max(0, Number(opening.widthFt) || 0);
      const height = Math.max(0, Number(opening.heightFt) || 0);
      const count = Math.max(0, Number(opening.count) || 0);
      acc.areaSqFt += width * height * count;
      acc.volumeCft += width * height * wallThicknessFt * count;
      return acc;
    },
    { areaSqFt: 0, volumeCft: 0 },
  );
};

const estimateGeometry = (input: ConstructionInput): GeometryEstimate => {
  const roomTemplates = normalizeRoomTemplates(input);
  const wallHeightFt = Math.max(8, Number(input.wallHeightFt) || DEFAULT_WALL_HEIGHT_FT);
  const wallThicknessIn = Math.max(4.5, Number(input.wallThicknessIn) || DEFAULT_WALL_THICKNESS_IN);
  const wallThicknessFt = wallThicknessIn / 12;

  const houseWallVolumeCft = roomTemplates.reduce((sum, room) => {
    const perimeter = 2 * (room.lengthFt + room.widthFt);
    return sum + perimeter * wallHeightFt * wallThicknessFt * room.count;
  }, 0);

  const openingTotals = getOpeningTotals([...(input.doors ?? []), ...(input.windows ?? [])], wallThicknessFt);
  const netHouseWallVolumeCft = Math.max(0, houseWallVolumeCft - openingTotals.volumeCft);

  const boundary = input.boundaryWall;
  let boundaryWallVolumeCft = 0;
  let boundaryFoundationVolumeCft = 0;
  let netBoundaryWallVolumeCft = 0;

  if (boundary?.enabled) {
    const plotLengthFt = Math.max(10, Number(boundary.plotLengthFt) || 40);
    const plotWidthFt = Math.max(10, Number(boundary.plotWidthFt) || 30);
    const perimeter = 2 * (plotLengthFt + plotWidthFt);
    const boundaryHeightFt = Math.max(5, Number(boundary.heightFt) || 7);
    const boundaryThicknessFt = Math.max(4.5, Number(boundary.thicknessIn) || 9) / 12;
    const gateWidthFt = Math.max(0, Number(boundary.gateWidthFt) || 10);
    const gateHeightFt = Math.max(0, Number(boundary.gateHeightFt) || 7);

    boundaryWallVolumeCft = perimeter * boundaryHeightFt * boundaryThicknessFt;
    const gateVolume = gateWidthFt * gateHeightFt * boundaryThicknessFt;
    netBoundaryWallVolumeCft = Math.max(0, boundaryWallVolumeCft - gateVolume);

    const foundationDepthFt = Math.max(1.5, Number(boundary.foundationDepthFt) || 3);
    const foundationThicknessFt = boundaryThicknessFt * 1.5;
    boundaryFoundationVolumeCft = perimeter * foundationDepthFt * foundationThicknessFt;
  }

  const netTotalMasonryVolumeCft = netHouseWallVolumeCft + netBoundaryWallVolumeCft;

  return {
    houseWallVolumeCft,
    boundaryWallVolumeCft,
    boundaryFoundationVolumeCft,
    openingsAreaSqFt: openingTotals.areaSqFt,
    openingsVolumeCft: openingTotals.volumeCft,
    netHouseWallVolumeCft,
    netBoundaryWallVolumeCft,
    netTotalMasonryVolumeCft,
  };
};

const estimateMaterials = (
  geometry: GeometryEstimate,
  totalArea: number,
  constructionType: string,
  boundaryWall: BoundaryWallConfig | undefined,
): MaterialEstimate => {
  const masonryVolumeM3 = geometry.netTotalMasonryVolumeCft * FT3_TO_M3;
  const mortarM3 = masonryVolumeM3 * MORTAR_SHARE;
  const mortarCft = mortarM3 * M3_TO_FT3;

  const mixTotal = MASONRY_MIX_CEMENT_PART + MASONRY_MIX_SAND_PART;
  const cementVolumeFromMortarM3 = mortarM3 * (MASONRY_MIX_CEMENT_PART / mixTotal);
  const sandVolumeFromMortarM3 = mortarM3 * (MASONRY_MIX_SAND_PART / mixTotal);

  const boundaryConcreteM3 = geometry.boundaryFoundationVolumeCft * FT3_TO_M3;
  const concreteBaseM3 = boundaryConcreteM3 + (constructionType === 'rcc_frame' ? totalArea * 0.12 * FT3_TO_M3 : 0);
  const concreteDryM3 = concreteBaseM3 * CONCRETE_DRY_FACTOR;
  const cementVolumeFromConcreteM3 = concreteDryM3 * (1 / 7);
  const sandVolumeFromConcreteM3 = concreteDryM3 * (2 / 7);
  const aggregateVolumeFromConcreteM3 = concreteDryM3 * (4 / 7);

  let bricks = Math.ceil(masonryVolumeM3 * BRICK_DENSITY_PER_M3);
  if (boundaryWall?.enabled && boundaryWall.materialType === 'block') {
    bricks = Math.ceil(bricks * 0.7);
  }
  if (constructionType === 'mud_house') {
    bricks = Math.ceil(bricks * 0.3);
  }

  let steel = 0;
  if (constructionType === 'rcc_frame') {
    steel += Math.ceil(totalArea * 2.2);
  } else if (constructionType === 'masonry_confined') {
    steel += Math.ceil(totalArea * 0.95);
  }
  if (boundaryWall?.enabled && boundaryWall.materialType === 'rcc') {
    steel += Math.ceil(boundaryConcreteM3 * 35);
  }

  return {
    bricks,
    cementBags: Math.ceil((cementVolumeFromMortarM3 + cementVolumeFromConcreteM3) / CEMENT_BAG_VOLUME_M3),
    sand: Math.ceil((sandVolumeFromMortarM3 + sandVolumeFromConcreteM3) * M3_TO_FT3),
    aggregate: Math.ceil(Math.max(aggregateVolumeFromConcreteM3 * M3_TO_FT3, totalArea * 0.2)),
    steel,
    masonryVolumeM3: Number(masonryVolumeM3.toFixed(2)),
    mortarM3: Number(mortarM3.toFixed(2)),
    mortarCft: Math.ceil(mortarCft),
  };
};

const calculateTotalArea = (input: ConstructionInput): number => {
  const fromTemplates = normalizeRoomTemplates(input).reduce((sum, room) => sum + room.lengthFt * room.widthFt * room.count, 0);
  const plot = Math.max(0, Number(input.totalPlotAreaSqFt) || 0);
  if (plot > 0) {
    return Math.min(plot, fromTemplates > 0 ? fromTemplates : plot);
  }
  return fromTemplates;
};

const estimateLabor = (
  totalArea: number,
  totalRooms: number,
  geometry: GeometryEstimate,
  constructionType: string,
  rates: ProvinceRateCard,
): LaborEstimate => {
  const wallWorkSqFt = geometry.netHouseWallVolumeCft / (DEFAULT_WALL_THICKNESS_IN / 12);
  const boundaryWorkSqFt = geometry.netBoundaryWallVolumeCft / (DEFAULT_WALL_THICKNESS_IN / 12);
  const foundationWorkSqFt = geometry.boundaryFoundationVolumeCft / ((DEFAULT_WALL_THICKNESS_IN / 12) * 1.5);
  const equivalentWorkAreaSqFt = Math.max(totalArea, wallWorkSqFt + boundaryWorkSqFt + foundationWorkSqFt);

  const baseWorkers = Math.max(3, Math.round((equivalentWorkAreaSqFt / 100) * rates.laborRates.workersPer100SqFt));
  const productivity = Math.max(1, rates.laborRates.productivitySqFtPerWorkerDay);

  const baseDays = equivalentWorkAreaSqFt / (baseWorkers * productivity);
  const complexityFactor =
    constructionType === 'rcc_frame'
      ? 1.45
      : constructionType === 'masonry_confined'
      ? 1.35
      : constructionType === 'mud_house'
      ? 1.1
      : 1.25;

  const durationDays = Math.max(7, Math.ceil(baseDays * complexityFactor));
  const workerDisplayMin = Math.max(2, baseWorkers - (totalRooms > 4 ? 2 : 1));
  const workerDisplayMax = baseWorkers + (totalRooms > 4 ? 2 : 1);
  const dayDisplayMin = Math.max(6, durationDays - Math.ceil(durationDays * 0.15));
  const dayDisplayMax = durationDays + Math.ceil(durationDays * 0.15);
  const averageDailyWage = (rates.laborRates.dailyWageMason + rates.laborRates.dailyWageHelper) / 2;
  const totalLaborCost = Math.ceil(baseWorkers * durationDays * averageDailyWage);

  return {
    workers: `${workerDisplayMin}-${workerDisplayMax} workers`,
    days: `${dayDisplayMin}-${dayDisplayMax} days`,
    workerCount: baseWorkers,
    durationDays,
    totalLaborCost,
  };
};

const estimateCost = (materials: MaterialEstimate, labor: LaborEstimate, rates: ProvinceRateCard): number => {
  const materialRates = rates.materialRates;
  const materialCost =
    materials.bricks * materialRates.brickPerPiece +
    materials.cementBags * materialRates.cementPerBag +
    materials.sand * materialRates.sandPerCft +
    materials.aggregate * materialRates.aggregatePerCft +
    materials.steel * materialRates.steelPerKg;
  return Math.ceil(materialCost + labor.totalLaborCost);
};

const getFoundationRecommendation = (soil: string, hazards: string[]): FoundationRecommendation => {
  const hasEarthquake = hazards.includes('earthquake');
  const hasFlood = hazards.includes('flood');

  if (soil === 'sandy') {
    return {
      type: 'Deep wide footing',
      depth: hasEarthquake ? '4-5 ft' : '3-4 ft',
      description: 'Sandy soil requires wider and deeper foundation to distribute load effectively.',
    };
  }
  if (soil === 'clay') {
    return {
      type: 'Reinforced footing',
      depth: hasEarthquake ? '5-6 ft' : '4-5 ft',
      description: 'Clay soil needs reinforced foundation with proper moisture barrier to prevent settling.',
    };
  }
  if (soil === 'rocky') {
    return {
      type: 'Shallow footing',
      depth: hasFlood ? '3-4 ft' : '2-3 ft',
      description: 'Rocky soil provides excellent bearing capacity, allowing for shallower foundation.',
    };
  }
  return {
    type: 'Mixed foundation',
    depth: hasEarthquake ? '4-5 ft' : '3-4 ft',
    description: 'Mixed soil requires careful analysis and moderate depth foundation.',
  };
};

const getConstructionSteps = (): string[] => [
  'Site Clearing - Remove vegetation, debris, and level the ground',
  'Layout Marking - Mark foundation lines and room boundaries',
  'Excavation - Dig foundation trenches to required depth',
  'Foundation - Pour concrete foundation with reinforcement',
  'Plinth Beam - Construct reinforced plinth level beam',
  'Wall Construction - Build walls with proper bonding pattern',
  'Lintel Level - Install lintels above doors and windows',
  'Roof Installation - Construct roof structure (Gader/T-beam/RCC)',
  'Plastering - Apply cement plaster to walls (internal & external)',
  'Finishing - Install doors, windows, flooring, and paint',
];

const getResilienceTips = (
  hazards: string[],
  soil: string,
  _constructionType: string,
): { [key: string]: string[] } => {
  const tips: { [key: string]: string[] } = {};

  if (hazards.includes('earthquake')) {
    tips['Earthquake Resilience'] = [
      'Add horizontal bands at plinth, lintel, and roof levels',
      'Provide corner reinforcement at all wall junctions',
      'Avoid heavy roofs - use lightweight materials',
      'Ensure symmetrical layout to distribute seismic forces',
      'Use proper anchoring between walls and roof',
      'Keep building height moderate (preferably single story)',
    ];
    if (soil === 'clay') {
      tips['Earthquake Resilience'].push('Extra attention: Clay soil amplifies seismic waves - use deeper reinforced foundation');
    }
  }

  if (hazards.includes('flood')) {
    tips['Flood Protection'] = [
      'Raise plinth level by 2-4 feet above ground',
      'Use waterproof materials for foundation and plinth',
      'Ensure proper drainage slope away from building',
      'Install raised electrical outlets above flood level',
      'Use flood-resistant materials for lower walls',
      'Create proper drainage channels around the house',
    ];
  }

  if (hazards.includes('fire')) {
    tips['Fire Safety'] = [
      'Use fire-resistant materials for walls and roof',
      'Keep kitchen area separated with fire-resistant partition',
      'Ensure proper electrical wiring with safety measures',
      'Provide adequate ventilation to prevent gas accumulation',
      'Maintain safe distance from stoves to combustible materials',
      'Plan emergency exits from all rooms',
    ];
  }

  if (hazards.includes('heatwave')) {
    tips['Heatwave Protection'] = [
      'Install roof insulation (thermocol/mineral wool)',
      'Provide adequate cross-ventilation with multiple windows',
      'Use reflective white coating on roof',
      'Create shaded outdoor spaces with proper orientation',
      'Use heat-resistant materials for roof construction',
      'Plant trees around the house for natural cooling',
    ];
  }

  if (hazards.includes('wind')) {
    tips['Wind/Storm Protection'] = [
      'Use strong roof anchoring with proper tie-downs',
      'Provide cross bracing in roof structure',
      'Ensure proper connection between roof and walls',
      'Use aerodynamic roof design (sloped, not flat)',
      'Secure doors and windows with strong frames',
      'Avoid large overhangs that can catch wind',
    ];
  }

  tips['General Best Practices'] = [
    'Use quality materials from certified suppliers',
    'Hire skilled masons with experience in local construction',
    'Ensure proper curing of concrete (minimum 7 days)',
    'Maintain construction quality control at each step',
    'Follow local building codes and regulations',
    'Keep construction site organized and safe',
  ];

  return tips;
};

export function calculateConstructionPlan(input: ConstructionInput): CalculationResult {
  const totalArea = calculateTotalArea(input);
  const totalRooms = Math.max(1, Number(input.totalRooms ?? input.rooms) || 1);
  const appliedRates = resolveRateCard(input.rates, input.location?.province || DEFAULT_PROVINCE_RATES.province);
  const geometry = estimateGeometry(input);
  const materials = estimateMaterials(geometry, totalArea, input.constructionType, input.boundaryWall);
  const foundation = getFoundationRecommendation(input.soil, input.hazards);
  const labor = estimateLabor(totalArea, totalRooms, geometry, input.constructionType, appliedRates);
  const estimatedCost = estimateCost(materials, labor, appliedRates);
  const constructionSteps = getConstructionSteps();
  const resilienceTips = getResilienceTips(input.hazards, input.soil, input.constructionType);

  return {
    totalArea,
    materials,
    geometry,
    foundation,
    labor,
    estimatedCost,
    constructionSteps,
    resilienceTips,
    appliedRates,
  };
}
