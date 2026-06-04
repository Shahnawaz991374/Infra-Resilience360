/**
 * One-time / admin-triggered: list S3 objects, call AI to suggest section + matchedId,
 * upsert Mongo `cms_media_library` (never deletes S3 objects).
 * Not used during public page loads or UI rendering.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import OpenAI from 'openai'
import { CmsMediaLibrary } from './models/CmsMediaLibrary.js'
import { inferMediaTypeFromMime, registerCmsMediaRecord } from './cmsMediaLibraryHelpers.mjs'
import { listAllObjectKeysUnderPrefix, buildApiMediaProxyUrl, normalizeS3ObjectKey, isS3CmsConfigured } from './s3CmsHelpers.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const PREFIXES = [
  'resilience360-static',
  'learn-and-train',
  'learn',
  'resilient-infra-models',
  'disaster-dashboard',
  'for-disaster-dashboard',
  'homepage',
  'pgbc',
]

function loadKnownIds() {
  const p = path.join(__dirname, 'data', 'cmsKnownIds.json')
  const raw = fs.readFileSync(p, 'utf8')
  return JSON.parse(raw)
}

function extType(key) {
  const lower = String(key).toLowerCase()
  if (/\.(mp4|webm|mov|m4v)$/i.test(lower)) return 'video'
  if (/\.(mp3|wav|ogg|aac|m4a)$/i.test(lower)) return 'audio'
  if (/\.(png|jpg|jpeg|gif|webp)$/i.test(lower)) return 'image'
  if (/\.pdf$/i.test(lower)) return 'pdf'
  return 'other'
}

function extractJsonObject(text) {
  const raw = String(text || '')
  const fenced = raw.match(/```json\s*([\s\S]*?)```/i)
  const candidate = fenced ? fenced[1] : raw
  const start = candidate.indexOf('{')
  const end = candidate.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('Could not parse JSON from model output')
  return JSON.parse(candidate.slice(start, end + 1))
}

function validateMapping(row, known) {
  const section = String(row.section || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
  const matchedId = String(row.matchedId || '')
    .trim()
    .replace(/[^a-z0-9-]/g, '')
  const s3Key = normalizeS3ObjectKey(String(row.s3Key || ''))
  if (!s3Key || !section || !matchedId) return null
  const allowed = known[section]
  if (!Array.isArray(allowed) || !allowed.includes(matchedId)) return null
  const type = ['video', 'image', 'pdf', 'audio', 'other'].includes(String(row.type)) ? String(row.type) : extType(s3Key)
  return { section, matchedId, s3Key, type }
}

/**
 * @param {{ force?: boolean, maxKeys?: number }} opts
 */
export async function runMediaAiMapFromS3(opts = {}) {
  const force = Boolean(opts.force)
  const maxKeys = typeof opts.maxKeys === 'number' && opts.maxKeys > 0 ? Math.min(opts.maxKeys, 500) : 200

  if (!isS3CmsConfigured()) {
    throw new Error('S3 is not configured')
  }
  const apiKey = String(process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEYS || '')
    .split(',')[0]
    ?.trim()
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is required for AI media mapping (server-side only).')
  }

  const known = loadKnownIds()
  const keysSet = new Set()
  for (const prefix of PREFIXES) {
    try {
      const keys = await listAllObjectKeysUnderPrefix(prefix)
      for (const k of keys) {
        if (k && !k.endsWith('/')) keysSet.add(normalizeS3ObjectKey(k))
      }
    } catch (e) {
      console.warn('[media-ai-map] list prefix failed:', prefix, e?.message || e)
    }
  }

  const allKeys = [...keysSet].slice(0, maxKeys)
  const client = new OpenAI({ apiKey })

  let mapped = 0
  const batchSize = 20
  for (let i = 0; i < allKeys.length; i += batchSize) {
    const batch = allKeys.slice(i, i + batchSize)
    const needAi = []
    for (const s3Key of batch) {
      const existing = await CmsMediaLibrary.findOne({ s3Key }).lean().exec()
      if (existing && String(existing.matchedId || '').trim() && !force) continue
      needAi.push(s3Key)
    }
    if (needAi.length === 0) continue

    const prompt = `You map S3 object keys to CMS media rows. Return ONLY valid JSON (no markdown).
Schema: {"mappings":[{"s3Key":"...","section":"learn|infra-models|disaster-dashboard|homepage|pgbc","matchedId":"one of known ids","type":"video|image|pdf|audio|other"}]}
Known ids per section: ${JSON.stringify(known)}
Rules:
- section must be exactly one of: learn, infra-models, disaster-dashboard, homepage, pgbc
- matchedId MUST be one of the ids listed for that section in known ids
- Infer section from key path prefix (learn-and-train, resilient-infra-models, disaster-dashboard, homepage, pgbc, resilience360-static/{section}/...)
- For infra-models PDFs/images under resilient-infra-models/{folder}/ use matchedId = one of infra-models ids that best fits folder name, or "layout" for generic layout media
- For learn videos use matchedId = folder slug under learn-and-train/{matchedId}/ or best title match from filename
Keys to map:
${needAi.map((k) => `- ${k}`).join('\n')}`

    const completion = await client.chat.completions.create({
      model: String(process.env.OPENAI_MODEL || 'gpt-4o-mini').trim(),
      temperature: 0.1,
      messages: [
        { role: 'system', content: 'You output only compact JSON objects for CMS media mapping.' },
        { role: 'user', content: prompt },
      ],
    })
    const text = completion.choices?.[0]?.message?.content || ''
    let parsed
    try {
      parsed = extractJsonObject(text)
    } catch (e) {
      console.error('[media-ai-map] parse failed', e)
      continue
    }
    const rows = Array.isArray(parsed.mappings) ? parsed.mappings : []
    for (const row of rows) {
      const v = validateMapping(row, known)
      if (!v) continue
      const url = buildApiMediaProxyUrl(v.s3Key)
      const mimeGuess =
        v.type === 'pdf' ? 'application/pdf'
        : v.type === 'video' ? 'video/mp4'
        : v.type === 'image' ? 'image/jpeg'
        : v.type === 'audio' ? 'audio/m4a'
        : 'application/octet-stream'
      const typeForReg =
        v.type === 'video' || v.type === 'image' || v.type === 'pdf' || v.type === 'audio' ? v.type : inferMediaTypeFromMime(mimeGuess)
      await registerCmsMediaRecord({
        section: v.section,
        url,
        s3Key: v.s3Key,
        type: typeForReg,
        isActive: true,
        source: 'sync',
        folder: v.matchedId,
        matchedId: v.matchedId,
        fileName: v.s3Key.split('/').pop() || '',
      })
      mapped += 1
    }
  }

  return { ok: true, scanned: allKeys.length, mapped, message: 'AI mapping pass complete (Mongo upserts only; S3 unchanged).' }
}

