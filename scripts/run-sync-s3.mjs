/**
 * POST /api/admin/sync-s3 — indexes resilience360-static/* from S3 into Mongo `cms_media_library`.
 * Usage: CMS_API_URL=http://127.0.0.1:8787 ADMIN_API_KEY=... node scripts/run-sync-s3.mjs
 */
const base = String(process.env.CMS_API_URL || process.env.API_URL || 'http://127.0.0.1:8787').replace(/\/$/, '')
const key = String(process.env.ADMIN_API_KEY || process.env.VITE_ADMIN_API_KEY || 'secure-key').trim()

const res = await fetch(`${base}/api/admin/sync-s3`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-admin-key': key },
  body: '{}',
})
const text = await res.text()
let json = {}
try {
  json = JSON.parse(text)
} catch {
  /* */
}
if (!res.ok) {
  console.error('sync-s3 failed:', res.status, text)
  process.exit(1)
}
console.log('sync-s3 ok:', json)

