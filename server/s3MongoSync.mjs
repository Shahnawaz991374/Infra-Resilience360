import { ListObjectsV2Command } from '@aws-sdk/client-s3'
import { S3MediaSync } from './models/S3MediaSync.js'
import { buildPublicS3HttpUrl, buildPublicS3MediaUrl, getS3Client, getS3CmsConfig, isS3CmsConfigured, normalizeS3ObjectKey } from './s3CmsHelpers.mjs'

const DEFAULT_BUCKET = 'pak-population-data'

const extOf = (key) => {
  const m = /\.([a-z0-9]+)$/i.exec(String(key || ''))
  return m ? m[1].toLowerCase() : ''
}

const nameFromFile = (key) => {
  const base = String(key || '').split('/').pop() || ''
  return base.replace(/\.[^.]+$/, '')
}

const toSlug = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

function classifyS3Key(rawKey) {
  const key = normalizeS3ObjectKey(rawKey)
  const parts = key.split('/').filter(Boolean)
  if (parts.length < 2) return null
  const root = parts[0]
  const ext = extOf(key)
  const url = buildPublicS3HttpUrl(key)

  if (root === 'resilient-infra-models' && parts.length >= 3) {
    const modelName = parts[1]
    const row = { name: modelName, type: 'model' }
    if (['jpeg', 'jpg', 'png', 'webp'].includes(ext)) row.image = url
    if (ext === 'pdf') row.pdf = url
    return Object.keys(row).length > 2 ? row : null
  }

  if ((root === 'disaster-dashboard' || root === 'for-disaster-dashboard') && parts.length >= 3) {
    const disasterType = parts[1]
    const row = { name: disasterType, type: 'disaster' }
    const proxyUrl = buildPublicS3MediaUrl(key)
    if (ext === 'mp4' || ext === 'webm' || ext === 'mov') row.video = proxyUrl
    if (ext === 'm4a' || ext === 'mp3' || ext === 'aac' || ext === 'wav' || ext === 'ogg') row.audio = proxyUrl
    if (['jpeg', 'jpg', 'png', 'webp', 'gif'].includes(ext)) row.image = proxyUrl
    return Object.keys(row).length > 2 ? row : null
  }

  if ((root === 'learn-and-train' || root === 'learn') && parts.length >= 2) {
    if (ext !== 'mp4') return null
    return { name: nameFromFile(key), type: 'learn', video: url }
  }

  if (root === 'homepage' && parts.length >= 2) {
    const row = { name: 'homepage', type: 'homepage' }
    if (['jpeg', 'jpg', 'png', 'webp'].includes(ext)) row.image = url
    if (['mp4', 'webm'].includes(ext)) row.video = url
    return Object.keys(row).length > 2 ? row : null
  }

  if (root === 'pgbc' && parts.length >= 2 && ext === 'pdf') {
    return { name: nameFromFile(key), type: 'pgbc', file: url }
  }

  return null
}

export async function upsertS3MediaFromKey(rawKey) {
  const row = classifyS3Key(rawKey)
  if (!row) return null
  await S3MediaSync.updateOne({ name: row.name, type: row.type }, { $set: row }, { upsert: true })
  return row
}

export async function syncS3ToMongo() {
  if (!isS3CmsConfigured()) {
    throw new Error('S3 is not configured.')
  }
  const cfg = getS3CmsConfig()
  const bucket = String(cfg.bucket || DEFAULT_BUCKET).trim() || DEFAULT_BUCKET
  const client = getS3Client()

  const merged = new Map()
  let continuationToken
  let scanned = 0

  do {
    const out = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        ContinuationToken: continuationToken,
      }),
    )
    for (const item of out.Contents ?? []) {
      const key = item.Key
      if (!key || key.endsWith('/')) continue
      scanned += 1
      const row = classifyS3Key(key)
      if (!row) continue
      const id = `${row.type}:${toSlug(row.name)}`
      const prev = merged.get(id) || { name: row.name, type: row.type }
      merged.set(id, { ...prev, ...row })
    }
    continuationToken = out.IsTruncated ? out.NextContinuationToken : undefined
  } while (continuationToken)

  let upserts = 0
  for (const row of merged.values()) {
    await S3MediaSync.updateOne({ name: row.name, type: row.type }, { $set: row }, { upsert: true })
    upserts += 1
  }

  return {
    ok: true,
    bucket,
    scanned,
    upserts,
    message: 'S3 scan completed and MongoDB structured media index updated.',
  }
}

export async function buildHybridSectionPayload(section) {
  const sec = String(section || '').trim().toLowerCase()
  const sectionToType =
    sec === 'inframodels' ? 'model'
    : sec === 'disasterdashboard' ? 'disaster'
    : sec === 'learn' ? 'learn'
    : sec === 'pgbc' ? 'pgbc'
    : sec === 'homepage' ? 'homepage'
    : ''
  if (!sectionToType) return null

  let rows = await S3MediaSync.find({ type: sectionToType }).lean().exec()
  if (rows.length === 0) {
    try {
      await syncS3ToMongo()
      rows = await S3MediaSync.find({ type: sectionToType }).lean().exec()
    } catch {
      rows = []
    }
  }

  const nowIso = new Date().toISOString()
  if (sec === 'inframodels') {
    return {
      section: sec,
      updatedAt: nowIso,
      videos: [],
      images: rows.filter((r) => r.image).map((r) => ({ id: r.name, url: r.image, kind: 'image', title: r.name })),
      documents: rows.filter((r) => r.pdf).map((r) => ({ id: r.name, url: r.pdf, kind: 'document', title: r.name })),
    }
  }
  if (sec === 'learn') {
    return {
      section: sec,
      updatedAt: nowIso,
      videos: rows.filter((r) => r.video).map((r) => ({ id: toSlug(r.name), url: r.video, kind: 'video', title: r.name })),
      images: [],
      documents: [],
    }
  }
  if (sec === 'pgbc') {
    return {
      section: sec,
      updatedAt: nowIso,
      videos: [],
      images: [],
      documents: rows.filter((r) => r.file).map((r) => ({ id: toSlug(r.name), url: r.file, kind: 'document', title: r.name })),
    }
  }
  if (sec === 'disasterdashboard') {
    const groupedByFolder = {}
    for (const row of rows) {
      const key = toSlug(row.name) || 'general'
      groupedByFolder[key] = {
        ...(groupedByFolder[key] || {}),
        ...(row.image ? { image: row.image } : {}),
        ...(row.video ? { video: row.video } : {}),
        ...(row.audio ? { audio: row.audio } : {}),
      }
    }
    return {
      section: sec,
      updatedAt: nowIso,
      videos: rows.filter((r) => r.video).map((r) => ({ id: toSlug(r.name), url: r.video, kind: 'video', title: r.name })),
      images: rows.filter((r) => r.image).map((r) => ({ id: toSlug(r.name), url: r.image, kind: 'image', title: r.name })),
      audio: rows.filter((r) => r.audio).map((r) => ({ id: toSlug(r.name), url: r.audio, kind: 'document', title: r.name })),
      documents: [],
      groupedByFolder,
    }
  }
  if (sec === 'homepage') {
    const row = rows.find((r) => r.name === 'homepage') || rows[0] || null
    if (!row) return null
    return {
      type: 'homepage',
      image: row.image || '',
      video: row.video || '',
      updatedAt: nowIso,
    }
  }
  return null
}

