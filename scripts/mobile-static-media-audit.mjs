/**
 * Phases 1–6: Mobile static platform media inventory, reference trace, S3 verify, removal plan.
 * Does NOT delete any files.
 *
 * Usage:
 *   node scripts/mobile-static-media-audit.mjs
 *
 * Env (optional):
 *   S3_BUCKET=pak-population-data
 *   S3_REGION=eu-north-1
 *   API_BASE=https://api.infraresilience.org
 *   AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY — enables S3 HeadObject + upload missing
 *   UPLOAD_MISSING=1 — upload local files missing from S3 (requires AWS creds)
 *   PROXY_SAMPLE_LIMIT=200 — max proxy HEAD probes (0 = all)
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import dotenv from 'dotenv'

dotenv.config({ path: path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.env') })

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.join(__dirname, '..')
const docsDir = path.join(repoRoot, 'docs')

const MEDIA_EXT = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif',
  '.mp4', '.mov', '.m4v', '.mp3', '.wav', '.m4a', '.pdf',
])

const SKIP_DIR_NAMES = new Set([
  'node_modules', '.git', '.gradle', 'build', 'coverage', '.cursor',
  'GlobalBuildingAtlas-main', '.idea', '.vscode',
])

const SCAN_ROOTS = [
  'public',
  'src',
  'android',
  'assets',
  'Material Hub Digital Portal',
  'Disaster Dashboard UX Flow',
  'Fire Safety Risk Calculator',
  'portals',
  'dist',
]

const BUCKET = String(process.env.S3_BUCKET || 'pak-population-data').trim()
const REGION = String(process.env.S3_REGION || process.env.AWS_REGION || 'eu-north-1').trim()
const API_BASE = String(process.env.API_BASE || process.env.VITE_SITE_URL || 'https://api.infraresilience.org')
  .trim()
  .replace(/\/+$/, '')
const UPLOAD_MISSING = process.env.UPLOAD_MISSING === '1'
const PROXY_SAMPLE_LIMIT = Number(process.env.PROXY_SAMPLE_LIMIT ?? 300)

const TEXT_EXT = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.html', '.css', '.md', '.vue',
])

const REQUIRED_LOCAL_PATTERNS = [
  /android[\\/]app[\\/]src[\\/]main[\\/]res[\\/]/i,
  /[\\/]mipmap-/i,
  /ic_launcher/i,
  /splash/i,
  /favicon\.ico$/i,
  /[\\/]icons[\\/]/i,
  /apple-touch-icon/i,
  /pwa.*icon/i,
  /manifest.*icon/i,
]

/** @type {Record<string, string>} */
let exactLocalToS3 = {}

function loadExactLocalMap() {
  const file = path.join(repoRoot, 'src', 'utils', 'contentMediaLocalMap.ts')
  if (!fs.existsSync(file)) return
  const src = fs.readFileSync(file, 'utf8')
  const re = /'([^']+)':\s*'([^']+)'/g
  let m
  while ((m = re.exec(src))) {
    if (m[1].includes('/') || m[1].includes('.')) {
      exactLocalToS3[m[1]] = m[2]
    }
  }
}

function uniqueKeys(list) {
  return [...new Set(list.filter(Boolean))]
}

/** Mirror `inferS3KeysFromLocalPath` in contentMediaResolver.ts */
function inferS3KeyCandidates(relPosix) {
  const p = relPosix.replace(/\\/g, '/')
  const rel = p.startsWith('public/') ? p.slice('public/'.length) : p
  const keys = []

  const exact = exactLocalToS3[rel] ?? exactLocalToS3[rel.toLowerCase()] ?? exactLocalToS3[p] ?? exactLocalToS3[p.toLowerCase()]
  if (exact) keys.push(exact)

  const full = p.startsWith('public/') ? p : `public/${p}`

  const pgbc = full.match(/^(?:public\/)?pgbc\/(.+\.pdf)$/i)
  if (pgbc) {
    keys.push(`resilience360/pgbc/${pgbc[1]}`, `pgbc/${pgbc[1]}`, `PGBC/${pgbc[1].split('/').pop()}`)
  }

  const mhGuide = full.match(/^(?:public\/)?material-hubs\/(?:assets\/guidance|guidance-images|Guidance images)\/(.+)$/i)
  if (mhGuide) {
    const file = mhGuide[1].replace(/\\/g, '/')
    const slug = file.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
    keys.push(
      `resilience360-static/portals/material-hubs/material-hubs-guidance-${slug}/${file}`,
      `resilience360/material-hubs/guidance/${file}`,
    )
  }

  const mhHub = full.match(/^(?:public\/)?material-hubs\/assets\/hubs\/(.+)$/i)
  if (mhHub) {
    const file = mhHub[1]
    const hub = file.replace(/\.[^.]+$/, '').toLowerCase()
    keys.push(`resilience360-static/portals/material-hubs/material-hubs-${hub}/${file}`)
  }

  const mhMat = full.match(/^(?:public\/)?material-hubs\/assets\/materials\/(.+)$/i)
  if (mhMat) {
    const file = mhMat[1]
    const id = file.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
    keys.push(`resilience360-static/portals/material-hubs/material-hubs-${id}/${file}`)
  }

  const disaster = full.match(
    /^(?:public\/)?(?:assets\/for-disaster-dashboard|disaster-dashboard\/assets\/for disaster dashboard)\/([^/]+)\/(.+)$/i,
  )
  if (disaster) {
    const folder = disaster[1].toLowerCase().trim().replace(/\s*\/\s*/g, '-').replace(/[_\s]+/g, '-').replace(/-+/g, '-')
    const file = disaster[2].toLowerCase()
    const kind = file.includes('video') ? 'video.mp4' : file.includes('audio') ? 'audio.m4a' : file.startsWith('image') ? 'image.png' : file
    keys.push(
      `resilience360/disaster-dashboard/${folder}/${kind}`,
      `resilience360-static/disaster-dashboard/${folder}/${kind}`,
      `disaster-dashboard/${folder}/${kind}`,
    )
  }

  const retrofit = full.match(/^(?:public\/)?assets\/pdfs\/(.+\.pdf)$/i)
  if (retrofit) {
    keys.push(`resilience360/retrofit/${retrofit[1]}`, `resilience360-static/retrofit/${retrofit[1]}`)
  }

  const infra = full.match(/^(?:public\/)?assets\/models\/(.+)$/i)
  if (infra) {
    const rest = infra[1].replace(/\\/g, '/')
    const folder = rest.split('/')[0]?.toLowerCase().replace(/[^a-z0-9-]+/g, '-') ?? 'default'
    if (/\.pdf$/i.test(rest)) {
      keys.push(`resilient-infra-models/${folder}/model.pdf`, `resilience360/infra-models/${rest}`)
    } else {
      keys.push(`resilient-infra-models/${folder}/image.jpeg`, `resilience360/infra-models/${rest}`)
    }
  }

  const learn = full.match(/^(?:public\/)?(?:assets\/)?learn(?:-and-train)?\/(.+\.(?:mp4|webm|m4a))$/i)
  if (learn) {
    keys.push(`learn-and-train/${learn[1]}`, `resilience360/learn/${learn[1]}`)
  }

  if (/^spotlight[\\/].+/i.test(rel)) {
    const file = rel.split('/').pop() ?? rel
    keys.push(`resilience360-static/spotlight carousel home/${file}`, `resilience360-static/spotlight carosel home/${file}`)
  }

  if (/\.pdf$/i.test(rel) && !rel.includes('/')) {
    keys.push(`resilience360/pgbc/${rel}`, `PGBC/${rel}`)
  }

  if (keys.length === 0) {
    if (p.startsWith('public/')) keys.push(`resilience360-static/migrated/${p.replace(/^public\//, '')}`)
    else if (p.startsWith('src/')) keys.push(`resilience360/${p.replace(/^src\//, '')}`)
    else keys.push(`resilience360/migrated/${p}`)
  }

  return uniqueKeys(keys)
}

function inferS3Key(relPosix) {
  return inferS3KeyCandidates(relPosix)[0] ?? ''
}

function mediaType(ext) {
  const e = ext.toLowerCase()
  if (['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif'].includes(e)) return 'image'
  if (['.mp4', '.mov', '.m4v'].includes(e)) return 'video'
  if (['.mp3', '.wav', '.m4a'].includes(e)) return 'audio'
  if (e === '.pdf') return 'pdf'
  return 'other'
}

function inferSection(rel, refs) {
  const p = rel.toLowerCase()
  const refStr = refs.join(' ').toLowerCase()
  if (p.includes('pgbc') || refStr.includes('pgbc')) return 'PGBC'
  if (p.includes('material-hub') || refStr.includes('material')) return 'Material Hubs'
  if (p.includes('disaster') || refStr.includes('disaster')) return 'Disaster Dashboard'
  if (p.includes('learn') || refStr.includes('learn')) return 'Learn'
  if (p.includes('retrofit') || refStr.includes('retrofit')) return 'Retrofit'
  if (p.includes('infra') || refStr.includes('infra')) return 'Infra Models'
  if (p.includes('portal') || refStr.includes('portal')) return 'Portals'
  if (p.includes('android') && p.includes('res')) return 'Android launcher/res'
  if (p.startsWith('dist/')) return 'Build output'
  if (refStr.includes('homepage') || p.includes('home')) return 'Homepage'
  if (refStr.includes('readiness')) return 'Readiness'
  if (refStr.includes('best-practice')) return 'Best Practices'
  return 'General'
}

function classifyAsset(rel, used, isRequiredLocal) {
  if (rel.replace(/\\/g, '/').startsWith('dist/')) return 'Build artifact'
  if (isRequiredLocal) return 'Required local asset'
  if (!used) return 'Unused media'
  return 'Content media'
}

function shouldSkipDir(name) {
  return SKIP_DIR_NAMES.has(name)
}

function walkMediaFiles() {
  /** @type {Array<{rel: string, size: number, ext: string}>} */
  const files = []

  function walk(absDir, relPrefix) {
    if (!fs.existsSync(absDir)) return
    for (const ent of fs.readdirSync(absDir, { withFileTypes: true })) {
      if (ent.isDirectory()) {
        if (shouldSkipDir(ent.name)) continue
        walk(path.join(absDir, ent.name), relPrefix ? `${relPrefix}/${ent.name}` : ent.name)
        continue
      }
      const ext = path.extname(ent.name).toLowerCase()
      if (!MEDIA_EXT.has(ext)) continue
      const rel = relPrefix ? `${relPrefix}/${ent.name}` : ent.name
      const full = path.join(absDir, ent.name)
      let size = 0
      try {
        size = fs.statSync(full).size
      } catch { /* */ }
      files.push({ rel: rel.replace(/\\/g, '/'), size, ext })
    }
  }

  for (const root of SCAN_ROOTS) {
    walk(path.join(repoRoot, root), root)
  }
  return files
}

function buildReferenceIndex() {
  /** @type {Map<string, Set<string>>} */
  const index = new Map()

  function addRef(needle, source) {
    if (!needle || needle.length < 4) return
    const n = needle.replace(/\\/g, '/')
    let set = index.get(n)
    if (!set) {
      set = new Set()
      index.set(n, set)
    }
    set.add(source)
  }

  function walkSources(dir, prefix = '') {
    const abs = path.join(repoRoot, dir)
    if (!fs.existsSync(abs)) return
    for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${ent.name}` : ent.name
      if (ent.isDirectory()) {
        if (shouldSkipDir(ent.name)) continue
        walkSources(path.join(dir, ent.name), rel)
        continue
      }
      const ext = path.extname(ent.name).toLowerCase()
      if (!TEXT_EXT.has(ext)) continue
      const full = path.join(repoRoot, rel)
      let text = ''
      try {
        text = fs.readFileSync(full, 'utf8')
      } catch {
        continue
      }
      addRef(rel, rel)
      const basename = path.basename(rel)
      if (basename.length >= 5) addRef(basename, rel)
    }
  }

  for (const root of ['src', 'public', 'server', 'scripts', 'Material Hub Digital Portal', 'Disaster Dashboard UX Flow', 'android', 'index.html', 'capacitor.config.ts']) {
    const abs = path.join(repoRoot, root)
    if (!fs.existsSync(abs)) continue
    if (fs.statSync(abs).isFile()) {
      const text = fs.readFileSync(abs, 'utf8')
      const rel = root
      for (const m of text.matchAll(/['"`]([^'"`]{4,200}\.(?:png|jpe?g|webp|svg|gif|mp4|mov|m4v|mp3|wav|m4a|pdf))['"`]/gi)) {
        addRef(m[1], rel)
      }
    } else {
      walkSources(root)
    }
  }

  const staticDir = path.join(repoRoot, 'src', 'data', 'static')
  if (fs.existsSync(staticDir)) {
    for (const f of fs.readdirSync(staticDir)) {
      if (!f.endsWith('.json')) continue
      const rel = `src/data/static/${f}`
      const full = path.join(repoRoot, rel)
      let text = ''
      try {
        text = fs.readFileSync(full, 'utf8')
      } catch {
        continue
      }
      for (const m of text.matchAll(/['"`]([^'"`]{4,200}\.(?:png|jpe?g|webp|svg|gif|mp4|mov|m4v|mp3|wav|m4a|pdf))['"`]/gi)) {
        addRef(m[1], rel)
      }
    }
  }

  return index
}

function findReferences(rel, index) {
  const refs = new Set()
  const posix = rel.replace(/\\/g, '/')
  const variants = [
    posix,
    posix.replace(/^public\//, ''),
    posix.split('/').slice(-2).join('/'),
    path.basename(posix),
  ]
  for (const v of variants) {
    const hit = index.get(v)
    if (hit) for (const r of hit) refs.add(r)
  }
  for (const [key, sources] of index) {
    if (key.includes(posix) || posix.includes(key)) {
      for (const s of sources) refs.add(s)
    }
  }
  return [...refs].slice(0, 8)
}

function isRequiredLocal(rel) {
  return REQUIRED_LOCAL_PATTERNS.some((re) => re.test(rel))
}

function proxyUrl(s3Key) {
  const enc = s3Key.split('/').filter(Boolean).map((s) => encodeURIComponent(s)).join('/')
  return `${API_BASE}/static/media/s3/${enc}`
}

function formatBytes(n) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

async function headS3(s3, key) {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }))
    return { exists: true, method: 'sdk-head' }
  } catch (e) {
    if (e?.name === 'NotFound' || e?.$metadata?.httpStatusCode === 404) {
      return { exists: false, method: 'sdk-404' }
    }
    return { exists: false, method: 'sdk-error', error: String(e?.message || e) }
  }
}

async function resolveS3Presence(s3, candidates) {
  for (const key of candidates) {
    const r = await headS3(s3, key)
    if (r.exists) return { exists: true, key, method: r.method }
  }
  return { exists: false, key: candidates[0] ?? '', method: 'sdk-missing-all-candidates' }
}

async function headPublic(key) {
  const url = `https://${BUCKET}.s3.${REGION}.amazonaws.com/${key.split('/').map(encodeURIComponent).join('/')}`
  try {
    const res = await fetch(url, { method: 'HEAD' })
    return { exists: res.ok, status: res.status, url }
  } catch (e) {
    return { exists: false, error: String(e?.message || e), url }
  }
}

async function probeProxy(url) {
  const head = await fetch(url, { method: 'HEAD', redirect: 'follow' }).catch((e) => ({
    ok: false,
    status: 0,
    error: String(e?.message || e),
  }))
  const headOk = head.ok === true
  let rangeOk = false
  if (headOk) {
    const range = await fetch(url, { headers: { Range: 'bytes=0-1023' }, redirect: 'follow' }).catch(() => null)
    rangeOk = range && (range.status === 206 || range.ok)
  }
  return { headOk, headStatus: head.status || 0, rangeOk }
}

function contentTypeForExt(ext) {
  const map = {
    '.pdf': 'application/pdf',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.gif': 'image/gif',
    '.mp4': 'video/mp4',
    '.mov': 'video/quicktime',
    '.m4v': 'video/x-m4v',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.m4a': 'audio/mp4',
  }
  return map[ext.toLowerCase()] || 'application/octet-stream'
}

async function uploadMissing(s3, localPath, key) {
  const body = fs.readFileSync(localPath)
  const ext = path.extname(localPath)
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentType: contentTypeForExt(ext),
    }),
  )
}

function mdTable(headers, rows) {
  const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')
  const lines = [
    `| ${headers.join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
  ]
  for (const row of rows) {
    lines.push(`| ${row.map(esc).join(' | ')} |`)
  }
  return lines.join('\n')
}

async function mapPool(items, concurrency, fn) {
  const results = new Array(items.length)
  let i = 0
  async function worker() {
    while (i < items.length) {
      const idx = i++
      results[idx] = await fn(items[idx], idx)
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()))
  return results
}

async function main() {
  loadExactLocalMap()
  console.info('[audit] scanning media files...')
  const mediaFiles = walkMediaFiles()
  console.info(`[audit] found ${mediaFiles.length} media files`)

  console.info('[audit] building reference index...')
  const refIndex = buildReferenceIndex()

  const s3 = new S3Client({ region: REGION })

  let uploaded = 0

  const rows = await mapPool(mediaFiles, 12, async (file) => {
    const refs = findReferences(file.rel, refIndex)
    const used = refs.length > 0 || Boolean(exactLocalToS3[path.basename(file.rel)])
    const reqLocal = isRequiredLocal(file.rel)
    const classification = classifyAsset(file.rel, used, reqLocal)
    const s3Candidates = inferS3KeyCandidates(file.rel)
    const s3Key = s3Candidates[0] ?? ''
    const inResilience = s3Candidates.some((k) => k.startsWith('resilience360/') || k.startsWith('resilient-infra-models/'))
    const inCms = s3Candidates.some((k) => k.startsWith('resilience360-static/'))
    const candidateS3 = classification === 'Content media' || classification === 'Unused media'
    const candidateRemoval =
      candidateS3 && !reqLocal && classification !== 'Build artifact' && classification !== 'Required local asset'

    let s3Exists = false
    let s3CheckMethod = 'skipped'
    let resolvedS3Key = s3Key
    const presence = await resolveS3Presence(s3, s3Candidates)
    s3Exists = presence.exists
    resolvedS3Key = presence.key || s3Key
    s3CheckMethod = presence.method
    if (!s3Exists && UPLOAD_MISSING && candidateS3 && !reqLocal && resolvedS3Key) {
      try {
        await uploadMissing(s3, path.join(repoRoot, file.rel), resolvedS3Key)
        s3Exists = true
        uploaded++
        s3CheckMethod = 'uploaded'
      } catch (e) {
        s3CheckMethod = `upload-failed: ${e?.message || e}`
      }
    }

    return {
      path: file.rel,
      size: file.size,
      type: mediaType(file.ext),
      refs: refs.join('; ') || '—',
      used: used ? 'Yes' : 'No',
      classification,
      section: inferSection(file.rel, refs),
      candidateS3: candidateS3 ? 'Yes' : 'No',
      candidateRemoval: candidateRemoval ? 'Yes' : 'No',
      s3Key: resolvedS3Key,
      s3Candidates: s3Candidates.join(' | '),
      s3Exists,
      s3CheckMethod,
      inResilience,
      inCms,
    }
  })

  const contentRows = rows.filter((r) => r.classification !== 'Build artifact')
  const totalSize = contentRows.reduce((a, r) => a + r.size, 0)
  const inS3 = contentRows.filter((r) => r.s3Exists).length
  const missingS3 = contentRows.filter((r) => !r.s3Exists && r.candidateS3 === 'Yes').length
  const safeRemove = contentRows.filter(
    (r) => r.s3Exists && r.candidateRemoval === 'Yes' && r.used === 'Yes',
  )
  const notSafeRemove = contentRows.filter((r) => r.classification === 'Required local asset' || !r.s3Exists || r.used === 'No')
  const manualReview = contentRows.filter(
    (r) => r.candidateRemoval === 'Yes' && (!r.s3Exists || r.used === 'No'),
  )

  fs.mkdirSync(docsDir, { recursive: true })

  // Phase 1
  const p1 = [
    '# Mobile Static Migration Audit (Phase 1)',
    '',
    `Generated: ${new Date().toISOString()}`,
    `Branch: android-static-reconcile`,
    `Repository: \`${repoRoot}\``,
    '',
    '## Summary',
    '',
    `- **Total media files scanned:** ${mediaFiles.length}`,
    `- **Content + local (excl. dist artifacts):** ${contentRows.length}`,
    `- **Total content media size:** ${formatBytes(totalSize)}`,
    `- **S3 verified present:** ${inS3}`,
    `- **Missing from S3 (content candidates):** ${missingS3}`,
    `- **Uploaded this run:** ${uploaded}`,
    '',
    '## Classification legend',
    '',
    '| Class | Meaning |',
    '| --- | --- |',
    '| Required local asset | Launcher icons, Android res, splash — keep local |',
    '| Content media | Referenced content — should load from S3 via proxy |',
    '| Unused media | No code reference found — review before removal |',
    '| Build artifact | Under `dist/` — regenerate on build |',
    '',
    mdTable(
      ['Full Path', 'File Size', 'Media Type', 'Referenced By', 'Used?', 'Candidate For S3?', 'Candidate For Removal?'],
      contentRows.map((r) => [
        r.path,
        formatBytes(r.size),
        r.type,
        r.refs,
        r.used,
        r.candidateS3,
        r.candidateRemoval,
      ]),
    ),
  ]
  fs.writeFileSync(path.join(docsDir, 'MOBILE_STATIC_MIGRATION_AUDIT.md'), p1.join('\n'))
  console.info('[audit] wrote MOBILE_STATIC_MIGRATION_AUDIT.md')

  // Phase 2
  const bySection = new Map()
  for (const r of contentRows) {
    const sec = r.section
    if (!bySection.has(sec)) bySection.set(sec, [])
    bySection.get(sec).push(r)
  }
  const p2 = [
    '# Media Reference Map (Phase 2)',
    '',
    `Generated: ${new Date().toISOString()}`,
    '',
    'Maps local media files to application areas (component / section / portal).',
    '',
  ]
  for (const [sec, secRows] of [...bySection.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    p2.push(`## ${sec}`, '')
    p2.push(
      mdTable(
        ['Local file', 'S3 key', 'Referenced by', 'Used'],
        secRows.map((r) => [r.path, r.s3Key, r.refs, r.used]),
      ),
    )
    p2.push('')
  }
  fs.writeFileSync(path.join(docsDir, 'MEDIA_REFERENCE_MAP.md'), p2.join('\n'))
  console.info('[audit] wrote MEDIA_REFERENCE_MAP.md')

  // Phase 3
  const p3 = [
    '# S3 Media Verification Report (Phase 3)',
    '',
    `Generated: ${new Date().toISOString()}`,
    `Bucket: \`s3://${BUCKET}/\``,
    `Prefixes: \`resilience360/\`, \`resilience360-static/\`, \`resilient-infra-models/\``,
    `Check method: AWS SDK HeadObject (private bucket; multiple key candidates per file)`,
    '',
    '## Summary',
    '',
    `- Verified in S3: **${inS3}** / ${contentRows.length}`,
    `- Missing (content candidates): **${missingS3}**`,
    '',
    mdTable(
      ['Local File', 'S3 Key', 'Exists In S3', 'Check', 'Safe To Remove'],
      contentRows.map((r) => [
        r.path,
        r.s3Key,
        r.s3Exists ? 'Yes' : 'No',
        r.s3CheckMethod,
        r.s3Exists && r.candidateRemoval === 'Yes' && r.used === 'Yes' ? 'Yes (after proxy test)' : 'No',
      ]),
    ),
  ]
  fs.writeFileSync(path.join(docsDir, 'S3_MEDIA_VERIFICATION_REPORT.md'), p3.join('\n'))
  console.info('[audit] wrote S3_MEDIA_VERIFICATION_REPORT.md')

  // Phase 5 proxy validation (sample or all content with s3)
  const proxyCandidates = contentRows.filter((r) => r.s3Exists && r.candidateS3 === 'Yes')
  const toProbe =
    PROXY_SAMPLE_LIMIT > 0 && proxyCandidates.length > PROXY_SAMPLE_LIMIT
      ? proxyCandidates.slice(0, PROXY_SAMPLE_LIMIT)
      : proxyCandidates
  console.info(`[audit] probing ${toProbe.length} proxy URLs...`)
  /** @type {Array<any>} */
  const proxyRows = []
  const probed = await mapPool(toProbe, 8, async (r) => {
    const url = proxyUrl(r.s3Key)
    const probe = await probeProxy(url)
    return { ...r, proxyUrl: url, ...probe }
  })
  proxyRows.push(...probed)
  const proxyOk = proxyRows.filter((p) => p.headOk).length
  const rangeOk = proxyRows.filter((p) => p.rangeOk).length

  const p5 = [
    '# S3 Proxy Validation Report (Phase 5)',
    '',
    `Generated: ${new Date().toISOString()}`,
    `API base: \`${API_BASE}\``,
    `Probed: ${toProbe.length} objects (limit: ${PROXY_SAMPLE_LIMIT || 'none'})`,
    '',
    '## Summary',
    '',
    `- HEAD OK: **${proxyOk}** / ${toProbe.length}`,
    `- Range (206/OK): **${rangeOk}** / ${toProbe.length}`,
    '',
    mdTable(
      ['S3 Key', 'Proxy URL', 'HEAD', 'HEAD Status', 'Range OK'],
      proxyRows.map((p) => [p.s3Key, p.proxyUrl, p.headOk ? 'OK' : 'FAIL', p.headStatus, p.rangeOk ? 'OK' : 'FAIL']),
    ),
  ]
  fs.writeFileSync(path.join(docsDir, 'S3_PROXY_VALIDATION_REPORT.md'), p5.join('\n'))
  console.info('[audit] wrote S3_PROXY_VALIDATION_REPORT.md')

  // Phase 6 removal plan
  const removableSize = safeRemove.reduce((a, r) => a + r.size, 0)
  const p6 = [
    '# Media Removal Plan (Phase 6 — SAFETY GATE)',
    '',
    `Generated: ${new Date().toISOString()}`,
    '',
    '**NO FILES HAVE BEEN DELETED.** This document is planning-only.',
    '',
    '## Summary',
    '',
    `- Safe to remove (S3 verified + referenced + not required local): **${safeRemove.length}** files (${formatBytes(removableSize)})`,
    `- Not safe to remove: **${notSafeRemove.length}**`,
    `- Requires manual review: **${manualReview.length}**`,
    '',
    '## SAFE TO REMOVE (pending proxy sign-off)',
    '',
    safeRemove.length
      ? mdTable(
          ['Local file', 'Size', 'S3 key'],
          safeRemove.map((r) => [r.path, formatBytes(r.size), r.s3Key]),
        )
      : '_None auto-qualified — complete proxy validation and re-run audit._',
    '',
    '## NOT SAFE TO REMOVE',
    '',
    mdTable(
      ['Local file', 'Reason'],
      notSafeRemove.slice(0, 150).map((r) => [
        r.path,
        r.classification === 'Required local asset'
          ? 'Required launcher/splash/res asset'
          : !r.s3Exists
            ? 'Not verified in S3'
            : r.used === 'No'
              ? 'No reference / unused'
              : 'Build or platform requirement',
      ]),
    ),
    notSafeRemove.length > 150 ? `\n_… and ${notSafeRemove.length - 150} more._\n` : '',
    '## REQUIRES MANUAL REVIEW',
    '',
    manualReview.length
      ? mdTable(
          ['Local file', 'S3 key', 'Exists', 'Used', 'Notes'],
          manualReview.map((r) => [
            r.path,
            r.s3Key,
            r.s3Exists ? 'Yes' : 'No',
            r.used,
            !r.s3Exists ? 'Upload to S3 first' : 'Unreferenced — confirm orphan',
          ]),
        )
      : '_None._',
  ]
  fs.writeFileSync(path.join(docsDir, 'MEDIA_REMOVAL_PLAN.md'), p6.join('\n'))
  console.info('[audit] wrote MEDIA_REMOVAL_PLAN.md')

  // Write machine summary for final output
  const summary = {
    totalCount: mediaFiles.length,
    contentCount: contentRows.length,
    totalSize,
    inS3,
    missingS3,
    safeRemoveCount: safeRemove.length,
    safeRemoveBytes: removableSize,
    notSafeCount: notSafeRemove.length,
    manualReviewCount: manualReview.length,
    proxyProbed: toProbe.length,
    proxyHeadOk: proxyOk,
    uploaded,
  }
  fs.writeFileSync(path.join(docsDir, '.media-audit-summary.json'), JSON.stringify(summary, null, 2))
  console.info('[audit] summary', summary)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

