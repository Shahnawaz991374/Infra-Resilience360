# Media Health Report

Generated: 2026-06-01T11:38:55.402Z

Bucket: `pak-population-data` (eu-north-1)
API proxy: **not configured** (set `API_BASE` to probe `/static/media/s3/*`)

## Summary

- Unique S3 keys referenced: **71**
- Direct S3 HEAD OK: **21** (403 expected on private bucket)

## By section

| Section | Keys | Proxy OK | Proxy fail |
| --- | ---: | ---: | ---: |
| contentMediaLocalMap | 29 | 0 | 0 |
| homepage | 2 | 0 | 0 |
| learn | 40 | 0 | 0 |

## Notes

- **Generated URL** uses the same encoding as `contentMediaResolver.buildS3ProxyMediaUrl`.
- Direct S3 **403** is normal for private buckets; production must use EC2 `/static/media/s3/*`.
- Videos require **206 Partial Content** on Range requests (fixed in `streamS3ObjectToResponse`).
- Vercel must set `VITE_SITE_URL` to your EC2 API host if not using the production default.

