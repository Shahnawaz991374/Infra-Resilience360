import { readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const repoRoot = process.cwd()
const androidAssetsRoot = path.join(repoRoot, 'android', 'app', 'src', 'main', 'assets')

const removableDirectories = [
  path.join(androidAssetsRoot, 'public_backup'),
  path.join(androidAssetsRoot, 'public_backup_safe'),
]

const externalizedPortalDirectories = [
  path.join(androidAssetsRoot, 'public', 'pgbc'),
  path.join(androidAssetsRoot, 'public', 'material-hubs'),
  path.join(androidAssetsRoot, 'public', 'disaster-dashboard'),
  path.join(androidAssetsRoot, 'public', 'retrofit-calculator'),
  path.join(androidAssetsRoot, 'public', 'smart-construction'),
  path.join(androidAssetsRoot, 'public', 'assets', 'for-disaster-dashboard'),
]

const publicAssetsRoot = path.join(androidAssetsRoot, 'public')
const removeExtensions = new Set(['.map'])
const externalizedExtensions = new Set(['.pdf', '.mp4', '.mov', '.avi', '.mkv', '.webm'])
const imageExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp'])
const imageOptimizeMinBytes = 350 * 1024
const minSavingsRatio = 0.05
const keepRelativePaths = new Set(['assets/fallback.pdf'])

async function pathSizeBytes(targetPath) {
  const meta = await stat(targetPath)
  if (!meta.isDirectory()) return meta.size
  const entries = await readdir(targetPath, { withFileTypes: true })
  const sizes = await Promise.all(
    entries.map(async (entry) => {
      const child = path.join(targetPath, entry.name)
      return pathSizeBytes(child)
    }),
  )
  return sizes.reduce((a, b) => a + b, 0)
}

function formatMb(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

async function* walkFiles(dirPath) {
  let entries = []
  try {
    entries = await readdir(dirPath, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name)
    if (entry.isDirectory()) {
      yield* walkFiles(fullPath)
      continue
    }
    if (entry.isFile()) {
      yield fullPath
    }
  }
}

function shouldSkipImageOptimization(filePath) {
  const normalized = filePath.replace(/\\/g, '/').toLowerCase()
  // Keep branded launch assets visually unchanged.
  if (
    normalized.includes('/icons/') ||
    normalized.endsWith('/ndma-logo.png') ||
    normalized.includes('/splash')
  ) {
    return true
  }
  return false
}

async function optimizeImageFile(filePath, ext) {
  const input = await readFile(filePath)
  const sourceSize = input.length
  if (sourceSize < imageOptimizeMinBytes) {
    return { optimized: false, savedBytes: 0 }
  }
  if (shouldSkipImageOptimization(filePath)) {
    return { optimized: false, savedBytes: 0 }
  }

  let output = input
  const pipeline = sharp(input, { failOnError: false })
  if (ext === '.png') {
    output = await pipeline.png({ compressionLevel: 9, palette: true, quality: 70, effort: 10 }).toBuffer()
  } else if (ext === '.jpg' || ext === '.jpeg') {
    output = await pipeline.jpeg({ quality: 72, mozjpeg: true }).toBuffer()
  } else if (ext === '.webp') {
    output = await pipeline.webp({ quality: 72, effort: 6 }).toBuffer()
  }

  if (!output.length) {
    return { optimized: false, savedBytes: 0 }
  }

  const savings = sourceSize - output.length
  if (savings <= 0 || savings / sourceSize < minSavingsRatio) {
    return { optimized: false, savedBytes: 0 }
  }

  await writeFile(filePath, output)
  return { optimized: true, savedBytes: savings }
}

let removedBytes = 0
for (const target of removableDirectories) {
  try {
    const size = await pathSizeBytes(target)
    await rm(target, { recursive: true, force: true })
    removedBytes += size
    console.log(`[android-prune] removed ${path.relative(repoRoot, target)} (${formatMb(size)})`)
  } catch {
    // Folder is absent or inaccessible; continue.
  }
}

for (const target of externalizedPortalDirectories) {
  try {
    const size = await pathSizeBytes(target)
    await rm(target, { recursive: true, force: true })
    removedBytes += size
    console.log(`[android-prune] externalized ${path.relative(repoRoot, target)} (${formatMb(size)})`)
  } catch {
    // Folder is absent or inaccessible; continue.
  }
}

let removedAuxFiles = 0
let externalizedFileCount = 0
let externalizedFileBytes = 0
let optimizedImageCount = 0
let optimizedImageSavings = 0

for await (const filePath of walkFiles(publicAssetsRoot)) {
  const ext = path.extname(filePath).toLowerCase()
  const rel = path.relative(publicAssetsRoot, filePath).replace(/\\/g, '/')

  if (externalizedExtensions.has(ext) && !keepRelativePaths.has(rel)) {
    try {
      const size = (await stat(filePath)).size
      await rm(filePath, { force: true })
      removedBytes += size
      externalizedFileBytes += size
      externalizedFileCount += 1
    } catch {
      // Continue pruning.
    }
    continue
  }

  if (removeExtensions.has(ext)) {
    try {
      const size = (await stat(filePath)).size
      await rm(filePath, { force: true })
      removedBytes += size
      removedAuxFiles += 1
    } catch {
      // Continue pruning.
    }
    continue
  }

  if (!imageExtensions.has(ext)) continue
  try {
    const result = await optimizeImageFile(filePath, ext)
    if (result.optimized) {
      optimizedImageCount += 1
      optimizedImageSavings += result.savedBytes
      removedBytes += result.savedBytes
    }
  } catch {
    // Skip corrupt images and continue.
  }
}

console.log(`[android-prune] removed aux files: ${removedAuxFiles}`)
console.log(
  `[android-prune] externalized heavy files: ${externalizedFileCount}, reclaimed ${formatMb(externalizedFileBytes)}`,
)
console.log(
  `[android-prune] optimized images: ${optimizedImageCount}, saved ${formatMb(optimizedImageSavings)}`,
)
console.log(`[android-prune] completed. reclaimed ~${formatMb(removedBytes)} from Android assets`)
