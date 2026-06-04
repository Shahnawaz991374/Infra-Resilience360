/**
 * Finalize static Android: S3 canonical keys, proxy URLs in static JSON, prune bundled content media.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CopyObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.join(__dirname, '..')

const BUCKET = 'pak-population-data'
const REGION = 'eu-north-1'
const s3 = new S3Client({ region: REGION })

const DISASTER_SLUGS = [
  ['Cold wave', 'cold-wave', null],
  ['Crop Fire', 'crop-fire', null],
  ['Earthquake', 'earthquake', 'Earthquake'],
  ['Flood', 'flood', 'Flood'],
  ['Heatwave', 'heatwave', 'Heatwave'],
  ['Landslide', 'landslide', 'Landslide'],
  ['Loadshedding', 'load-shedding', 'Loadshedding'],
  ['Smog', 'smog', 'Smog'],
  ['Storm Cyclone', 'storm-cyclone', null],
  ['Urban fire', 'urban-fire', null],
]

const PGBC_KEYS = {
  'All Codes/Building Code of Pakistan 2021/Building Code of Pakistan 2021.pdf':
    'resilience360/pgbc/All Codes/Building Code of Pakistan 2021/Building Code of Pakistan 2021.pdf',
  'All Codes/Green Building Code of Pakistan 2023/Green Building Code of Pakistan 2023.pdf':
    'resilience360/pgbc/All Codes/Green Building Code of Pakistan 2023/Green Building Code of Pakistan 2023.pdf',
  'All Codes/Building Code of Pakistan 2007/Building Code of Pakistan 2007.pdf':
    'resilience360/pgbc/All Codes/Building Code of Pakistan 2007/Building Code of Pakistan 2007.pdf',
  'All Codes/BCP-Energy-Provisions-2011/BCP-Energy-Provisions-2011.pdf':
    'resilience360/pgbc/All Codes/BCP-Energy-Provisions-2011/BCP-Energy-Provisions-2011.pdf',
  'All Codes/Building-Code-of-Pakistan-Fire-Safety-Provisions-2016/Building-Code-of-Pakistan-Fire-Safety-Provisions-2016.pdf':
    'resilience360/pgbc/All Codes/Building-Code-of-Pakistan-Fire-Safety-Provisions-2016/Building-Code-of-Pakistan-Fire-Safety-Provisions-2016.pdf',
  'All Codes/ecbc23/ecbc23.pdf': 'resilience360/pgbc/All Codes/ecbc23/ecbc23.pdf',
  'All Codes/Pakistan-Electric-Telecommunication-Safety-Code-PETSAC-2014/Pakistan-Electric-Telecommunication-Safety-Code-PETSAC-2014.pdf':
    'resilience360/pgbc/All Codes/Pakistan-Electric-Telecommunication-Safety-Code-PETSAC-2014/Pakistan-Electric-Telecommunication-Safety-Code-PETSAC-2014.pdf',
  'All Codes/standardization-of-building-codes-standards-and-specifications-for-low-cost-affordable-units-2021/standardization-of-building-codes-standards-and-specifications-for-low-cost-affordable-units-2021.pdf':
    'resilience360/pgbc/All Codes/standardization-of-building-codes-standards-and-specifications-for-low-cost-affordable-units-2021/standardization-of-building-codes-standards-and-specifications-for-low-cost-affordable-units-2021.pdf',
}

/** Remove from repo after S3 verified (not icons/logos/splash). */
const PRUNE_LOCAL_DIRS = [
  'public/assets/for-disaster-dashboard',
  'public/assets/pdfs',
  'public/assets/models',
  'public/pgbc/All Codes',
  'public/material-hubs/assets',
  'public/material-hubs/Guidance images',
  'public/disaster-dashboard/assets',
]

const KEEP_LOCAL_FILES = new Set([
  'public/icons/app-brand-icon.png',
  'public/icons/icon.svg',
  'public/icons/icon-maskable.svg',
  'public/apple-touch-icon.svg',
  'public/app-background.webp',
])

async function head(key) {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }))
    return true
  } catch {
    return false
  }
}

async function copy(from, to) {
  await s3.send(
    new CopyObjectCommand({
      Bucket: BUCKET,
      CopySource: `${BUCKET}/${from.split('/').map(encodeURIComponent).join('/')}`,
      Key: to,
    }),
  )
}

async function upload(local, key, ct) {
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: fs.readFileSync(local),
      ContentType: ct,
    }),
  )
}

function localDisasterImage(folder) {
  const base = path.join(repoRoot, 'public/assets/for-disaster-dashboard', folder)
  for (const n of ['Image.png', 'image.png']) {
    const p = path.join(base, n)
    if (fs.existsSync(p)) return p
  }
  return null
}

async function ensureDisasterKeys() {
  const log = []
  for (const [folder, slug, pascal] of DISASTER_SLUGS) {
    const imgKey = `resilience360/disaster-dashboard/${slug}/image.png`
    if (!(await head(imgKey))) {
      if (pascal && (await head(`resilience360/disaster-dashboard/${pascal}/image.png`))) {
        await copy(`resilience360/disaster-dashboard/${pascal}/image.png`, imgKey)
        log.push({ slug, action: 's3-copy-image', from: pascal })
      } else {
        const local = localDisasterImage(folder)
        if (local) {
          await upload(local, imgKey, 'image/png')
          log.push({ slug, action: 'upload-image', local })
        }
      }
    }
    const audKey = `resilience360/disaster-dashboard/${slug}/audio.m4a`
    if (!(await head(audKey)) && pascal) {
      for (const a of ['audio.m4a', 'auio.m4a']) {
        const src = `resilience360/disaster-dashboard/${pascal}/${a}`
        if (await head(src)) {
          await copy(src, audKey)
          log.push({ slug, action: 's3-copy-audio' })
          break
        }
      }
    }
  }
  return log
}

async function ensurePgbcKeys() {
  const log = []
  for (const [rel, key] of Object.entries(PGBC_KEYS)) {
    if (await head(key)) continue
    const local = path.join(repoRoot, 'public/pgbc', rel)
    if (fs.existsSync(local)) {
      await upload(local, key, 'application/pdf')
      log.push({ rel, action: 'upload-pdf' })
    }
  }
  return log
}

function patchHomepageJson() {
  const p = path.join(repoRoot, 'src/data/static/homepage.json')
  const data = JSON.parse(fs.readFileSync(p, 'utf8'))
  const proxy = (key) => `/static/media/s3/${key.split('/').map(encodeURIComponent).join('/')}`
  data.backgroundImage = proxy('resilience360/background/home.jpg')
  data.backgroundVideo = proxy('resilience360/background/home.mp4')
  if (data.backgroundMedia) {
    data.backgroundMedia.image = data.backgroundImage
    data.backgroundMedia.video = data.backgroundVideo
  }
  fs.writeFileSync(p, `${JSON.stringify(data, null, 2)}\n`)
}

function pruneLocalContentMedia() {
  const removed = []
  for (const rel of PRUNE_LOCAL_DIRS) {
    const abs = path.join(repoRoot, rel)
    if (!fs.existsSync(abs)) continue
    fs.rmSync(abs, { recursive: true, force: true })
    removed.push(rel)
  }
  return removed
}

async function main() {
  console.info('[finalize] ensuring disaster S3 keys...')
  const d = await ensureDisasterKeys()
  console.info('[finalize] disaster', d.length, 'actions')
  console.info('[finalize] ensuring PGBC S3 keys...')
  const p = await ensurePgbcKeys()
  console.info('[finalize] pgbc', p.length, 'actions')
  patchHomepageJson()
  console.info('[finalize] patched homepage.json proxy URLs')
  const removed = pruneLocalContentMedia()
  console.info('[finalize] removed local dirs', removed.length)
  fs.writeFileSync(
    path.join(repoRoot, 'docs', '.finalize-static-log.json'),
    JSON.stringify({ disaster: d, pgbc: p, removed, at: new Date().toISOString() }, null, 2),
  )
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

