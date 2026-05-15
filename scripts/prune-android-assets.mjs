import { readdir, rm, stat } from 'node:fs/promises'
import path from 'node:path'

const repoRoot = process.cwd()
const androidAssetsRoot = path.join(repoRoot, 'android', 'app', 'src', 'main', 'assets')

const removableDirectories = [
  path.join(androidAssetsRoot, 'public_backup'),
  path.join(androidAssetsRoot, 'public_backup_safe'),
]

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

console.log(`[android-prune] completed. reclaimed ~${formatMb(removedBytes)} from Android assets`)
