/**
 * Phase 2 helper: upload heavy static media sets to S3 + register in Mongo.
 *
 * This script chains existing non-destructive upload/mapping scripts.
 * It does not delete local files.
 *
 * Required env: same as underlying scripts (MONGODB_URI + AWS creds + bucket).
 */
import { execSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.join(__dirname, '..')

const tasks = [
  'node scripts/cms-portals-smart-material-static-to-s3.mjs',
  'node scripts/cms-static-assets-to-s3.mjs',
  'node scripts/run-sync-s3.mjs',
]

for (const command of tasks) {
  console.log(`[phase2-s3] running: ${command}`)
  execSync(command, { cwd: repoRoot, stdio: 'inherit' })
}

console.log('[phase2-s3] completed')

