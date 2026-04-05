export interface ConstructionInput {
  constructionType: string;
  rooms: number;
  roomSize: { length: number; width: number };
  wallHeightFt?: number;
  wallThicknessIn?: number;
  doors?: OpeningInput[];
  windows?: OpeningInput[];
  openingDefaultsLocked?: boolean;
  soil: string;
  hazards: string[];
  location: {
    country: string;
    province: string;
    district: string;
  };
  rates?: ProvinceRateCard;
}

export interface OpeningInput {
  id: string;
  label: string;
  widthFt: number;
  heightFt: number;
  count: number;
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
  sand: number; // cubic feet
  aggregate: number; // cubic feet
  steel: number; // kg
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

export interface GeometryEstimate {
  perimeterPerRoomFt: number;
  totalWallPerimeterFt: number;
  wallHeightFt: number;
  wallThicknessIn: number;
  grossWallVolumeCft: number;
  openingsAreaSqFt: number;
  openingsVolumeCft: number;
  netWallVolumeCft: number;
}

const FT3_TO_M3 = 0.0283168;
const M3_TO_FT3 = 35.3147;
const CEMENT_BAG_VOLUME_M3 = 0.0347; // 50kg bag volume
const DEFAULT_WALL_HEIGHT_FT = 10;
const DEFAULT_WALL_THICKNESS_IN = 9;
const BRICK_DENSITY_PER_M3 = 500;
const MORTAR_SHARE = 0.27;
const MASONRY_MIX_CEMENT_PART = 1;
const MASONRY_MIX_SAND_PART = 6;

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

// Calculate total area
export function calculateArea(rooms: number, roomSize: { length: number; width: number }): number {
  return rooms * roomSize.length * roomSize.width;
}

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
  const rooms = Math.max(1, Number(input.rooms) || 1);
  const roomLength = Math.max(5, Number(input.roomSize?.length) || 10);
  const roomWidth = Math.max(5, Number(input.roomSize?.width) || 12);
  const wallHeightFt = Math.max(8, Number(input.wallHeightFt) || DEFAULT_WALL_HEIGHT_FT);
  const wallThicknessIn = Math.max(4.5, Number(input.wallThicknessIn) || DEFAULT_WALL_THICKNESS_IN);
  const wallThicknessFt = wallThicknessIn / 12;

  const perimeterPerRoomFt = 2 * (roomLength + roomWidth);
  const totalWallPerimeterFt = perimeterPerRoomFt * rooms;
  const grossWallVolumeCft = totalWallPerimeterFt * wallHeightFt * wallThicknessFt;

  const doorTotals = getOpeningTotals(input.doors ?? [], wallThicknessFt);
  const windowTotals = getOpeningTotals(input.windows ?? [], wallThicknessFt);
  const openingsAreaSqFt = doorTotals.areaSqFt + windowTotals.areaSqFt;
  const openingsVolumeCft = doorTotals.volumeCft + windowTotals.volumeCft;
  const netWallVolumeCft = Math.max(0, grossWallVolumeCft - openingsVolumeCft);

  return {
    perimeterPerRoomFt,
    totalWallPerimeterFt,
    wallHeightFt,
    wallThicknessIn,
    grossWallVolumeCft,
    openingsAreaSqFt,
    openingsVolumeCft,
    netWallVolumeCft,
  };
};

// Estimate materials using masonry wall volume and openings-adjusted geometry
export function estimateMaterials(
  geometry: GeometryEstimate,
  area: number,
  constructionType: string,
): MaterialEstimate {
  const masonryVolumeM3 = geometry.netWallVolumeCft * FT3_TO_M3;
  const mortarM3 = masonryVolumeM3 * MORTAR_SHARE;
  const mortarCft = mortarM3 * M3_TO_FT3;

  const mixTotal = MASONRY_MIX_CEMENT_PART + MASONRY_MIX_SAND_PART;
  const cementVolumeM3 = mortarM3 * (MASONRY_MIX_CEMENT_PART / mixTotal);
  const sandVolumeM3 = mortarM3 * (MASONRY_MIX_SAND_PART / mixTotal);

  let materials: MaterialEstimate = {
    bricks: Math.ceil(masonryVolumeM3 * BRICK_DENSITY_PER_M3),
    cementBags: Math.ceil(cementVolumeM3 / CEMENT_BAG_VOLUME_M3),
    sand: Math.ceil(sandVolumeM3 * M3_TO_FT3),
    aggregate: Math.ceil(Math.max(0, area * 0.2)),
    steel: 0,
    masonryVolumeM3: Number(masonryVolumeM3.toFixed(2)),
    mortarM3: Number(mortarM3.toFixed(2)),
    mortarCft: Math.ceil(mortarCft),
  };

  // Adjust based on construction type
  if (constructionType === 'rcc_frame') {
    materials.cementBags = Math.ceil(materials.cementBags * 1.4);
    materials.steel = Math.ceil(area * 2.2);
    materials.aggregate = Math.ceil(materials.aggregate * 1.45);
  } else if (constructionType === 'masonry_confined') {
    materials.cementBags = Math.ceil(materials.cementBags * 1.25);
    materials.steel = Math.ceil(area * 0.95);
    materials.aggregate = Math.ceil(materials.aggregate * 1.2);
  } else if (constructionType === 'mud_house') {
    materials.bricks = 0;
    materials.cementBags = Math.ceil(materials.cementBags * 0.35);
    materials.steel = 0;
    materials.aggregate = Math.ceil(materials.aggregate * 0.4);
  }

  return materials;
}

// Get foundation recommendation based on soil type
export function getFoundationRecommendation(
  soil: string,
  hazards: string[]
): FoundationRecommendation {
  const hasEarthquake = hazards.includes('earthquake');
  const hasFlood = hazards.includes('flood');

  if (soil === 'sandy') {
    return {
      type: 'Deep wide footing',
      depth: hasEarthquake ? '4-5 ft' : '3-4 ft',
      description: 'Sandy soil requires wider and deeper foundation to distribute load effectively.',
    };
  } else if (soil === 'clay') {
    return {
      type: 'Reinforced footing',
      depth: hasEarthquake ? '5-6 ft' : '4-5 ft',
      description: 'Clay soil needs reinforced foundation with proper moisture barrier to prevent settling.',
    };
  } else if (soil === 'rocky') {
    return {
      type: 'Shallow footing',
      depth: hasFlood ? '3-4 ft' : '2-3 ft',
      description: 'Rocky soil provides excellent bearing capacity, allowing for shallower foundation.',
    };
  } else {
    return {
      type: 'Mixed foundation',
      depth: hasEarthquake ? '4-5 ft' : '3-4 ft',
      description: 'Mixed soil requires careful analysis and moderate depth foundation.',
    };
  }
}

// Estimate labor and time from masonry quantity and productivity rates
export function estimateLabor(
  area: number,
  rooms: number,
  geometry: GeometryEstimate,
  constructionType: string,
  rates: ProvinceRateCard,
): LaborEstimate {
  const wallThicknessFt = geometry.wallThicknessIn / 12;
  const equivalentWallAreaSqFt = wallThicknessFt > 0 ? geometry.netWallVolumeCft / wallThicknessFt : 0;

  const baseWorkers = Math.max(
    3,
    Math.round((Math.max(area, equivalentWallAreaSqFt) / 100) * rates.laborRates.workersPer100SqFt),
  );
  const productivity = Math.max(1, rates.laborRates.productivitySqFtPerWorkerDay);

  const masonryDays = equivalentWallAreaSqFt / (baseWorkers * productivity);
  const constructionFactor =
    constructionType === 'rcc_frame'
      ? 1.45
      : constructionType === 'masonry_confined'
      ? 1.35
      : constructionType === 'mud_house'
      ? 1.15
      : 1.25;
  const durationDays = Math.max(6, Math.ceil(masonryDays * constructionFactor));

  const workerDisplayMin = Math.max(2, baseWorkers - (rooms > 3 ? 2 : 1));
  const workerDisplayMax = baseWorkers + (rooms > 3 ? 2 : 1);
  const dayDisplayMin = Math.max(5, durationDays - Math.ceil(durationDays * 0.15));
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
}

// Estimate cost (simplified)
export function estimateCost(materials: MaterialEstimate, labor: LaborEstimate, rates: ProvinceRateCard): number {
  const materialRates = rates.materialRates;

  const materialCost =
    materials.bricks * materialRates.brickPerPiece +
    materials.cementBags * materialRates.cementPerBag +
    materials.sand * materialRates.sandPerCft +
    materials.aggregate * materialRates.aggregatePerCft +
    materials.steel * materialRates.steelPerKg;

  return Math.ceil(materialCost + labor.totalLaborCost);
}

// Get construction steps
export function getConstructionSteps(): string[] {
  return [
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
}

// Get resilience tips based on hazards
export function getResilienceTips(
  hazards: string[],
  soil: string,
  constructionType: string
): { [key: string]: string[] } {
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
      tips['Earthquake Resilience'].push(
        'Extra attention: Clay soil amplifies seismic waves - use deeper reinforced foundation'
      );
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

  // General tips always included
  tips['General Best Practices'] = [
    'Use quality materials from certified suppliers',
    'Hire skilled masons with experience in local construction',
    'Ensure proper curing of concrete (minimum 7 days)',
    'Maintain construction quality control at each step',
    'Follow local building codes and regulations',
    'Keep construction site organized and safe',
  ];

  return tips;
}

// Main calculation function
export function calculateConstructionPlan(input: ConstructionInput): CalculationResult {
  const totalArea = calculateArea(input.rooms, input.roomSize);
  const appliedRates = resolveRateCard(input.rates, input.location?.province || DEFAULT_PROVINCE_RATES.province);
  const geometry = estimateGeometry(input);
  const materials = estimateMaterials(geometry, totalArea, input.constructionType);
  const foundation = getFoundationRecommendation(input.soil, input.hazards);
  const labor = estimateLabor(totalArea, input.rooms, geometry, input.constructionType, appliedRates);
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
