import type { ProvinceRateCard } from './calculator.ts';

const viteEnv = (import.meta as ImportMeta & { env?: Record<string, string> }).env ?? {};
const API_BASE_URL = String(viteEnv.VITE_API_BASE_URL ?? '')
  .trim()
  .replace(/\/+$/, '');
const API_ENDPOINT = API_BASE_URL
  ? `${API_BASE_URL}/api/smart-construction/province-rates`
  : '/api/smart-construction/province-rates';

const DEFAULT_RATE_CARD: ProvinceRateCard = {
  province: 'Punjab',
  country: 'Pakistan',
  currency: 'PKR',
  source: 'Fallback baseline',
  fetchedAt: new Date().toISOString(),
  materialRates: {
    brickPerPiece: 15,
    cementPerBag: 800,
    sandPerCft: 50,
    aggregatePerCft: 60,
    steelPerKg: 150,
    tilePerSqFt: 380,
    doorPerSqFt: 650,
    windowPerSqFt: 540,
    woodPerCft: 4200,
    plasterPerSqFt: 65,
    beamPerRft: 450,
  },
  laborRates: {
    dailyWageMason: 2500,
    dailyWageHelper: 1800,
    workersPer100SqFt: 2.4,
    productivitySqFtPerWorkerDay: 11,
  },
  notes: ['Using default baseline rates. You can edit these before calculating.'],
};

const asPositiveNumber = (value: unknown, fallback: number): number => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return fallback;
  return numeric;
};

const toStringArray = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item)).filter(Boolean);
};

const normalizeRateCard = (raw: unknown, province: string): ProvinceRateCard => {
  const payload = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const materialRatesRaw = payload.materialRates && typeof payload.materialRates === 'object'
    ? (payload.materialRates as Record<string, unknown>)
    : {};
  const laborRatesRaw = payload.laborRates && typeof payload.laborRates === 'object'
    ? (payload.laborRates as Record<string, unknown>)
    : {};

  return {
    province: String(payload.province ?? province),
    country: 'Pakistan',
    currency: 'PKR',
    source: String(payload.source ?? 'AI estimate'),
    fetchedAt: String(payload.fetchedAt ?? new Date().toISOString()),
    materialRates: {
      brickPerPiece: asPositiveNumber(materialRatesRaw.brickPerPiece, DEFAULT_RATE_CARD.materialRates.brickPerPiece),
      cementPerBag: asPositiveNumber(materialRatesRaw.cementPerBag, DEFAULT_RATE_CARD.materialRates.cementPerBag),
      sandPerCft: asPositiveNumber(materialRatesRaw.sandPerCft, DEFAULT_RATE_CARD.materialRates.sandPerCft),
      aggregatePerCft: asPositiveNumber(materialRatesRaw.aggregatePerCft, DEFAULT_RATE_CARD.materialRates.aggregatePerCft),
      steelPerKg: asPositiveNumber(materialRatesRaw.steelPerKg, DEFAULT_RATE_CARD.materialRates.steelPerKg),
      tilePerSqFt: asPositiveNumber(materialRatesRaw.tilePerSqFt, DEFAULT_RATE_CARD.materialRates.tilePerSqFt),
      doorPerSqFt: asPositiveNumber(materialRatesRaw.doorPerSqFt, DEFAULT_RATE_CARD.materialRates.doorPerSqFt),
      windowPerSqFt: asPositiveNumber(materialRatesRaw.windowPerSqFt, DEFAULT_RATE_CARD.materialRates.windowPerSqFt),
      woodPerCft: asPositiveNumber(materialRatesRaw.woodPerCft, DEFAULT_RATE_CARD.materialRates.woodPerCft),
      plasterPerSqFt: asPositiveNumber(materialRatesRaw.plasterPerSqFt, DEFAULT_RATE_CARD.materialRates.plasterPerSqFt),
      beamPerRft: asPositiveNumber(materialRatesRaw.beamPerRft, DEFAULT_RATE_CARD.materialRates.beamPerRft),
    },
    laborRates: {
      dailyWageMason: asPositiveNumber(laborRatesRaw.dailyWageMason, DEFAULT_RATE_CARD.laborRates.dailyWageMason),
      dailyWageHelper: asPositiveNumber(laborRatesRaw.dailyWageHelper, DEFAULT_RATE_CARD.laborRates.dailyWageHelper),
      workersPer100SqFt: asPositiveNumber(laborRatesRaw.workersPer100SqFt, DEFAULT_RATE_CARD.laborRates.workersPer100SqFt),
      productivitySqFtPerWorkerDay: asPositiveNumber(
        laborRatesRaw.productivitySqFtPerWorkerDay,
        DEFAULT_RATE_CARD.laborRates.productivitySqFtPerWorkerDay,
      ),
    },
    notes: toStringArray(payload.notes),
  };
};

export async function fetchProvinceRates(province: string): Promise<ProvinceRateCard> {
  const selectedProvince = String(province || 'Punjab').trim();

  try {
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ province: selectedProvince }),
    });

    if (!response.ok) {
      throw new Error(`Rate API returned ${response.status}`);
    }

    const payload = await response.json();
    return normalizeRateCard(payload, selectedProvince);
  } catch {
    return {
      ...DEFAULT_RATE_CARD,
      province: selectedProvince,
      fetchedAt: new Date().toISOString(),
    };
  }
}

export function getDefaultProvinceRateCard(province: string): ProvinceRateCard {
  return {
    ...DEFAULT_RATE_CARD,
    province: String(province || 'Punjab').trim(),
    fetchedAt: new Date().toISOString(),
  };
}
