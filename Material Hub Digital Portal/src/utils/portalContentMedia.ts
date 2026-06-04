/**
 * Material Hub portal: resolve legacy `./assets/...` paths directly to canonical resilience360 S3.
 */

const DEFAULT_S3_PUBLIC_BASE = 'https://pak-population-data.s3.amazonaws.com'
const MATERIAL_HUBS_S3_PREFIX = 'resilience360/material-hubs'

const EXACT_ASSET_TO_S3: Record<string, string> = {
  'assets/guidance/bamboo-installation-guide.png': `${MATERIAL_HUBS_S3_PREFIX}/assets/guidance/bamboo-installation-guide.png`,
  'assets/guidance/cgi-sheet-roofing.png': `${MATERIAL_HUBS_S3_PREFIX}/assets/guidance/cgi-sheet-roofing.png`,
  'assets/guidance/disaster-resilient-rope-tying-methods.png':
    `${MATERIAL_HUBS_S3_PREFIX}/assets/guidance/disaster-resilient-rope-tying-methods.png`,
  'assets/guidance/durable-wooden-plank-assembly-guide.png':
    `${MATERIAL_HUBS_S3_PREFIX}/assets/guidance/durable-wooden-plank-assembly-guide.png`,
  'assets/guidance/eps-panel-fitting-guide.png': `${MATERIAL_HUBS_S3_PREFIX}/assets/guidance/eps-panel-fitting-guide.png`,
  'assets/guidance/pallet-handling-and-storage.png': `${MATERIAL_HUBS_S3_PREFIX}/assets/guidance/pallet-handling-and-storage.png`,
  'assets/guidance/polythene-sheet-installation-guide.png':
    `${MATERIAL_HUBS_S3_PREFIX}/assets/guidance/polythene-sheet-installation-guide.png`,
  'assets/guidance/steel-girder-placement-guide.png':
    `${MATERIAL_HUBS_S3_PREFIX}/assets/guidance/steel-girder-placement-guide.png`,
  'assets/guidance/wooden-stick-chick-mat-application.png':
    `${MATERIAL_HUBS_S3_PREFIX}/assets/guidance/wooden-stick-chick-mat-application.png`,
  'assets/hubs/gilgit.jpg': `${MATERIAL_HUBS_S3_PREFIX}/assets/hubs/gilgit.jpg`,
  'assets/hubs/muzaffargarh.jpg': `${MATERIAL_HUBS_S3_PREFIX}/assets/hubs/muzaffargarh.jpg`,
  'assets/hubs/sukkur.jpg': `${MATERIAL_HUBS_S3_PREFIX}/assets/hubs/sukkur.jpg`,
  'assets/materials/bamboo.jpg': `${MATERIAL_HUBS_S3_PREFIX}/assets/materials/bamboo.jpg`,
  'assets/materials/wooden-stick-chick-mat.jpg': `${MATERIAL_HUBS_S3_PREFIX}/assets/materials/wooden-stick-chick-mat.jpg`,
  'assets/materials/polythene-sheet.jpg': `${MATERIAL_HUBS_S3_PREFIX}/assets/materials/polythene-sheet.jpg`,
  'assets/materials/cotton-rope.jpg': `${MATERIAL_HUBS_S3_PREFIX}/assets/materials/cotton-rope.jpg`,
  'assets/materials/steel-girder.jpg': `${MATERIAL_HUBS_S3_PREFIX}/assets/materials/steel-girder.jpg`,
  'assets/materials/cgi-sheet.jpg': `${MATERIAL_HUBS_S3_PREFIX}/assets/materials/cgi-sheet.jpg`,
  'assets/materials/wooden-plank.jpg': `${MATERIAL_HUBS_S3_PREFIX}/assets/materials/wooden-plank.jpg`,
  'assets/materials/eps-panel.jpg': `${MATERIAL_HUBS_S3_PREFIX}/assets/materials/eps-panel.jpg`,
  'assets/materials/pallet.jpg': `${MATERIAL_HUBS_S3_PREFIX}/assets/materials/pallet.jpg`,
}

export const MEDIA_UNAVAILABLE_MESSAGE =
  'Content is temporarily unavailable. Please check your connection and try again.'

function buildS3PublicUrl(s3Key: string): string {
  const segments = s3Key
    .replace(/^\/+/, '')
    .split('/')
    .map((s) => encodeURIComponent(s))
    .join('/')
  return `${DEFAULT_S3_PUBLIC_BASE}/${segments}`
}

function normalizeAssetRef(ref: string): string {
  let s = String(ref ?? '').trim().replace(/\\/g, '/')
  if (s.startsWith('./')) s = s.slice(2)
  if (s.startsWith('/material-hubs/')) s = s.slice('/material-hubs/'.length)
  if (s.startsWith('/')) s = s.slice(1)
  return s
}

export function resolvePortalAssetUrl(localRef: string): string {
  const rel = normalizeAssetRef(localRef)
  const exact = EXACT_ASSET_TO_S3[rel]
  if (exact) return buildS3PublicUrl(exact)

  const lower = rel.toLowerCase()
  if (lower.startsWith('https://') && lower.includes('amazonaws.com/')) {
    const path = rel.slice(rel.indexOf('amazonaws.com/') + 'amazonaws.com/'.length).split('?')[0]
    try {
      return buildS3PublicUrl(decodeURIComponent(path))
    } catch {
      return buildS3PublicUrl(path)
    }
  }

  // Legacy same-origin fallback (UI shell only — content should come from S3)
  if (typeof window !== 'undefined') {
    const prefix =
      window.location.pathname.startsWith('/material-hubs') ? '/material-hubs' : ''
    try {
      return new URL(`${prefix}/${rel}`, window.location.origin).toString()
    } catch {
      return `${DEFAULT_S3_PUBLIC_BASE}/${rel}`
    }
  }
  return rel
}

export function resolvePortalAssetCandidates(localRef: string): string[] {
  const primary = resolvePortalAssetUrl(localRef)
  const out = [primary]
  const rel = normalizeAssetRef(localRef)
  const exact = EXACT_ASSET_TO_S3[rel]
  if (exact) {
    const direct = buildS3PublicUrl(exact)
    if (!out.includes(direct)) out.push(direct)
  }
  return out
}
