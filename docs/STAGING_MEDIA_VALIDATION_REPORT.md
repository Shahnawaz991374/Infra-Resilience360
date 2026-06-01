# Staging Media & Platform Validation Report

**Branch:** `static-platform-migration`  
**Generated:** 2026-06-01  
**Purpose:** Pre-merge staging verification on Vercel (frontend) + EC2 (media proxy). **Do not merge to `main` until manual QA passes.**

---

## Executive summary

| Check | Result |
| --- | --- |
| Static content validation | Pass (core sections populated; portal shells intentional) |
| `npm run build` | Pass (0 TypeScript errors) |
| S3 media audit (`verify-s3-media-links.mjs`) | 71 keys; 21 direct HEAD OK; 50 return **403** (private bucket — expected) |
| Media resolver (`/api/media/s3/*`) | Preserved; unchanged server routing |
| Admin / CMS runtime | Removed from app; content from `src/data/static/*.json` |
| User-facing media errors | Sanitized via `MEDIA_UNAVAILABLE_MESSAGE` + `sanitizeMediaErrorMessage()` |

---

## Pages checked (static JSON + runtime)

| Page / section | Static file | Validation notes |
| --- | --- | --- |
| Homepage | `homepage.json` | 11 cards; background media keys present |
| Learn & Train | `learn.json` | 13 videos; bundled catalog + proxy URLs |
| Disaster Dashboard | `disaster-dashboard.json` | Shell JSON; UX in embedded portal bundle + S3 resolver |
| Material Hubs | `material-hubs.json` | Shell; portal iframe + `/api/media/s3/*` |
| PGBC | `pgbc.json` | Shell; portal PDFs via resolver |
| Infrastructure Models | `infra-models.json` | 21 models |
| Retrofit | `retrofit.json` | 3 pages + i18n merge |
| Best Practices | `best-practices.json` | Shell (portal-driven) |
| Portals | `portals.json` | Seeds present |
| Readiness | `readiness.json` | OK |
| Design Toolkit | `design-toolkit.json` | Shell (embedded tools) |
| Live Earthquake Map | `live-earthquake-map.json` | Shell (embedded map) |

**Manual staging required** for empty-shell sections: confirm embedded portals load, thumbnails render, and no placeholder copy appears in the live UI.

---

## Media checked

| Type | Resolution path | UI fallback |
| --- | --- | --- |
| Images | `S3MediaImage` → `/api/media/s3/{key}` | `MEDIA_UNAVAILABLE_MESSAGE` |
| Videos | `S3MediaVideo`, Learn player, Infra layout video | `MEDIA_UNAVAILABLE_MESSAGE` (no AccessDenied / NoSuchKey in UI) |
| Audio | Resolver + components | Sanitized errors |
| PDFs | `S3MediaPdfFrame`, PGBC / Infra PDFs | Sanitized errors |

**Server (unchanged):** `server/routes/media.routes.mjs`, `server/utils/dynamicMedia.mjs`, `server/utils/mediaKeyRouting.mjs` — EC2 serves private S3 objects through the proxy.

---

## Known risks

1. **Direct S3 HEAD 403** — Audit script without `API_BASE` cannot confirm proxy; validate on staging EC2 with `API_BASE=https://<ec2-api-host> node scripts/verify-s3-media-links.mjs`.
2. **Portal shells** — `page.elements` empty in JSON by design; content lives in portal bundles and S3 keys.
3. **Learn alternate keys** — Catalog includes legacy key variants; playback uses primary `learn-and-train/{id}/video.mp4` via proxy.
4. **Production parity** — Optional re-export: `MONGODB_URI=... node scripts/export-static-cms-content.mjs` (not required for staging if bundled JSON is current).

---

## Verification commands

```bash
# Static structure
node scripts/validate-static-content.mjs

# S3 key audit (direct + optional proxy)
node scripts/verify-s3-media-links.mjs
# With EC2:
# API_BASE=https://api.sustainablesolution360.com node scripts/verify-s3-media-links.mjs

# Production build
npm run build
```

---

## Deployment notes (staging)

1. **Push branch** `static-platform-migration` to origin (do not merge to `main`).
2. **Vercel** — Deploy preview or staging project from this branch. Set:
   - `VITE_API_BASE_URL` → EC2 API host (e.g. `https://api.sustainablesolution360.com`)
   - `VITE_PORTAL_BASE_URL` → staging/preview URL if portals use absolute links
3. **EC2** — Deploy backend from same branch; ensure `registerMediaRoutes` is active and S3 credentials/env unchanged.
4. **Do not** modify S3 bucket contents or Mongo schemas for this validation pass.
5. **Android** — Out of scope; no Capacitor/Gradle changes on this branch task.

---

## Manual verification checklist (staging URLs)

After Vercel preview + EC2 are live, verify each route:

| Route | What to verify |
| --- | --- |
| `/` (Homepage) | Hero image/video, card thumbnails, no broken tiles |
| Learn & Train | 13 video cards; playback opens modal; friendly message on failure |
| Disaster Dashboard | Embedded portal; guidance videos load via proxy |
| PGBC | PDF viewer / downloads via `/api/media/s3/` |
| Material Hubs | Portal media and hub imagery |
| Infrastructure Models | Model heroes, layout video, PDF open |
| Retrofit | Page content + media |
| Portals | Linked portals load in frames |

**Network tab:** Media requests should hit `https://<api-host>/api/media/s3/...`, not raw `amazonaws.com` URLs in production config.

---

## Related docs

- `docs/S3_MEDIA_AUDIT_REPORT.md` — Latest automated key audit
- `docs/STATIC_PLATFORM_MIGRATION_REPORT.md` — Migration scope
- `docs/STATIC_PLATFORM_RELEASE_APPROVAL.md` — Release criteria
