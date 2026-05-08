import { rmSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

const distRoot = resolve(process.cwd(), 'dist')

const pruneTargets = [
  'material-hubs',
  'pgbc',
  'disaster-dashboard',
  'retrofit-calculator',
  'smart-construction',
  'assets/for-disaster-dashboard',
]

const toMb = (bytes) => (bytes / (1024 * 1024)).toFixed(2)

for (const rel of pruneTargets) {
  const target = resolve(distRoot, rel)
  try {
    const before = statSync(target)
    rmSync(target, { recursive: true, force: true })
    const sizeHint = before.isFile() ? before.size : 0
    console.log(`[mobile-prune] removed ${rel}${sizeHint > 0 ? ` (${toMb(sizeHint)} MB file)` : ''}`)
  } catch {
    console.log(`[mobile-prune] skipped missing ${rel}`)
  }
}

