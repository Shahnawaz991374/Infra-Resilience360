/**
 * Production-equivalent Learn & Train catalog when Mongo export is unavailable.
 * URLs use `/static/media/s3/{key}` so the EC2 media proxy serves private bucket objects.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const catalogPath = path.join(__dirname, '..', 'src', 'data', 'bundled', 'learnVideoCatalog.json')

let cached = null

export function loadLearnVideoCatalog() {
  if (!cached) {
    cached = JSON.parse(readFileSync(catalogPath, 'utf8'))
  }
  return cached
}

/** @param {string} s3Key */
export function buildProxyMediaUrlForKey(s3Key) {
  const key = String(s3Key || '')
    .trim()
    .replace(/^\/+/, '')
  if (!key) return ''
  const encoded = key
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/')
  return `/static/media/s3/${encoded}`
}

/**
 * @returns {{ videos: Array<Record<string, unknown>>, iconMap: Record<string, string>, categories: unknown[], cmsPriority: boolean }}
 */
export function buildBundledLearnSeeds() {
  const catalog = loadLearnVideoCatalog()
  const iconMap =
    catalog.iconMap && typeof catalog.iconMap === 'object' && !Array.isArray(catalog.iconMap) ?
      catalog.iconMap
    : {}
  const videos = (Array.isArray(catalog.videos) ? catalog.videos : []).map((row) => {
    const id = String(row.id || '').trim()
    const s3Key = String(row.s3Key || '').trim()
    const url = buildProxyMediaUrlForKey(s3Key)
    return {
      id,
      title: String(row.title || id).trim(),
      summary: String(row.summary || row.title || id).trim(),
      fileName: String(row.fileName || 'video.mp4').trim(),
      url,
      s3Key,
      category: String(row.category || '').trim() || undefined,
      s3KeyAlternates: Array.isArray(row.s3KeyAlternates) ? row.s3KeyAlternates : undefined,
    }
  })
  return {
    videos,
    iconMap,
    categories: Array.isArray(catalog.categories) ? catalog.categories : [],
    cmsPriority: videos.length > 0,
  }
}

