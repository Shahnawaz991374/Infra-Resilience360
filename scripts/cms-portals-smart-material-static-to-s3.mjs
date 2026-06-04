/**
 * Smart Construction + Material Hubs portal media -> S3 -> Mongo mapper.
 *
 * Scope:
 * - Upload known local portal media assets (if present) to S3
 * - Register metadata in `cms_media_library` under section `portals`
 *
 * Non-destructive:
 * - Never deletes local files or S3 objects
 * - Skips missing files safely
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { uploadBufferToS3 } from '../server/s3CmsHelpers.mjs'
import { registerCmsMediaRecord } from '../server/cmsMediaLibraryHelpers.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.join(__dirname, '..')

const SEARCH_ROOTS = [
  path.join(repoRoot, 'public', 'material-hubs'),
  path.join(repoRoot, 'public', 'smart-construction'),
  path.join(repoRoot, 'Material Hub Digital Portal', 'dist'),
  path.join(repoRoot, 'Smart construction', 'dist'),
  path.join(repoRoot, 'Material Hub Digital Portal', 'public'),
  path.join(repoRoot, 'Smart construction', 'public'),
  path.join(repoRoot, 'Data for material hubs'),
]

const MEDIA_SEEDS = [
  // Material hubs shell/background visuals
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-background',
    type: 'image',
    fileName: 'material_hub_bg.png',
    candidates: ['assets/images/material_hub_bg.png', 'images/material_hub_bg.png'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-logo',
    type: 'image',
    fileName: 'ndma-logo.png',
    candidates: ['assets/graphs/ndma-logo.png', 'images/ndma-logo.png'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-map',
    type: 'image',
    fileName: 'pakistan-map.png',
    candidates: ['assets/graphs/pakistan-map.png', 'images/pakistan-map.png'],
  },
  // Material hubs location visuals
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-gilgit',
    type: 'image',
    fileName: 'gilgit.jpg',
    candidates: ['assets/hubs/gilgit.jpg', 'images/gilgit-hub.jpg'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-muzaffargarh',
    type: 'image',
    fileName: 'muzaffargarh.jpg',
    candidates: ['assets/hubs/muzaffargarh.jpg', 'images/muzaffargarh-hub.jpg'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-sukkur',
    type: 'image',
    fileName: 'sukkur.jpg',
    candidates: ['assets/hubs/sukkur.jpg', 'images/sukkur-hub.jpg'],
  },
  // Material hubs material visuals
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-bamboo',
    type: 'image',
    fileName: 'bamboo.jpg',
    candidates: ['assets/materials/bamboo.jpg', 'images/Bamboo.jpg'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-wooden-stick-chick-mat',
    type: 'image',
    fileName: 'wooden-stick-chick-mat.jpg',
    candidates: ['assets/materials/wooden-stick-chick-mat.jpg', 'images/Wooden-Stick-Chick-Mat.jpg'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-polythene-sheet',
    type: 'image',
    fileName: 'polythene-sheet.jpg',
    candidates: ['assets/materials/polythene-sheet.jpg', 'images/Polythene-Sheet.jpg'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-cotton-rope',
    type: 'image',
    fileName: 'cotton-rope.jpg',
    candidates: ['assets/materials/cotton-rope.jpg', 'images/Cotton-Rope.jpg'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-steel-girder',
    type: 'image',
    fileName: 'steel-girder.jpg',
    candidates: ['assets/materials/steel-girder.jpg', 'images/Steel-Girder.jpg'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-cgi-sheet',
    type: 'image',
    fileName: 'cgi-sheet.jpg',
    candidates: ['assets/materials/cgi-sheet.jpg', 'images/CGI-Sheet.jpg'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-wooden-plank',
    type: 'image',
    fileName: 'wooden-plank.jpg',
    candidates: ['assets/materials/wooden-plank.jpg', 'images/Wooden-Plank.jpg'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-eps-panel',
    type: 'image',
    fileName: 'eps-panel.jpg',
    candidates: ['assets/materials/eps-panel.jpg', 'images/EPS-Panel.jpg'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-pallet',
    type: 'image',
    fileName: 'pallet.jpg',
    candidates: ['assets/materials/pallet.jpg', 'images/Pallet.jpg'],
  },
  // Material hubs training gallery
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-guidance-bamboo-installation',
    type: 'image',
    fileName: 'bamboo-installation-guide.png',
    candidates: ['assets/guidance/bamboo-installation-guide.png'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-guidance-cgi-sheet-roofing',
    type: 'image',
    fileName: 'cgi-sheet-roofing.png',
    candidates: ['assets/guidance/cgi-sheet-roofing.png'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-guidance-rope-tying',
    type: 'image',
    fileName: 'disaster-resilient-rope-tying-methods.png',
    candidates: ['assets/guidance/disaster-resilient-rope-tying-methods.png'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-guidance-wooden-plank',
    type: 'image',
    fileName: 'durable-wooden-plank-assembly-guide.png',
    candidates: ['assets/guidance/durable-wooden-plank-assembly-guide.png'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-guidance-eps-panel',
    type: 'image',
    fileName: 'eps-panel-fitting-guide.png',
    candidates: ['assets/guidance/eps-panel-fitting-guide.png'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-guidance-pallet',
    type: 'image',
    fileName: 'pallet-handling-and-storage.png',
    candidates: ['assets/guidance/pallet-handling-and-storage.png'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-guidance-polythene-sheet',
    type: 'image',
    fileName: 'polythene-sheet-installation-guide.png',
    candidates: ['assets/guidance/polythene-sheet-installation-guide.png'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-guidance-steel-girder',
    type: 'image',
    fileName: 'steel-girder-placement-guide.png',
    candidates: ['assets/guidance/steel-girder-placement-guide.png'],
  },
  {
    section: 'material-hubs',
    matchedId: 'material-hubs-guidance-chick-mat',
    type: 'image',
    fileName: 'wooden-stick-chick-mat-application.png',
    candidates: ['assets/guidance/wooden-stick-chick-mat-application.png'],
  },
  // Smart construction background
  {
    section: 'smart-construction',
    matchedId: 'smart-construction-background',
    type: 'image',
    fileName: 'smart_construction_bg.png',
    candidates: ['assets/images/smart_construction_bg.png', 'images/smart_construction_bg.png'],
  },
]

function pickFirstExistingFile(candidates) {
  for (const root of SEARCH_ROOTS) {
    for (const rel of candidates) {
      const abs = path.join(root, rel)
      if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
        return abs
      }
    }
  }
  return ''
}

async function main() {
  const mongoUri = String(process.env.MONGODB_URI || '').trim()
  if (!mongoUri) throw new Error('MONGODB_URI is required')

  await mongoose.connect(mongoUri)

  let uploaded = 0
  let registered = 0
  const missing = []

  for (const seed of MEDIA_SEEDS) {
    const localAbs = pickFirstExistingFile(seed.candidates)
    if (!localAbs) {
      missing.push(seed.fileName)
      continue
    }
    const key = `resilience360-static/portals/${seed.section}/${seed.matchedId}/${seed.fileName}`
    const buffer = fs.readFileSync(localAbs)
    const url = await uploadBufferToS3({
      key,
      buffer,
      contentType: undefined,
    })
    uploaded += 1
    await registerCmsMediaRecord({
      section: 'portals',
      matchedId: seed.matchedId,
      folder: `${seed.section}/${seed.matchedId}`,
      url,
      s3Key: key,
      type: seed.type,
      source: 'sync',
      isActive: true,
      fileName: seed.fileName,
      title: seed.fileName,
    })
    registered += 1
  }

  console.info('[cms-portals-smart-material-static-to-s3] done', {
    scanned: MEDIA_SEEDS.length,
    uploaded,
    registered,
    missing,
  })

  await mongoose.disconnect()
}

main().catch(async (e) => {
  console.error(e)
  try {
    await mongoose.disconnect()
  } catch {
    /* noop */
  }
  process.exit(1)
})

