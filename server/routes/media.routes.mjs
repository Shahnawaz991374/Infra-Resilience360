import { respondPublicDisasterMediaPresign } from '../controllers/cms.controller.mjs'
import { listAllObjectKeysUnderPrefix, normalizeS3ObjectKey, streamS3ObjectToResponse } from '../s3CmsHelpers.mjs'

const safeString = (v) => String(v ?? '').trim()

function decodeS3PathPathParam(rawPath) {
  const raw = safeString(rawPath)
  if (!raw) return ''
  const pathOnly = raw.split('?')[0].replace(/^\/+/, '')
  if (!pathOnly) return ''
  try {
    const once = decodeURIComponent(pathOnly)
    try {
      return decodeURIComponent(once)
    } catch {
      return once
    }
  } catch {
    return pathOnly
  }
}

function mediaKeyCandidates(rawKey) {
  const out = []
  const add = (k) => {
    const key = safeString(k).replace(/^\/+/, '')
    if (!key || out.includes(key)) return
    out.push(key)
  }
  const key = safeString(rawKey).replace(/^\/+/, '')
  add(key)
  add(normalizeS3ObjectKey(key))

  // Legacy typo in some stored paths
  if (/\/auio\.m4a(?:[?#]|$)/i.test(key)) add(key.replace(/\/auio\.m4a(?=([?#].*)?$)/i, '/audio.m4a'))
  if (/\/audio\.m4a(?:[?#]|$)/i.test(key)) add(key.replace(/\/audio\.m4a(?=([?#].*)?$)/i, '/auio.m4a'))

  if (key.startsWith('resilience360/disaster-dashboard/')) {
    add(key.replace(/^resilience360\/disaster-dashboard\//, 'universal-cms/disaster-dashboard/'))
  }
  if (key.startsWith('universal-cms/disaster-dashboard/')) {
    add(key.replace(/^universal-cms\/disaster-dashboard\//, 'resilience360/disaster-dashboard/'))
  }

  // Hazard alias fallbacks
  if (key.includes('/storm-cyclone/')) add(key.replace('/storm-cyclone/', '/cyclone/'))
  if (key.includes('/cyclone/')) add(key.replace('/cyclone/', '/storm-cyclone/'))
  if (key.includes('/load-shedding/')) add(key.replace('/load-shedding/', '/loadshedding/'))
  if (key.includes('/loadshedding/')) add(key.replace('/loadshedding/', '/load-shedding/'))

  // Learn & Train — folder/video.mp4 vs flat .mp4 vs resilience360/learn legacy
  if (/^learn-and-train\/[^/]+\/video\.mp4$/i.test(key)) {
    const slug = key.replace(/^learn-and-train\//i, '').replace(/\/video\.mp4$/i, '')
    add(`learn-and-train/${slug}.mp4`)
    add(`resilience360/learn/${slug}.mp4`)
    add(`resilience360/learn-and-train/${slug}/video.mp4`)
  } else if (/^learn-and-train\/[^/]+\.mp4$/i.test(key)) {
    const slug = key.replace(/^learn-and-train\//i, '').replace(/\.mp4$/i, '')
    add(`learn-and-train/${slug}/video.mp4`)
    add(`resilience360/learn/${slug}.mp4`)
  } else if (/^resilience360\/learn\/[^/]+\.mp4$/i.test(key)) {
    const slug = key.replace(/^resilience360\/learn\//i, '').replace(/\.mp4$/i, '')
    add(`learn-and-train/${slug}/video.mp4`)
    add(`learn-and-train/${slug}.mp4`)
  }

  // Homepage background (static JSON may reference resilience360/background/*)
  if (key === 'resilience360/background/home.mp4' || key === 'resilience360/background/home.jpg') {
    add(key)
    add(key.replace(/^resilience360\//, ''))
  }

  return out
}

function isDisasterDashboardKey(rawKey) {
  const key = safeString(rawKey).toLowerCase()
  return key.includes('/disaster-dashboard/') || key.startsWith('disasterdashboard/')
}

function hazardAssetMetaFromKey(rawKey) {
  const key = safeString(rawKey).replace(/^\/+/, '')
  const m = key.match(/^(?:resilience360|universal-cms)\/disaster-dashboard\/([^/]+)\/([^/?#]+)$/i)
  if (!m) return null
  const hazard = safeString(m[1]).toLowerCase()
  const fileName = safeString(m[2]).toLowerCase()
  const kind =
    fileName.endsWith('.mp4') || fileName.endsWith('.webm') || fileName.endsWith('.mov') ? 'video'
    : fileName.endsWith('.m4a') || fileName.endsWith('.mp3') || fileName.endsWith('.wav') ? 'audio'
    : fileName.endsWith('.png') || fileName.endsWith('.jpg') || fileName.endsWith('.jpeg') || fileName.endsWith('.webp')
      ? 'image'
    : ''
  if (!hazard || !kind) return null
  return { hazard, kind, fileName }
}

async function discoverHazardAssetFallbackKeys(rawKey) {
  const meta = hazardAssetMetaFromKey(rawKey)
  if (!meta) return []
  const caseVariants = [...new Set([meta.hazard, meta.hazard.charAt(0).toUpperCase() + meta.hazard.slice(1)])]
  const prefixes = [
    ...caseVariants.map((h) => `resilience360/disaster-dashboard/${h}`),
    ...caseVariants.map((h) => `universal-cms/disaster-dashboard/${h}`),
    ...caseVariants.map((h) => `disasterdashboard/${h}`),
  ]
  const keys = []
  const seen = new Set()
  const add = (k) => {
    const key = safeString(k).replace(/^\/+/, '')
    if (!key || seen.has(key)) return
    seen.add(key)
    keys.push(key)
  }

  const extRank =
    meta.kind === 'video' ? ['.mp4', '.webm', '.mov', '.m4v']
    : meta.kind === 'audio' ? ['.m4a', '.mp3', '.wav', '.ogg', '.aac']
    : ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif']

  for (const prefix of prefixes) {
    let listed = []
    try {
      // eslint-disable-next-line no-await-in-loop
      listed = await listAllObjectKeysUnderPrefix(prefix)
    } catch {
      listed = []
    }
    if (!Array.isArray(listed) || listed.length === 0) continue
    const typed = listed.filter((k) => {
      const lower = safeString(k).toLowerCase()
      if (meta.kind === 'video') return /\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(lower)
      if (meta.kind === 'audio') return /\.(m4a|mp3|wav|ogg|aac)(?:[?#]|$)/i.test(lower)
      return /\.(png|jpe?g|webp|gif|avif)(?:[?#]|$)/i.test(lower)
    })
    typed.sort((a, b) => {
      const al = safeString(a).toLowerCase()
      const bl = safeString(b).toLowerCase()
      const ar = extRank.findIndex((ext) => al.endsWith(ext))
      const br = extRank.findIndex((ext) => bl.endsWith(ext))
      const ai = ar >= 0 ? ar : 999
      const bi = br >= 0 ? br : 999
      return ai - bi
    })
    for (const k of typed) add(k)
  }
  return keys
}

function capitalizeSegment(s) {
  const v = safeString(s)
  if (!v) return v
  return `${v.charAt(0).toUpperCase()}${v.slice(1)}`
}

function prefixVariantsForCaseSearch(prefix) {
  const raw = safeString(prefix).replace(/^\/+|\/+$/g, '')
  const parts = raw.split('/').filter(Boolean)
  if (parts.length === 0) return []
  const out = new Set([parts.join('/')])
  // Case drift in bucket trees is usually on one segment (folder name); try one-at-a-time variants.
  for (let i = 0; i < parts.length; i += 1) {
    const seg = parts[i]
    const lowered = seg.toLowerCase()
    const upperFirst = capitalizeSegment(lowered)
    const copyLower = [...parts]
    copyLower[i] = lowered
    out.add(copyLower.join('/'))
    const copyUpperFirst = [...parts]
    copyUpperFirst[i] = upperFirst
    out.add(copyUpperFirst.join('/'))
  }
  return [...out]
}

async function discoverGenericCaseFallbackKeys(rawKey) {
  const key = safeString(rawKey).replace(/^\/+/, '')
  if (!key) return []
  const segments = key.split('/').filter(Boolean)
  if (segments.length < 2) return []
  const fileName = safeString(segments[segments.length - 1]).toLowerCase()
  const parentPrefix = segments.slice(0, -1).join('/')
  const variants = prefixVariantsForCaseSearch(parentPrefix)
  const out = []
  const seen = new Set()
  const add = (k) => {
    const v = safeString(k).replace(/^\/+/, '')
    if (!v || seen.has(v)) return
    seen.add(v)
    out.push(v)
  }
  for (const prefix of variants) {
    let listed = []
    try {
      // eslint-disable-next-line no-await-in-loop
      listed = await listAllObjectKeysUnderPrefix(prefix)
    } catch {
      listed = []
    }
    for (const k of listed) {
      const kk = safeString(k)
      if (!kk) continue
      const lower = kk.toLowerCase()
      if (lower === key.toLowerCase() || lower.endsWith(`/${fileName}`)) add(kk)
    }
  }
  return out
}

export function registerMediaRoutes(app, deps = {}) {
  const applyCors = typeof deps.applyCors === 'function' ? deps.applyCors : () => {}

  /**
   * Same-origin media proxy for S3 objects.
   * Supports legacy and normalized keys under `/api/media/s3/<key...>`.
   */
  app.get('/api/media/s3/*', async (req, res) => {
    applyCors(req, res)
    res.setHeader('Cache-Control', 'public, max-age=86400')
    const key = decodeS3PathPathParam(req.params?.[0])
    if (!key) {
      return res.status(400).json({ error: 'Missing S3 key.' })
    }
    const candidates = mediaKeyCandidates(key)
    let last = { ok: false, status: 404, code: 'not_found' }
    for (const candidate of candidates) {
      // eslint-disable-next-line no-await-in-loop
      const out = await streamS3ObjectToResponse(res, candidate, {
        cacheControl: 'public, max-age=86400',
        req,
      })
      if (out.ok) return
      last = out
      if (out.status !== 404) break
    }
    if (last.status === 404 && isDisasterDashboardKey(key)) {
      const discovered = await discoverHazardAssetFallbackKeys(key)
      for (const candidate of discovered) {
        // eslint-disable-next-line no-await-in-loop
        const out = await streamS3ObjectToResponse(res, candidate, {
        cacheControl: 'public, max-age=86400',
        req,
      })
        if (out.ok) return
        last = out
        if (out.status !== 404) break
      }
    }
    if (last.status === 404 && isDisasterDashboardKey(key)) {
      const discoveredGeneric = await discoverGenericCaseFallbackKeys(key)
      for (const candidate of discoveredGeneric) {
        // eslint-disable-next-line no-await-in-loop
        const out = await streamS3ObjectToResponse(res, candidate, {
        cacheControl: 'public, max-age=86400',
        req,
      })
        if (out.ok) return
        last = out
        if (out.status !== 404) break
      }
    }
    if (last.status === 404) return res.status(404).json({ error: 'Not found.' })
    if (last.status === 503) return res.status(503).json({ error: 'S3 not configured.' })
    return res.status(500).json({ error: 'Media stream failed.' })
  })

  app.get('/api/media/:disaster', respondPublicDisasterMediaPresign)
}
