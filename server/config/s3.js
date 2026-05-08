/**
 * NET360 / Resilience360 — centralized S3 + multer-s3 (AWS SDK v3) factories.
 *
 * Large admin uploads (`/api/admin/upload` via `cmsMongoRoutes`) stage objects under
 * `resilience360/_staging/…` via streaming storage, then copy to canonical keys (see CopyObject helper).
 *
 * multipart tip: append text fields (`section`, `folder`, `type`, `targetId`, …)
 * **before** the `file` part so `req.body` is populated early (most admin clients already do this).
 */

import { randomUUID } from 'node:crypto'
import multer from 'multer'
import multerS3 from 'multer-s3'
import {
  buildPublicS3MediaUrl,
  getS3CmsConfig,
  getS3Client,
  isS3CmsConfigured,
  normalizeS3ObjectKey,
} from '../s3CmsHelpers.mjs'

export const CMS_STAGING_PREFIX = 'resilience360/_staging'

const norm = (v) => String(v ?? '').trim().replace(/^['"]|['"]$/g, '')

function tailFromOriginalName(name) {
  const base = String(name ?? 'upload')
    .split(/[/\\]/g)
    .pop()
    ?.replace(/[^a-zA-Z0-9._-]+/g, '_')
    ?.slice(0, 120)
  return base || 'upload.bin'
}

/**
 * @typedef {{ fileSizeMb?: number, acl?: string, cacheControl?: string }} CreateCmsStagingMulterOpts
 */

/**
 * Streaming multer that writes each upload directly to S3 using @aws-sdk/lib-storage (via multer-s3 v3).
 * @param {CreateCmsStagingMulterOpts} opts
 */
export function createCmsStagingMulterS3(opts = {}) {
  if (!isS3CmsConfigured()) {
    throw new Error('[s3-config] Streaming upload requires S3_MEDIA_BUCKET + AWS_REGION + credentials.')
  }
  const cfg = getS3CmsConfig()
  const maxMb = Math.max(1, Number(opts.fileSizeMb ?? 300) || 300)
  const cacheControl =
    opts.cacheControl || norm(process.env.S3_UPLOAD_CACHE_CONTROL) || 'public, max-age=31536000'
  /** @type {Record<string, unknown>} */
  const base = {
    s3: getS3Client(),
    bucket: cfg.bucket,
    metadata: (_req, file, cb) => {
      cb(null, {
        originalName: String(file?.originalname ?? '').slice(0, 240),
        fieldName: String(file?.fieldname ?? ''),
      })
    },
    key(_req, file, cb) {
      try {
        const staged = `${CMS_STAGING_PREFIX}/${randomUUID()}-${tailFromOriginalName(file?.originalname)}`
        cb(null, normalizeS3ObjectKey(staged))
      } catch (e) {
        cb(e)
      }
    },
    contentType: multerS3.AUTO_CONTENT_TYPE,
    cacheControl,
  }
  const acl = norm(opts.acl || process.env.S3_UPLOAD_ACL)
  if (acl) Object.assign(base, { acl })

  return multer({
    storage: multerS3(base),
    limits: { fileSize: maxMb * 1024 * 1024 },
  })
}

/** @param {Pick<import('express').Multer.File,'key'> & Partial<Pick<import('express').Multer.File,'location'|'buffer'>>} file */
export function isStagedMulterS3File(file) {
  if (!file || !file.key || typeof file.key !== 'string') return false
  const buf = file.buffer
  const hasBufferedBytes = Buffer.isBuffer(buf) && buf.length > 0
  if (hasBufferedBytes) return false
  const k = normalizeS3ObjectKey(file.key)
  return k.startsWith(`${normalizeS3ObjectKey(CMS_STAGING_PREFIX)}/`)
}

/**
 * Public CDN URL (`S3_PUBLIC_BASE_URL` aware) derived from multer-s3 output.
 * @param {Pick<import('express').Multer.File,'key'> & Partial<Pick<import('express').Multer.File,'location'>>} file
 */
export function publicUrlFromMulterS3File(file) {
  const location = norm(file?.location)
  if (/^https?:\/\//i.test(location)) return location
  return buildPublicS3MediaUrl(norm(file?.key || ''))
}
