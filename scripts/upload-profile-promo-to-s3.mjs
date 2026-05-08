/**
 * Upload optional NET360 Profile promo assets to S3 and print public HTTPS URLs for Vercel env.
 *
 * Usage:
 *   node scripts/upload-profile-promo-to-s3.mjs --video ./guide.mp4 --image ./banner.webp
 *
 * Env (same as other CMS uploads):
 *   AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, S3_MEDIA_BUCKET
 *   S3_PUBLIC_BASE_URL preferred for printed URLs (virtual-hosted bucket or CloudFront)
 */
import '../server/loadEnv.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { uploadBufferToS3, buildPublicS3MediaUrl } from '../server/s3CmsHelpers.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const CONTENT_BY_EXT = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
}

function readArg(flag) {
  const i = process.argv.indexOf(flag)
  if (i === -1 || i + 1 >= process.argv.length) return ''
  return String(process.argv[i + 1] ?? '').trim()
}

function mimeFor(abs) {
  const ext = path.extname(abs).toLowerCase()
  return CONTENT_BY_EXT[ext] || 'application/octet-stream'
}

async function uploadOne({ abs, canonicalKey }) {
  const buf = fs.readFileSync(abs)
  await uploadBufferToS3({
    key: canonicalKey,
    buffer: buf,
    contentType: mimeFor(abs),
  })
  const publicUrl = buildPublicS3MediaUrl(canonicalKey)
  return publicUrl
}

async function main() {
  const videoPath = process.env.PROFILE_VIDEO_PATH || readArg('--video')
  const imagePath = process.env.PROFILE_IMAGE_PATH || readArg('--image')

  const tasks = []

  if (videoPath) {
    const abs = path.isAbsolute(videoPath) ? videoPath : path.join(process.cwd(), videoPath)
    if (!fs.existsSync(abs)) {
      console.warn('[cms:profile] Video file missing:', abs)
    } else {
      const ext = path.extname(abs).toLowerCase() || '.mp4'
      tasks.push(async () => {
        const url = await uploadOne({
          abs,
          canonicalKey: `net360-platform/profile/guide${ext}`,
        })
        console.log('VITE_PROFILE_GUIDE_VIDEO_URL=' + url)
      })
    }
  }

  if (imagePath) {
    const abs = path.isAbsolute(imagePath) ? imagePath : path.join(process.cwd(), imagePath)
    if (!fs.existsSync(abs)) {
      console.warn('[cms:profile] Image file missing:', abs)
    } else {
      const ext = path.extname(abs).toLowerCase() || '.webp'
      tasks.push(async () => {
        const url = await uploadOne({
          abs,
          canonicalKey: `net360-platform/profile/ad-announcement${ext}`,
        })
        console.log('VITE_PROFILE_AD_IMAGE_URL=' + url)
      })
    }
  }

  if (tasks.length === 0) {
    console.info(
      'No inputs. Provide local files:\n  node scripts/upload-profile-promo-to-s3.mjs --video ./guide.mp4 --image ./banner.png\nOr set PROFILE_VIDEO_PATH / PROFILE_IMAGE_PATH.',
    )
    process.exitCode = 0
    return
  }

  for (const fn of tasks) await fn()

  console.info('\nAdd the printed lines to Vercel (or `.env.production`) and rebuild the SPA.')
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
