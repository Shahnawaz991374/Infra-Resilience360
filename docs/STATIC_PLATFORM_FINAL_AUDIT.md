# Static Platform Final Audit

**Date:** 2026-06-01  
**Branch:** `main`

---

## CMS route status

| Route family | Status on `main` |
| --- | --- |
| `GET /api/cms`, `/api/homepage-config`, `/api/page-config` | **Unregistered** (comment in `server/index.mjs` line ~470) |
| `GET /static/media` (Mongo library) | **Unregistered** |
| `GET /static/content/:section` | **Unregistered** |
| `GET /static/media/s3/*` | **Active** (`registerMediaRoutes`) |
| `GET /static/media/:disaster` | **Active** (presign helper) |
| Admin CMS/upload/sync | **Blocked** (`readOnlyModeMiddleware` + admin HTML disabled) |

Public app reads page content from **`src/data/static/*.json`**.

---

## Admin status

- Admin UI removed from Vite build
- `/admin.html`, `/admin-homepage.html` → “administrative editing disabled” page
- Mutating `/api/admin/*` requires `x-admin-key`; CMS write paths blocked in read-only mode
- `ADMIN_SERVICE_MODE` optional separate admin host (not default production static app)

---

## Sync service status

| Job | Purpose | Runtime required? | Default on `main` |
| --- | --- | --- | --- |
| `runCmsMediaLibraryAutoSync` | S3 → `cms_media_library` + URL repair | **No** | **Off** (`CMS_SYNC_ENABLED=false`) |
| `syncS3ToMongo` | S3 → `S3MediaSync` | **No** | **Off** (same flag) |
| `syncDisasterDashboardGuidanceMediaFromS3` | S3 → `DisasterDashboardPage` | **No** for static shell | **Off** (same flag) |

**Re-enable:** `CMS_SYNC_ENABLED=true` on EC2 when operating admin CMS or running Mongo index maintenance (`node scripts/sync-s3.js` still available).

Code preserved; nothing deleted.

---

## Media status

| Area | Delivery path | Sync dependency |
| --- | --- | --- |
| Homepage hero/cards | Static JSON + `/static/media/s3/` | None |
| Learn videos | Static catalog + proxy URLs | None |
| PGBC / Material Hubs PDFs | Portal bundles + resolver | None |
| Infra models | Static JSON + S3 keys | None |
| Retrofit | Static JSON + i18n merge | None |
| Portals | Embedded iframes + S3 proxy | None |
| Disaster Dashboard | Portal + `/static/media/s3/` + optional presign route | None for static migration |

---

## Remaining risks

1. **`fetchSectionContent` fallbacks** — Still attempts unregistered `/static/media` and `/static/content`; harmless but adds failed network attempts on some sections. Consider future cleanup to skip those calls on static builds.
2. **Mongo drift** — With sync disabled, `cms_media_library` may be stale; irrelevant until CMS admin is re-enabled or export scripts need Mongo.
3. **Disaster embedded portal** — If any hazard UI still expected Mongo `DisasterDashboardPage` via API, verify in staging; static shell does not depend on sync.
4. **Operator scripts** — `scripts/sync-s3.js` and admin POST `/api/admin/sync-s3` remain for manual maintenance when `CMS_SYNC_ENABLED=true` or admin mode.

---

## Verification commands

```bash
npm run build
# Optional: manual sync when maintaining Mongo CMS index
CMS_SYNC_ENABLED=true node scripts/sync-s3.js
```

---

## Related docs

- `docs/CMS_SYNC_AUDIT.md` — `runCmsMediaLibraryAutoSync` internals
- `docs/CMS_RUNTIME_USAGE.md` — frontend API usage
- `docs/STAGING_MEDIA_VALIDATION_REPORT.md` — media QA checklist (staging branch)

