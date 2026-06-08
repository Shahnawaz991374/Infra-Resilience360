# Android Media Ready Report

Generated: 2026-06-01T19:39:09.812Z
Branch: android-static-release-final

## Architecture

```
Android → /api/media/s3/* → EC2 → Private S3 (pak-population-data)
```

## Summary

- S3 proxy references: **17**
- Direct S3 URLs in static scan: **0** (resolved to proxy at runtime via `sectionMediaUrl` / `contentMediaResolver`)
- Local bundled content media: **0**
- `public/` content PDFs/videos: **0** (removed)

## Section readiness

| Section | Proxy refs | Status |
| --- | --- | --- |
| Homepage | 4 | Ready (proxy) |
| Learn | 13 | Ready (proxy) |
| PGBC | 0 | Ready (proxy) |
| Material Hubs | 0 | Static JSON / remote portal |
| Disaster Dashboard | 0 | Static JSON / remote portal |
| Infra Models | 3 | Ready (proxy) |
| Retrofit | 0 | Static JSON / remote portal |
| Portals | 0 | Static JSON / remote portal |
| Readiness | 0 | Static JSON / remote portal |
| Best Practices | 0 | Static JSON / remote portal |
| Design Toolkit | 0 | Static JSON / remote portal |

PGBC PDFs resolve via `public/pgbc/contentMediaResolver.js` → `/api/media/s3/resilience360/pgbc/...`

Material Hubs / Disaster Dashboard / Smart Construction: embedded portals (remote HTML); media via production API at runtime.

## Local content media violations

_None — all scanned static catalog media uses S3 proxy paths._
