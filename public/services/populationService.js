let image = null;
let geotiffApiPromise = null;
let rasterSource = 'Failed';

const S3_URL = 'https://pak-population-data.s3.eu-north-1.amazonaws.com/pak_cog.tif';
const LOCAL_URL = '/data/pak_cog.tif';

const rasterCache = new Map();
const MAX_RASTER_CACHE_ENTRIES = 400;
const RASTER_CHUNK_ROWS = 256;

const cityDensity = {
  Karachi: 20000,
  Lahore: 10000,
  Faisalabad: 7000,
  Gujranwala: 6000,
  Rawalpindi: 5000,
  Hyderabad: 4500,
  Multan: 4000,
  Peshawar: 3500,
  Islamabad: 2200,
  Quetta: 1500,
};

const defaultDensity = {
  urban: 5000,
  rural: 300,
};

const urbanRuralRatio = {
  Karachi: { urban: 0.95, rural: 0.05 },
  Lahore: { urban: 0.90, rural: 0.10 },
  Faisalabad: { urban: 0.75, rural: 0.25 },
  Rawalpindi: { urban: 0.70, rural: 0.30 },
  Islamabad: { urban: 0.65, rural: 0.35 },
  Peshawar: { urban: 0.60, rural: 0.40 },
  Quetta: { urban: 0.50, rural: 0.50 },
  Default: { urban: 0.40, rural: 0.60 },
};

async function getGeoTIFFApi() {
  if (geotiffApiPromise) return geotiffApiPromise;

  geotiffApiPromise = (async () => {
    const candidates = [
      'https://cdn.jsdelivr.net/npm/geotiff@2.1.3/+esm',
      'https://esm.sh/geotiff@2.1.3',
      '/node_modules/geotiff/dist-module/geotiff.js',
      '/node_modules/geotiff/dist-module/geotiff.min.js',
      'https://cdn.jsdelivr.net/npm/geotiff@2.1.3/dist-module/geotiff.min.js',
      'https://unpkg.com/geotiff@2.1.3/dist-module/geotiff.min.js',
    ];

    let lastError = null;
    for (const source of candidates) {
      try {
        const mod = await import(source);
        if (mod && typeof mod.fromUrl === 'function') return mod;
      } catch (error) {
        lastError = error;
      }
    }

    throw lastError || new Error('Failed to load geotiff module');
  })();

  return geotiffApiPromise;
}

async function openGeoTiffWithFallback(url) {
  const GeoTIFF = await getGeoTIFFApi();

  // Fast path: let geotiff stream/range if the origin supports it.
  try {
    const tiff = await GeoTIFF.fromUrl(url);
    const img = await tiff.getImage();
    if (img) return img;
  } catch (error) {
    console.warn(`GeoTIFF fromUrl failed for ${url}, trying full fetch fallback`, error);
  }

  // Compatibility path: full object download avoids range/CORS edge cases.
  const response = await fetch(url, { mode: 'cors', cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Failed to fetch raster ${url} (${response.status})`);
  }

  const buffer = await response.arrayBuffer();
  const tiff = await GeoTIFF.fromArrayBuffer(buffer);
  return tiff.getImage();
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function setRasterCache(key, value) {
  rasterCache.set(key, value);
  if (rasterCache.size > MAX_RASTER_CACHE_ENTRIES) {
    const oldestKey = rasterCache.keys().next().value;
    if (oldestKey !== undefined) {
      rasterCache.delete(oldestKey);
    }
  }
}

function getCity(location) {
  const raw = String(location || '').toLowerCase();
  if (!raw) return null;

  for (const city of Object.keys(cityDensity)) {
    if (raw.includes(city.toLowerCase())) {
      return city;
    }
  }

  return null;
}

export function getDensityPopulation(area, location) {
  const safeArea = Number(area);
  if (!Number.isFinite(safeArea) || safeArea <= 0) {
    return {
      total: 0,
      urban: 0,
      rural: 0,
      city: getCity(location) || 'Unknown',
    };
  }

  const city = getCity(location);
  const urbanDensity = city ? cityDensity[city] : defaultDensity.urban;
  const ruralDensity = defaultDensity.rural;
  const ratio = (city && urbanRuralRatio[city]) ? urbanRuralRatio[city] : urbanRuralRatio.Default;

  const urbanPop = safeArea * urbanDensity * ratio.urban;
  const ruralPop = safeArea * ruralDensity * ratio.rural;

  return {
    total: Math.round(urbanPop + ruralPop),
    urban: Math.round(urbanPop),
    rural: Math.round(ruralPop),
    city: city || 'Unknown',
  };
}

export async function loadPopulationData() {
  if (image) return true;

  try {
    image = await openGeoTiffWithFallback(S3_URL);
    rasterSource = 'S3';
    console.log('Loaded raster from S3');
    return true;
  } catch (err) {
    console.warn('S3 failed, using local:', err);

    try {
      image = await openGeoTiffWithFallback(LOCAL_URL);
      rasterSource = 'Local';
      console.log('Loaded raster locally');
      return true;
    } catch (e) {
      console.error('Raster load failed:', e);
      image = null;
      rasterSource = 'Failed';
      return false;
    }
  }
}

export function getRasterSourceStatus() {
  return rasterSource;
}

export async function getRasterPopulation(lat, lng, radiusKm) {
  const safeLat = Number(lat);
  const safeLng = Number(lng);
  const safeRadiusKm = Number(radiusKm);

  if (!Number.isFinite(safeLat) || !Number.isFinite(safeLng) || !Number.isFinite(safeRadiusKm) || safeRadiusKm <= 0) {
    return 0;
  }

  if (!image) {
    const loaded = await loadPopulationData();
    if (!loaded || !image) return 0;
  }

  const key = `${safeLat.toFixed(3)}-${safeLng.toFixed(3)}-${safeRadiusKm.toFixed(2)}`;
  if (rasterCache.has(key)) {
    return rasterCache.get(key);
  }

  try {
    const [originX, originY] = image.getOrigin();
    const [resXRaw, resYRaw] = image.getResolution();
    const resX = Number(resXRaw);
    const resY = Number(resYRaw);
    const width = Number(image.getWidth() || 0);
    const height = Number(image.getHeight() || 0);

    if (!Number.isFinite(resX) || !Number.isFinite(resY) || resX === 0 || resY === 0 || width <= 0 || height <= 0) {
      setRasterCache(key, 0);
      return 0;
    }

    const radiusDeg = safeRadiusKm / 111;

    const pxA = Math.floor((safeLng - radiusDeg - originX) / resX);
    const pxB = Math.floor((safeLng + radiusDeg - originX) / resX);
    const pyA = Math.floor((safeLat - radiusDeg - originY) / resY);
    const pyB = Math.floor((safeLat + radiusDeg - originY) / resY);

    const minX = clamp(Math.min(pxA, pxB), 0, width - 1);
    const maxX = clamp(Math.max(pxA, pxB), 1, width);
    const minY = clamp(Math.min(pyA, pyB), 0, height - 1);
    const maxY = clamp(Math.max(pyA, pyB), 1, height);

    if (maxX <= minX || maxY <= minY) {
      setRasterCache(key, 0);
      return 0;
    }

    let total = 0;

    // Read in bounded chunks to avoid large allocations that can crash the renderer.
    for (let y0 = minY; y0 < maxY; y0 += RASTER_CHUNK_ROWS) {
      const y1 = Math.min(maxY, y0 + RASTER_CHUNK_ROWS);
      const raster = await image.readRasters({
        window: [minX, y0, maxX, y1],
        samples: [0],
      });

      const band = Array.isArray(raster) ? raster[0] : raster;
      for (let i = 0; i < band.length; i += 1) {
        const value = Number(band[i]);
        if (value > 0) total += value;
      }
    }

    const rounded = Math.round(total);
    setRasterCache(key, rounded);
    return rounded;
  } catch (err) {
    console.error('Raster error:', err);
    setRasterCache(key, 0);
    return 0;
  }
}

export async function getBothPopulations(lat, lng, radiusKm, area, location) {
  const raster = await getRasterPopulation(lat, lng, radiusKm);
  const density = getDensityPopulation(area, location);
  const source = getRasterSourceStatus();

  return { raster, density, source };
}

export async function getPopulationInRadius(lat, lng, radiusKm) {
  return getRasterPopulation(lat, lng, radiusKm);
}

export async function calculatePopulationInRadius(lat, lng, radiusKm) {
  return getRasterPopulation(lat, lng, radiusKm);
}
