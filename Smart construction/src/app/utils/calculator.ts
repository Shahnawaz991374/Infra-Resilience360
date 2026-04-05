export interface ConstructionInput {
  constructionType: string;
  rooms: number;
  roomSize: { length: number; width: number };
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
  sand: number; // cubic feet
  aggregate: number; // cubic feet
  steel: number; // kg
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
  foundation: FoundationRecommendation;
  labor: LaborEstimate;
  estimatedCost: number;
  constructionSteps: string[];
  resilienceTips: {
    [key: string]: string[];
  };
  appliedRates: ProvinceRateCard;
}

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

// Estimate materials based on area and construction type
export function estimateMaterials(
  area: number,
  constructionType: string
): MaterialEstimate {
  const per100SqFt = {
    bricks: 500,
    cementBags: 1,
    sand: 50, // cubic feet
    aggregate: 40, // cubic feet
  };

  const multiplier = area / 100;
  
  let materials: MaterialEstimate = {
    bricks: Math.ceil(per100SqFt.bricks * multiplier),
    cementBags: Math.ceil(per100SqFt.cementBags * multiplier),
    sand: Math.ceil(per100SqFt.sand * multiplier),
    aggregate: Math.ceil(per100SqFt.aggregate * multiplier),
    steel: 0,
  };

  // Adjust based on construction type
  if (constructionType === 'rcc_frame') {
    materials.cementBags = Math.ceil(materials.cementBags * 1.5);
    materials.steel = Math.ceil(area * 2); // ~2 kg per sq ft
    materials.aggregate = Math.ceil(materials.aggregate * 1.3);
  } else if (constructionType === 'masonry_confined') {
    materials.cementBags = Math.ceil(materials.cementBags * 1.2);
    materials.steel = Math.ceil(area * 0.8);
  } else if (constructionType === 'mud_house') {
    materials.bricks = 0;
    materials.cementBags = Math.ceil(materials.cementBags * 0.3);
    materials.steel = 0;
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

// Estimate labor and time
export function estimateLabor(area: number, rooms: number, rates: ProvinceRateCard): LaborEstimate {
  const baseWorkers = Math.max(3, Math.round((area / 100) * rates.laborRates.workersPer100SqFt));
  const productivity = Math.max(1, rates.laborRates.productivitySqFtPerWorkerDay);
  const durationDays = Math.max(5, Math.ceil(area / (baseWorkers * productivity)));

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
  const materials = estimateMaterials(totalArea, input.constructionType);
  const foundation = getFoundationRecommendation(input.soil, input.hazards);
  const labor = estimateLabor(totalArea, input.rooms, appliedRates);
  const estimatedCost = estimateCost(materials, labor, appliedRates);
  const constructionSteps = getConstructionSteps();
  const resilienceTips = getResilienceTips(input.hazards, input.soil, input.constructionType);

  return {
    totalArea,
    materials,
    foundation,
    labor,
    estimatedCost,
    constructionSteps,
    resilienceTips,
    appliedRates,
  };
}
