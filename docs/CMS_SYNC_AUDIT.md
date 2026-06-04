# CMS Auto-Sync Audit

**Date:** 2026-06-01  
**Branch:** `main`  
**Focus:** `runCmsMediaLibraryAutoSync()` and related S3→Mongo maintenance

---

## What `runCmsMediaLibraryAutoSync()` does

**Source:** `server/s3AutoSync.mjs` → exported via `server/services/sync.service.mjs`

Pipeline (in order):

1. **`runStrictS3MongoAutoSync()`** (`server/s3MongoAutoSync.mjs`)
   - Lists S3 objects under prefixes `resilience360/` and `resilience360-static/`
   - Upserts Mongo collection **`cms_media_library`** (`CmsMediaLibrary` model)
   - Calls **`syncUniversalCmsPrefixFromS3()`** (`server/cmsMediaLibraryHelpers.mjs`) for `resilience360-static/` keys
   - **Prunes** Mongo rows whose `s3Key` is invalid or no longer present in S3

2. **`autoSyncLearnVideos()`** — legacy `learn-and-train/` and `learn/` video keys → `cms_media_library` (`section: learn`)

3. **`fixMissingUrls()`** — repairs Mongo `url` fields from `s3Key` (canonical proxy URL)

**Does not:**

- Upload, delete, or modify **S3 objects** (read-only `ListObjectsV2`)
- Write **`src/data/static/*.json`**
- Serve HTTP responses to the public app

---

## Mongo vs S3 vs static JSON

| Target | Modified by sync? |
| --- | --- |
| S3 bucket | No (read-only listing) |
| Mongo `cms_media_library` | Yes (upsert + prune) |
| Mongo `S3MediaSync` | No (separate `syncS3ToMongo()`) |
| Mongo `DisasterDashboardPage` | No (separate `syncDisasterDashboardGuidanceMediaFromS3()`) |
| Bundled static JSON | No |

---

## Where it runs today

| Trigger | Location | Notes |
| --- | --- | --- |
| Server startup (after Mongo ready) | `server/index.mjs` → `runStartupSyncs` | Gated by `CMS_SYNC_ENABLED` (default **false**) |
| Every 5 minutes | `server/index.mjs` → `setInterval` | Same gate |
| Admin POST `/api/admin/sync-s3` | `sectionContentRoutes.mjs`, `cms.controller.mjs` | Only if admin routes mounted (`ADMIN_SERVICE_MODE` / legacy admin stack) — **not** on default public `main` boot |
| CLI | `scripts/sync-s3.js` | Manual ops |

Related startup jobs (also gated by `CMS_SYNC_ENABLED` on `main`):

- `syncS3ToMongo()` — `S3MediaSync` collection from bucket scan
- `syncDisasterDashboardGuidanceMediaFromS3()` — `DisasterDashboardPage` guidance URLs

---

## Required for public static platform?

| Capability | Needs auto-sync? | Why |
| --- | --- | --- |
| **Media playback** (`/static/media/s3/*`) | **No** | `server/routes/media.routes.mjs` streams objects directly from S3 by key |
| **Homepage** | **No** | `src/services/homepageConfig.ts` → `getStaticHomepageConfig()`; cards/media via `contentMediaResolver` + proxy URLs |
| **Learn** | **No** | `src/data/static/learn.json` + `learnStaticCatalog.ts`; no Mongo media query |
| **Portals** (PGBC, Material Hubs, Disaster Dashboard shells) | **No** | Static JSON + embedded portal assets + `/static/media/s3/` |
| **Infra / Retrofit / Readiness** | **No** | Bundled static JSON + S3 keys in content |
| **Legacy GET `/static/media`** (Mongo list) | N/A | Route **not registered** on current `server/index.mjs` (CMS routes removed) |
| **Legacy GET `/api/cms`**, `/api/homepage-config` | N/A | **Not registered** on current `server/index.mjs` |

**Conclusion:** For the current static public app, `runCmsMediaLibraryAutoSync()` is **maintenance-only**. It keeps Mongo `cms_media_library` aligned with S3 for admin/legacy tooling, not for runtime delivery.

---

## Risk if disabled (default)

- Mongo media index may drift from S3 until an operator runs `CMS_SYNC_ENABLED=true` or `node scripts/sync-s3.js`
- **No impact** on `/static/media/s3/*`, bundled JSON, or Vercel/Capacitor clients
- Re-enable with `CMS_SYNC_ENABLED=true` when using admin CMS or re-export scripts that read `cms_media_library`

---

## Decision (main branch)

- **Obsolete for runtime:** yes (static platform)
- **Action:** disable automatic execution by default; preserve all code
- **Flag:** `CMS_SYNC_ENABLED=false` (default); set `true` only when Mongo CMS index maintenance is needed

