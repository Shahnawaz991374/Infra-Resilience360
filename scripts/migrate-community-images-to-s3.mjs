/**
 * One-shot: move local `server/data/community-issues/images/*` into S3 and set `storedImageUrl` on rows in issues.json.
 *
 * Usage (from repo root, with API env loaded):
 *   node scripts/migrate-community-images-to-s3.mjs
 *
 * Creates `issues.pre-s3-migrate.json` backup beside `issues.json`.
 * MongoDB / MCQs are untouched.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import '../server/loadEnv.mjs'
import {
  buildPublicS3MediaUrl,
  isS3CmsConfigured,
  normalizeS3ObjectKey,
  uploadBufferToS3,
} from '../server/s3CmsHelpers.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')
const baseDir = path.join(repoRoot, 'server', 'data', 'community-issues')
const issuesPath = path.join(baseDir, 'issues.json')
const imagesDir = path.join(baseDir, 'images')
const backupPath = path.join(baseDir, 'issues.pre-s3-migrate.json')

async function main() {
  if (!isS3CmsConfigured()) {
    console.error('[migrate] Set S3_MEDIA_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY.')
    process.exit(1)
  }

  let raw
  try {
    raw = await fs.readFile(issuesPath, 'utf8')
  } catch {
    console.error('[migrate] No issues.json at', issuesPath)
    process.exit(1)
  }

  /** @type {unknown} */
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch (e) {
    console.error('[migrate] issues.json invalid JSON:', e instanceof Error ? e.message : e)
    process.exit(1)
  }
  if (!Array.isArray(parsed)) {
    console.error('[migrate] issues.json must contain an array.')
    process.exit(1)
  }

  await fs.writeFile(backupPath, `${raw.trimEnd()}\n`, 'utf8')
  console.info('[migrate] backup written:', backupPath)

  let migrated = 0
  let skipped = 0
  const out = []

  for (const row of parsed) {
    if (!row || typeof row !== 'object') {
      out.push(row)
      continue
    }
    /** @type {Record<string, unknown>} */
    const issue = { ...row }
    const imageName = String(issue.imageName ?? '').trim()
    const stored = String(issue.storedImageUrl ?? '').trim()

    if (!imageName || stored) {
      out.push(issue)
      skipped += stored ? 1 : 0
      continue
    }

    const localPath = path.join(imagesDir, imageName)
    let buf
    try {
      buf = await fs.readFile(localPath)
    } catch {
      console.warn('[migrate] missing file, skip:', localPath)
      out.push(issue)
      skipped += 1
      continue
    }

    const key = normalizeS3ObjectKey(`community-issues/${imageName}`)
    await uploadBufferToS3({
      key,
      buffer: buf,
      contentType:
        /\.png$/i.test(imageName) ? 'image/png'
        : /\.webp$/i.test(imageName) ? 'image/webp'
        : 'image/jpeg',
    })
    issue.storedImageUrl = buildPublicS3MediaUrl(key)
    migrated += 1
    out.push(issue)
    console.info('[migrate] uploaded', imageName, '→', issue.storedImageUrl)
  }

  await fs.writeFile(issuesPath, `${JSON.stringify(out, null, 2)}\n`, 'utf8')
  console.info('[migrate] complete. migrated=', migrated, 'skipped=', skipped, 'backup=', backupPath)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
