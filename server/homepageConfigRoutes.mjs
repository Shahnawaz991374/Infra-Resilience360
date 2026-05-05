/**
 * Homepage configuration (MongoDB homepage_config + optional S3 media).
 * Static migration baseline: `src/data/homepageStaticDefaults.json`
 */
import multer from 'multer'
import { HomepageConfig } from './models/HomepageConfig.js'
import { CmsMediaLibrary } from './models/CmsMediaLibrary.js'
import { getMongoConnectionState, isMongoConnected } from './mongoConnection.mjs'
import {
  deleteS3ObjectByPublicUrl,
  isS3CmsConfigured,
  normalizeS3ObjectKey,
  uploadBufferToS3,
  buildPublicS3HttpUrl,
  extractS3KeyFromPublicUrl,
} from './s3CmsHelpers.mjs'
import {
  bustS3UrlsInJson,
  inferMediaTypeFromMime,
  listMediaBySection,
  registerCmsMediaRecord,
  serializeMediaDoc,
} from './cmsMediaLibraryHelpers.mjs'
import { getHomepageDefaultsForInsert, loadHomepageStaticDefaults } from './homepageStaticDefaults.mjs'

const safeString = (v) => String(v ?? '').trim()
const isRecord = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v)

function normalizeBilingual(v) {
  if (isRecord(v) && ('en' in v || 'ur' in v)) {
    return {
      en: safeString(v.en),
      ur: safeString(v.ur),
    }
  }
  if (typeof v === 'string') return { en: safeString(v), ur: '' }
  return { en: '', ur: '' }
}

function mergeBilingualValue(incoming, fallback) {
  const base = normalizeBilingual(fallback)
  if (incoming === undefined || incoming === null) return base
  if (typeof incoming === 'string') {
    const s = safeString(incoming)
    return s ? { en: s, ur: base.ur } : base
  }
  if (isRecord(incoming)) {
    const en = incoming.en !== undefined ? safeString(incoming.en) : base.en
    const ur = incoming.ur !== undefined ? safeString(incoming.ur) : base.ur
    return { en, ur }
  }
  return base
}

/** Mongo/admin sometimes store kebab-case; app + home grid use camelCase SectionKey. */
const HOMEPAGE_ROUTE_ALIASES = {
  'disaster-dashboard': 'disasterDashboard',
  'material-hubs': 'materialHubs',
  'infra-models': 'infraModels',
  'design-toolkit': 'designToolkit',
  'smart-construction': 'smartConstruction',
  'building-codes': 'pgbc',
  'best-practices': 'bestPractices',
  'readiness-calculator': 'readiness',
  'learn-train': 'learn',
  'live-earthquake': 'riskMaps',
  'live-earthquake-alerts': 'riskMaps',
  'retrofit-guide': 'retrofit',
  'resilience-models': 'infraModels',
  'resilience-infra-models': 'infraModels',
}

function normalizeHomepageRoute(route) {
  const s = safeString(route)
  if (!s) return ''
  const direct = s.replace(/_/g, '-')
  const lower = direct.toLowerCase()
  if (HOMEPAGE_ROUTE_ALIASES[lower]) return HOMEPAGE_ROUTE_ALIASES[lower]
  return s
}

function canonicalHomepageCardKey(c) {
  const routeNorm = normalizeHomepageRoute(c?.route)
  const idNorm = normalizeHomepageRoute(c?.id)
  return routeNorm || idNorm || safeString(c?.id) || safeString(c?.route)
}

function clamp01(v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return 1
  return Math.min(1, Math.max(0, n))
}

function clampTransparencyOrDefault(v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return 0.3
  return Math.min(1, Math.max(0, n))
}

function normCardSize(v) {
  const s = safeString(v).toLowerCase()
  if (s === 'small' || s === 'sm') return 'small'
  if (s === 'large' || s === 'lg') return 'large'
  return 'medium'
}

function clampRadius(v) {
  const n = Number(v)
  if (!Number.isFinite(n) || n <= 0) return undefined
  return Math.min(48, Math.max(1, Math.round(n)))
}

function sanitizeCards(incoming) {
  if (!Array.isArray(incoming)) return []
  return incoming
    .map((c) => {
      const route = normalizeHomepageRoute(safeString(c?.route))
      const br = clampRadius(c?.borderRadius)
      const idRaw = safeString(c?.id)
      const out = {
        id: normalizeHomepageRoute(idRaw) || idRaw || route,
        title: mergeBilingualValue(c?.title, ''),
        color: safeString(c?.color),
        icon: safeString(c?.icon),
        route,
        subtitle: mergeBilingualValue(c?.subtitle, ''),
        textColor: safeString(c?.textColor),
        backgroundImage: safeString(c?.backgroundImage),
        transparency: clampTransparencyOrDefault(c?.transparency),
        size: normCardSize(c?.size),
        shadow: c?.shadow === false ? false : true,
        fontFamily: safeString(c?.fontFamily) || undefined,
        fontSize: safeString(c?.fontSize) || undefined,
        fontWeight: safeString(c?.fontWeight) || undefined,
        textAlign:
          safeString(c?.textAlign) === 'center'
            ? 'center'
            : safeString(c?.textAlign) === 'right'
              ? 'right'
              : safeString(c?.textAlign) === 'left'
                ? 'left'
                : undefined,
        lineHeight: safeString(c?.lineHeight) || undefined,
        letterSpacing: safeString(c?.letterSpacing) || undefined,
        padding: safeString(c?.padding) || undefined,
        margin: safeString(c?.margin) || undefined,
        width: safeString(c?.width) || undefined,
        height: safeString(c?.height) || undefined,
        border: safeString(c?.border) || undefined,
        backgroundGradient: safeString(c?.backgroundGradient) || undefined,
        enabled: c?.enabled !== false,
      }
      if (br !== undefined) out.borderRadius = br
      return out
    })
    .filter((c) => c.route.length > 0)
}

/**
 * Overlay Mongo/CMS card rows onto static defaults: every default card stays present; admin can
 * override fields or set enabled:false. Only the 11 static default tiles are returned.
 */
function mergeDefaultCardWithMongo(def, mongo) {
  if (!mongo) return { ...def }
  const out = { ...def }
  const skipEmptyOverwrite = [
    'title',
    'icon',
    'color',
    'subtitle',
    'textColor',
    'backgroundImage',
    'fontFamily',
    'fontSize',
    'fontWeight',
    'lineHeight',
    'letterSpacing',
    'padding',
    'margin',
    'width',
    'height',
    'border',
    'backgroundGradient',
    'textAlign',
  ]
  for (const k of Object.keys(mongo)) {
    if (k === 'id' || k === 'route') continue
    const v = mongo[k]
    if (v === undefined || v === null) continue
    if (k === 'title' || k === 'subtitle') {
      const merged = mergeBilingualValue(v, out[k])
      if (!merged.en.trim() && !merged.ur.trim()) continue
      out[k] = merged
      continue
    }
    if (typeof v === 'string' && skipEmptyOverwrite.includes(k) && !v.trim()) continue
    out[k] = v
  }
  out.id = def.id
  out.route = def.route
  if (Object.prototype.hasOwnProperty.call(mongo, 'enabled')) {
    out.enabled = mongo.enabled !== false
  }
  return out
}

function mergeHomepageCardsWithDefaults(rawMongoCards) {
  const d = loadHomepageStaticDefaults()
  const defaultCards = sanitizeCards(d.cards)
  const mongoCards = Array.isArray(rawMongoCards) ? sanitizeCards(rawMongoCards) : []

  const mongoById = new Map()
  const mongoByRoute = new Map()
  for (const c of mongoCards) {
    const key = canonicalHomepageCardKey(c)
    if (key && !mongoById.has(key)) mongoById.set(key, c)
    if (c.route && !mongoByRoute.has(c.route)) mongoByRoute.set(c.route, c)
  }

  const merged = defaultCards.map((def) => {
    const m =
      mongoById.get(canonicalHomepageCardKey(def)) ||
      mongoById.get(def.id) ||
      mongoByRoute.get(def.route)
    return mergeDefaultCardWithMongo(def, m)
  })

  return merged
}

/**
 * Public GET payload: merges DB with static defaults so the homepage never lacks cards/background.
 * Includes `staticSnapshot` for admin placeholders (hero defaults when DB text is empty).
 */
function mergeFooterLocaleBlock(inc, fb) {
  const base = fb && typeof fb === 'object' ? fb : {}
  const i = inc && typeof inc === 'object' ? inc : {}
  return {
    taglineBefore: i.taglineBefore !== undefined ? safeString(i.taglineBefore) : safeString(base.taglineBefore),
    taglineStrong: i.taglineStrong !== undefined ? safeString(i.taglineStrong) : safeString(base.taglineStrong),
    taglineAfter: i.taglineAfter !== undefined ? safeString(i.taglineAfter) : safeString(base.taglineAfter),
    versionLine: i.versionLine !== undefined ? safeString(i.versionLine) : safeString(base.versionLine),
  }
}

function mergeFooterPublic(o, staticDefaults) {
  const d = staticDefaults && typeof staticDefaults === 'object' ? staticDefaults : {}
  const baseF = d.footer && typeof d.footer === 'object' ? d.footer : { en: {}, ur: {} }
  const raw = o.footer
  if (!raw || typeof raw !== 'object') {
    return {
      en: mergeFooterLocaleBlock({}, baseF.en),
      ur: mergeFooterLocaleBlock({}, baseF.ur),
    }
  }
  return {
    en: mergeFooterLocaleBlock(raw.en, baseF.en),
    ur: mergeFooterLocaleBlock(raw.ur, baseF.ur),
  }
}

function mergeFooterPersist(base, incoming) {
  const d = loadHomepageStaticDefaults()
  const defF = d.footer || { en: {}, ur: {} }
  const b = base?.footer || {}
  const i = incoming?.footer && typeof incoming.footer === 'object' ? incoming.footer : {}
  return {
    en: mergeFooterLocaleBlock(i.en, { ...(defF.en || {}), ...(b.en || {}) }),
    ur: mergeFooterLocaleBlock(i.ur, { ...(defF.ur || {}), ...(b.ur || {}) }),
  }
}

function mergePublicPayload(raw) {
  const d = loadHomepageStaticDefaults()
  const o = raw && typeof raw === 'object' ? raw : {}
  const cards = mergeHomepageCardsWithDefaults(o.cards)

  const titleDb = mergeBilingualValue(o.text?.title, '')
  const subtitleDb = mergeBilingualValue(o.text?.subtitle, '')
  const snap = d.staticSnapshot || {}

  /** Resolved hero for display when DB omits copy (EN uses snapshot; Ur handled in app via i18n when text empty). */
  const hero = {
    title: {
      en: titleDb.en || safeString(snap.heroTitle) || '',
      ur: titleDb.ur || '',
    },
    subtitle: {
      en: subtitleDb.en || safeString(snap.heroSubtitle) || '',
      ur: subtitleDb.ur || '',
    },
  }

  const backgroundScope = o.backgroundScope === 'global' ? 'global' : 'home'

  return {
    type: 'homepage_config',
    backgroundImage: safeString(o.backgroundImage),
    backgroundVideo: safeString(o.backgroundVideo),
    isVideoEnabled: Boolean(safeString(o.backgroundVideo) || o.isVideoEnabled),
    backgroundScope,
    footer: mergeFooterPublic(o, d),
    colors: {
      primary: safeString(o.colors?.primary) || d.colors.primary,
      secondary: safeString(o.colors?.secondary) || d.colors.secondary,
      text:
        o.colors && o.colors.text !== undefined && o.colors.text !== null
          ? safeString(o.colors.text)
          : d.colors.text,
    },
    text: {
      title: titleDb,
      subtitle: subtitleDb,
    },
    hero,
    cards,
    updatedAt: o.updatedAt ? new Date(o.updatedAt).toISOString() : new Date().toISOString(),
    staticSnapshot: d.staticSnapshot,
  }
}

/** Back-compat alias for callers expecting the old name. */
export function getDefaultHomepageConfig() {
  return mergePublicPayload(null)
}

function mergeColors(base, incoming) {
  const d = loadHomepageStaticDefaults()
  const b = base?.colors || {}
  const i = incoming?.colors || {}
  return {
    primary: safeString(i.primary) || safeString(b.primary) || d.colors.primary,
    secondary: safeString(i.secondary) || safeString(b.secondary) || d.colors.secondary,
    text:
      i.text !== undefined && i.text !== null ? safeString(i.text) : safeString(b.text) || '',
  }
}

function mergeText(base, incoming) {
  const b = base?.text || {}
  const i = incoming?.text || {}
  const h = incoming?.hero && typeof incoming.hero === 'object' ? incoming.hero : {}
  const titleSrc = h.title !== undefined ? h.title : i.title !== undefined ? i.title : b.title
  const subtitleSrc = h.subtitle !== undefined ? h.subtitle : i.subtitle !== undefined ? i.subtitle : b.subtitle
  return {
    title: mergeBilingualValue(titleSrc, ''),
    subtitle: mergeBilingualValue(subtitleSrc, ''),
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 120 * 1024 * 1024 },
})

async function ensureHomepageSingletonSeeded() {
  const existing = await HomepageConfig.findOne({ docKey: 'singleton' }).lean().exec()
  if (existing) return existing
  try {
    const insert = getHomepageDefaultsForInsert()
    await HomepageConfig.create({
      docKey: 'singleton',
      ...insert,
    })
  } catch (e) {
    if (e?.code !== 11000) {
      console.error('[homepage-config] seed create failed:', e)
    }
  }
  return HomepageConfig.findOne({ docKey: 'singleton' }).lean().exec()
}

function toDirectCmsMediaUrl(row) {
  let u = safeString(row?.url).split('?')[0]
  const sk = normalizeS3ObjectKey(String(row?.s3Key || ''))
  if (u.startsWith('/api/media/s3/')) {
    const k = extractS3KeyFromPublicUrl(u) || normalizeS3ObjectKey(u.replace(/^\/api\/media\/s3\//, ''))
    u = k ? buildPublicS3HttpUrl(k) : ''
  }
  if (!u && sk) u = buildPublicS3HttpUrl(sk)
  return u
}

function isHomepageShellBackgroundRow(r) {
  const sec = safeString(r?.section).toLowerCase()
  const sk = normalizeS3ObjectKey(String(r?.s3Key || ''))
  return sec === 'background' || sk.includes('/homepage/background/')
}

/**
 * Hero shell video/image from `cms_media_library` only (direct S3 HTTPS URLs).
 */
async function loadHomepageShellBackgroundFromMongo() {
  const rows = await CmsMediaLibrary.find({
    page: 'homepage',
    $or: [{ type: { $in: ['video', 'image'] } }, { type: 'background' }],
  })
    .sort({ updatedAt: -1 })
    .lean()
    .exec()

  const shell = rows.filter(isHomepageShellBackgroundRow)

  const isVideoish = (r) => {
    const t = String(r.type || '').toLowerCase()
    const mt = String(r.mediaType || '').toLowerCase()
    const u = String(r.url || '')
    return (
      t === 'video' ||
      (t === 'background' && mt === 'video') ||
      /\.(mp4|webm|mov)(\?|$)/i.test(u)
    )
  }
  const isImageish = (r) => {
    const t = String(r.type || '').toLowerCase()
    const mt = String(r.mediaType || '').toLowerCase()
    const u = String(r.url || '')
    return (
      t === 'image' ||
      (t === 'background' && mt === 'image') ||
      /\.(png|jpe?g|webp|gif|svg)(\?|$)/i.test(u)
    )
  }

  let videoRow = shell.find(isVideoish)
  if (!videoRow) videoRow = rows.find(isVideoish)
  const vidId = videoRow?._id ? String(videoRow._id) : ''
  let imageRow = shell.find((r) => String(r._id) !== vidId && isImageish(r))
  if (!imageRow) imageRow = rows.find((r) => String(r._id) !== vidId && isImageish(r))

  const video = videoRow ? toDirectCmsMediaUrl(videoRow) : ''
  const image = imageRow ? toDirectCmsMediaUrl(imageRow) : ''
  return { video, image }
}

export function registerHomepageConfigRoutes(app, { requireAdminSession }) {
  const maybeMultipart = (req, res, next) => {
    const ct = String(req.headers['content-type'] || '')
    if (ct.includes('multipart/form-data')) {
      return upload.any()(req, res, next)
    }
    return next()
  }

  app.get('/api/homepage-config', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    try {
      if (!isMongoConnected()) {
        console.info('[homepage-config] GET: Mongo unavailable — merged static defaults')
        const payload = {
          ...mergePublicPayload(null),
          mediaLibrary: [],
          backgroundMedia: { video: null, image: null },
          isVideoEnabled: false,
        }
        return res.json(payload)
      }
      await ensureHomepageSingletonSeeded()
      const doc = await HomepageConfig.findOne({ docKey: 'singleton' }).lean().exec()
      const base = mergePublicPayload(doc)
      let mediaLibrary = []
      try {
        const rows = await listMediaBySection('homepage')
        mediaLibrary = rows.map((r) => serializeMediaDoc(r)).filter(Boolean)
      } catch (libErr) {
        console.error('[homepage-config] mediaLibrary load failed:', libErr)
      }

      let shellVideo = ''
      let shellImage = ''
      try {
        const sh = await loadHomepageShellBackgroundFromMongo()
        shellVideo = sh.video
        shellImage = sh.image
      } catch (bgErr) {
        console.error('[homepage-config] shell background from cms_media_library failed:', bgErr)
      }

      const backgroundMedia = {
        video: shellVideo || null,
        image: shellImage || null,
      }
      const merged = {
        ...base,
        backgroundVideo: shellVideo,
        backgroundImage: shellImage,
        isVideoEnabled: Boolean(shellVideo),
        backgroundMedia,
        mediaLibrary,
      }
      const vTok = doc?.updatedAt ? new Date(doc.updatedAt).getTime() : Date.now()
      return res.json(bustS3UrlsInJson(merged, vTok))
    } catch (e) {
      console.error('[homepage-config] GET failed:', e)
      const payload = {
        ...mergePublicPayload(null),
        mediaLibrary: [],
        backgroundMedia: { video: null, image: null },
        isVideoEnabled: false,
      }
      return res.json(payload)
    }
  })

  app.post(
    '/api/admin/homepage-config',
    maybeMultipart,
    async (req, res) => {
      const session = requireAdminSession(req, res)
      if (!session) return

      if (!isMongoConnected()) {
        console.error('[homepage-config] POST: Mongo unavailable', getMongoConnectionState())
        return res.status(503).json({ error: 'MongoDB is not connected.' })
      }

      let body = {}
      try {
        const raw = req.body
        if (typeof raw?.config === 'string' && raw.config.trim()) {
          body = JSON.parse(raw.config)
        } else if (raw && typeof raw === 'object') {
          body = raw
        }
      } catch (e) {
        return res.status(400).json({ error: 'Invalid JSON in request body.' })
      }

      const files = Array.isArray(req.files) ? req.files : []
      const byField = (name) => files.find((f) => f.fieldname === name)

      try {
        const existing = await HomepageConfig.findOne({ docKey: 'singleton' }).exec()
        const base = existing ? existing.toObject() : getHomepageDefaultsForInsert()

        let backgroundImage =
          body.backgroundImage !== undefined ? safeString(body.backgroundImage) : safeString(base.backgroundImage)
        let backgroundVideo =
          body.backgroundVideo !== undefined ? safeString(body.backgroundVideo) : safeString(base.backgroundVideo)

        const imgFile = byField('backgroundImage')
        const vidFile = byField('backgroundVideo')

        if (imgFile?.buffer?.length) {
          if (!isS3CmsConfigured()) {
            return res.status(503).json({ error: 'S3 is not configured; cannot upload background image.' })
          }
          const previousBackgroundImage = safeString(base.backgroundImage)
          const ext = guessExt(imgFile.originalname, imgFile.mimetype, 'png')
          const key = normalizeS3ObjectKey(`universal-cms/homepage/background/background-image.${ext}`)
          backgroundImage = await uploadBufferToS3({
            key,
            buffer: imgFile.buffer,
            contentType: imgFile.mimetype || 'image/png',
          })
          if (previousBackgroundImage && previousBackgroundImage !== backgroundImage) {
            try {
              await deleteS3ObjectByPublicUrl(previousBackgroundImage)
            } catch (deleteErr) {
              console.error('[homepage-config] delete old background image failed:', deleteErr)
            }
          }
          if (isMongoConnected()) {
            try {
              await registerCmsMediaRecord({
                section: 'homepage',
                url: backgroundImage,
                s3Key: key,
                contentType: imgFile.mimetype || 'image/png',
                type: 'background',
                mediaType: inferMediaTypeFromMime(imgFile.mimetype || 'image/png'),
                isActive: true,
                source: 'upload',
              })
            } catch (regErr) {
              console.error('[homepage-config] media library register (bg image):', regErr)
            }
          }
        }

        if (vidFile?.buffer?.length) {
          if (!isS3CmsConfigured()) {
            return res.status(503).json({ error: 'S3 is not configured; cannot upload background video.' })
          }
          const ext = guessExt(vidFile.originalname, vidFile.mimetype, 'mp4')
          const key = normalizeS3ObjectKey(`universal-cms/homepage/background/background-video.${ext}`)
          backgroundVideo = await uploadBufferToS3({
            key,
            buffer: vidFile.buffer,
            contentType: vidFile.mimetype || 'video/mp4',
          })
          if (isMongoConnected()) {
            try {
              await registerCmsMediaRecord({
                section: 'homepage',
                url: backgroundVideo,
                s3Key: key,
                contentType: vidFile.mimetype || 'video/mp4',
                type: 'background',
                mediaType: 'video',
                isActive: true,
                source: 'upload',
              })
            } catch (regErr) {
              console.error('[homepage-config] media library register (bg video):', regErr)
            }
          }
        }

        const rawBodyCards = Array.isArray(body.cards) ? body.cards : []
        const cardsSource = body.cards !== undefined ? body.cards : base.cards
        const incoming = Array.isArray(cardsSource) ? cardsSource : []
        // Always persist all 11 default tiles; partial payloads are filled from static defaults.
        let cards = mergeHomepageCardsWithDefaults(sanitizeCards(incoming))

        for (let i = 0; i < cards.length; i += 1) {
          const f = byField(`cardIcon_${i}`)
          if (f?.buffer?.length) {
            if (!isS3CmsConfigured()) {
              return res.status(503).json({ error: 'S3 is not configured; cannot upload card icon.' })
            }
            const ext = guessExt(f.originalname, f.mimetype, 'png')
            const key = normalizeS3ObjectKey(`universal-cms/homepage/icons/card-icon-${i}-${Date.now()}.${ext}`)
            const iconUrl = await uploadBufferToS3({
              key,
              buffer: f.buffer,
              contentType: f.mimetype || 'image/png',
            })
            cards[i].icon = iconUrl
            if (isMongoConnected()) {
              try {
                await registerCmsMediaRecord({
                  section: 'homepage',
                  url: iconUrl,
                  s3Key: key,
                  contentType: f.mimetype || 'image/png',
                  type: inferMediaTypeFromMime(f.mimetype || 'image/png'),
                  source: 'upload',
                })
              } catch (regErr) {
                console.error('[homepage-config] media library register (card icon):', regErr)
              }
            }
          } else if (rawBodyCards[i] && Object.prototype.hasOwnProperty.call(rawBodyCards[i], 'icon')) {
            cards[i].icon = safeString(rawBodyCards[i].icon)
          }

          const bgf = byField(`cardBackground_${i}`)
          if (bgf?.buffer?.length) {
            if (!isS3CmsConfigured()) {
              return res.status(503).json({ error: 'S3 is not configured; cannot upload card background image.' })
            }
            const ext = guessExt(bgf.originalname, bgf.mimetype, 'jpg')
            const key = normalizeS3ObjectKey(`universal-cms/homepage/card-bg/card-bg-${i}-${Date.now()}.${ext}`)
            const bgUrl = await uploadBufferToS3({
              key,
              buffer: bgf.buffer,
              contentType: bgf.mimetype || 'image/jpeg',
            })
            cards[i].backgroundImage = bgUrl
            if (isMongoConnected()) {
              try {
                await registerCmsMediaRecord({
                  section: 'homepage',
                  url: bgUrl,
                  s3Key: key,
                  contentType: bgf.mimetype || 'image/jpeg',
                  type: inferMediaTypeFromMime(bgf.mimetype || 'image/jpeg'),
                  source: 'upload',
                })
              } catch (regErr) {
                console.error('[homepage-config] media library register (card bg):', regErr)
              }
            }
          } else if (rawBodyCards[i] && Object.prototype.hasOwnProperty.call(rawBodyCards[i], 'backgroundImage')) {
            cards[i].backgroundImage = safeString(rawBodyCards[i].backgroundImage)
          }
        }

        const backgroundScope = body.backgroundScope === 'global' ? 'global' : 'home'

        const next = {
          docKey: 'singleton',
          type: 'homepage_config',
          backgroundImage,
          backgroundVideo,
          isVideoEnabled: body.isVideoEnabled !== undefined ? Boolean(body.isVideoEnabled) : Boolean(base.isVideoEnabled),
          backgroundScope,
          colors: mergeColors(base, body),
          text: mergeText(base, body),
          footer: mergeFooterPersist(base, body),
          cards,
        }

        const saved = await HomepageConfig.findOneAndUpdate(
          { docKey: 'singleton' },
          { $set: next },
          { upsert: true, new: true, runValidators: true },
        ).exec()

        const out = mergePublicPayload(saved.toObject ? saved.toObject() : saved)
        let mediaLibrary = []
        try {
          const rows = await listMediaBySection('homepage')
          mediaLibrary = rows.map((r) => serializeMediaDoc(r)).filter(Boolean)
        } catch (libErr) {
          console.error('[homepage-config] POST mediaLibrary:', libErr)
        }
        return res.json({ ...out, mediaLibrary })
      } catch (e) {
        console.error('[homepage-config] POST failed:', e)
        return res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to save homepage config.' })
      }
    },
  )
}

function guessExt(originalName, mime, fallback) {
  const base = String(originalName || '').split(/[/\\]/).pop() || ''
  const dot = base.lastIndexOf('.')
  if (dot >= 0) {
    const ext = base.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '')
    if (ext.length <= 8) return ext || fallback
  }
  const m = String(mime || '').toLowerCase()
  if (m.includes('png')) return 'png'
  if (m.includes('jpeg') || m.includes('jpg')) return 'jpg'
  if (m.includes('webp')) return 'webp'
  if (m.includes('mp4')) return 'mp4'
  if (m.includes('webm')) return 'webm'
  return fallback
}
