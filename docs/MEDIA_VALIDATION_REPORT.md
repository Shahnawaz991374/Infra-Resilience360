# Media Validation Report

Generated: 2026-06-01T12:05:49.751Z
API_BASE: not set (proxy probes skipped)

## Summary

- Static keys catalogued: **42**
- Proxy sample probed: **40**
- Proxy HEAD OK: **0**
- Proxy HEAD failed: **0**
- Video Range 206 OK: **0**
- Slow HEAD (>8s): **0**

## GET /static/media (proxy URLs only)

| Section | HTTP | Items | Proxy URLs | Direct S3 (bad) |
| --- | --- | ---: | ---: | ---: |
| learn | skipped | — | — | — |
| homepage | skipped | — | — | — |
| infra-models | skipped | — | — | — |
| pgbc | skipped | — | — | — |

## Proxy HEAD OK (sample)

| Key | Status | Content-Type | Accept-Ranges | ms |
| --- | --- | --- | --- | ---: |

## Deployment checklist

1. Set `PUBLIC_API_BASE_URL` on EC2 to the public API origin.
2. Set `VITE_SITE_URL` on Vercel to the same API origin and rebuild.
3. Confirm `curl -I $API/static/media/s3/resilience360/background/home.mp4` returns immediately.
4. Confirm no `amazonaws.com` URLs in `GET /static/media?section=learn`.

