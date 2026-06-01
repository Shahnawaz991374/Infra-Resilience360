/**
 * Material Hub portal: resolve legacy `./assets/...` paths to S3 via parent API proxy.
 */

const DEFAULT_S3_PUBLIC_BASE = 'https://pak-population-data.s3.eu-north-1.amazonaws.com'

const EXACT_ASSET_TO_S3: Record<string, string> = {
  'assets/guidance/bamboo-installation-guide.png':
    'universal-cms/portals/material-hubs/material-hubs-guidance-bamboo-installation/bamboo-installation-guide.png',
  'assets/guidance/cgi-sheet-roofing.png':
    'universal-cms/portals/material-hubs/material-hubs-guidance-cgi-sheet-roofing/cgi-sheet-roofing.png',
  'assets/guidance/disaster-resilient-rope-tying-methods.png':
    'universal-cms/portals/material-hubs/material-hubs-guidance-rope-tying/disaster-resilient-rope-tying-methods.png',
  'assets/guidance/durable-wooden-plank-assembly-guide.png':
    'universal-cms/portals/material-hubs/material-hubs-guidance-wooden-plank/durable-wooden-plank-assembly-guide.png',
  'assets/guidance/eps-panel-fitting-guide.png':
    'universal-cms/portals/material-hubs/material-hubs-guidance-eps-panel/eps-panel-fitting-guide.png',
  'assets/guidance/pallet-handling-and-storage.png':
    'universal-cms/portals/material-hubs/material-hubs-guidance-pallet/pallet-handling-and-storage.png',
  'assets/guidance/polythene-sheet-installation-guide.png':
    'universal-cms/portals/material-hubs/material-hubs-guidance-polythene-sheet/polythene-sheet-installation-guide.png',
  'assets/guidance/steel-girder-placement-guide.png':
    'universal-cms/portals/material-hubs/material-hubs-guidance-steel-girder/steel-girder-placement-guide.png',
  'assets/guidance/wooden-stick-chick-mat-application.png':
    'universal-cms/portals/material-hubs/material-hubs-guidance-chick-mat/wooden-stick-chick-mat-application.png',
  'assets/hubs/gilgit.jpg': 'universal-cms/portals/material-hubs/material-hubs-gilgit/gilgit.jpg',
  'assets/hubs/muzaffargarh.jpg': 'universal-cms/portals/material-hubs/material-hubs-muzaffargarh/muzaffargarh.jpg',
  'assets/hubs/sukkur.jpg': 'universal-cms/portals/material-hubs/material-hubs-sukkur/sukkur.jpg',
  'assets/materials/bamboo.jpg': 'universal-cms/portals/material-hubs/material-hubs-bamboo/bamboo.jpg',
  'assets/materials/wooden-stick-chick-mat.jpg':
    'universal-cms/portals/material-hubs/material-hubs-wooden-stick-chick-mat/wooden-stick-chick-mat.jpg',
  'assets/materials/polythene-sheet.jpg':
    'universal-cms/portals/material-hubs/material-hubs-polythene-sheet/polythene-sheet.jpg',
  'assets/materials/cotton-rope.jpg': 'universal-cms/portals/material-hubs/material-hubs-cotton-rope/cotton-rope.jpg',
  'assets/materials/steel-girder.jpg': 'universal-cms/portals/material-hubs/material-hubs-steel-girder/steel-girder.jpg',
  'assets/materials/cgi-sheet.jpg': 'universal-cms/portals/material-hubs/material-hubs-cgi-sheet/cgi-sheet.jpg',
  'assets/materials/wooden-plank.jpg': 'universal-cms/portals/material-hubs/material-hubs-wooden-plank/wooden-plank.jpg',
  'assets/materials/eps-panel.jpg': 'universal-cms/portals/material-hubs/material-hubs-eps-panel/eps-panel.jpg',
  'assets/materials/pallet.jpg': 'universal-cms/portals/material-hubs/material-hubs-pallet/pallet.jpg',
}

export const MEDIA_UNAVAILABLE_MESSAGE =
  'Content is temporarily unavailable. Please check your connection and try again.'

function readPortalApiBaseHint(): string {
  if (typeof window === 'undefined') return ''
  try {
    const p = new URLSearchParams(window.location.search)
    const raw = String(p.get('r360_api_base') || '').trim().replace(/\/+$/, '')
    if (!raw || !/^https?:\/\//i.test(raw)) return ''
    return raw
  } catch {
    return ''
  }
}

function buildApiMediaUrl(path: string): string {
  const hint = readPortalApiBaseHint()
  if (hint) return `${hint}${path}`
  if (typeof window === 'undefined') return path
  try {
    return new URL(path, window.location.origin).toString()
  } catch {
    return path
  }
}

function buildS3ProxyUrl(s3Key: string): string {
  const segments = s3Key
    .replace(/^\/+/, '')
    .split('/')
    .map((s) => encodeURIComponent(s))
    .join('/')
  return buildApiMediaUrl(`/api/media/s3/${segments}`)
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
  if (exact) return buildS3ProxyUrl(exact)

  const lower = rel.toLowerCase()
  if (lower.startsWith('https://') && lower.includes('amazonaws.com/')) {
    const path = rel.slice(rel.indexOf('amazonaws.com/') + 'amazonaws.com/'.length).split('?')[0]
    try {
      return buildS3ProxyUrl(decodeURIComponent(path))
    } catch {
      return buildS3ProxyUrl(path)
    }
  }

  if (rel.startsWith('/api/media/s3/') || rel.startsWith('api/media/s3/')) {
    const path = rel.startsWith('/') ? rel : `/${rel}`
    return buildApiMediaUrl(path)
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
    const direct = `${DEFAULT_S3_PUBLIC_BASE}/${exact}`
    if (!out.includes(direct)) out.push(direct)
  }
  return out
}
