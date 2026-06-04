# Static Platform — Production Readiness Report

**Branch:** `static-platform-migration`  
**Date:** 2026-06-01  
**Status:** Ready for staging validation — **do not merge to `main` until Learn catalog is exported from production**

## Executive summary

The public app no longer calls CMS or admin HTTP APIs for page rendering. Content is served from `src/data/static/*.json` plus existing S3 media delivery (`contentMediaResolver` → `/static/media/s3/*`). Admin UI and CMS route registration are removed from the production shell. `npm run build` passes after the latest validation pass.

---

## 1. Static content status

| File | Status | Notes |
|------|--------|--------|
| `homepage.json` | Complete | 11 cards, S3 background video/image URLs |
| `portals.json` | Complete | Portal iframe sources + visibility |
| `retrofit.json` | Shell + CMS defaults | 3 pages; copy from `retrofitCmsStaticDefaults.json` |
| `infra-models.json` | Complete seeds | **21 models** from `src/data/bundled/infraModelSpecs.json` |
| `readiness.json` / `risk-maps.json` | Complete seeds | Province risk + district centers bundled |
| `learn.json` | **Incomplete** | `seeds.videos` empty without `MONGODB_URI` export |
| Portal pages (pgbc, material-hubs, disaster-dashboard, …) | Shell | Page `elements` empty; portals use iframe + own assets |

### Regeneration commands

```bash
node scripts/extract-bundled-seeds.mjs    # infra + risk from App.tsx defaults
node scripts/export-static-cms-content.mjs
# Optional production snapshot:
# set MONGODB_URI=... && node scripts/export-static-cms-content.mjs
node scripts/validate-static-content.mjs
```

### Blocking item before merge

Run export with production `MONGODB_URI` so `learn.json` includes the full video catalog (or accept runtime `GET /static/media?section=learn` as the catalog source — still **not** a CMS API, but not fully offline-static).

---

## 2. S3 media status

| Check | Result |
|-------|--------|
| `contentMediaResolver.ts` | Unchanged — routes to `/static/media/s3/*` |
| `media.routes.mjs` / `dynamicMedia.mjs` / `mediaKeyRouting.mjs` | Not modified |
| Local branding only | Icons, favicon, manifest, splash remain in `public/` |
| User-facing error copy | `MEDIA_UNAVAILABLE_MESSAGE` → professional loading message |

**Audit:** `node scripts/verify-s3-media-links.mjs` → `docs/S3_MEDIA_AUDIT_REPORT.md`

- 21/31 keys return 200 on direct HEAD (mostly `resilience360-static/...` material hub assets).
- 10 keys return **403** on direct HEAD (homepage backgrounds, PGBC PDFs) — **expected** for a private bucket; production uses the EC2 media proxy, not public S3 URLs.

---

## 3. CMS / API dependency (public rendering)

| API | Public app uses? |
|-----|------------------|
| `GET /api/cms` | **No** — `cmsService` → `staticContent` |
| `GET /api/homepage-config` | **No** — `homepageConfig` → `homepage.json` |
| `GET /api/cms-mapping/*` | **No** — removed from learn seed path |
| `GET /static/media?section=learn` | **Yes** (fallback when static learn catalog empty) |
| `GET /static/media/s3/*` | **Yes** (all resolved media) |

---

## 4. Admin removal status

| Item | Status |
|------|--------|
| `src/admin/**` | Removed |
| `admin.html`, `admin-homepage.html` | Removed |
| Vite admin entries | Removed |
| `registerAdminRoutes` / `registerCmsRoutes` / `registerEarlyPublicCmsRoutes` | Unmounted in `server/index.mjs` |
| Legacy `/api/admin/*` handlers in `index.mjs` | May still exist for ops; not used by public SPA |

Remaining “admin” strings refer to role labels, Material Hub portal admin UI (separate bundle), or server-only maintenance routes — not the removed Resilience360 CMS editor.

---

## 5. MongoDB dependency

| Use | Runtime required? |
|-----|-------------------|
| Page / homepage content | **No** (static JSON) |
| Learn video catalog | **Optional** — static export or `/static/media` |
| Media library DB on EC2 | **Yes** for `/static/media` proxy (not CMS page_config) |

---

## 6. Android compatibility

- No changes under `android/`, Capacitor, or Gradle.
- Same Vite bundle: static JSON inlined; portals use Capacitor base URL helpers unchanged.
- Media: same S3 proxy URLs as web.

---

## 7. Build validation

```bash
npm run build   # PASS (0 TS errors)
```

---

## 8. Remaining risks

1. **Learn catalog** — Export with `MONGODB_URI` or verify `/static/media?section=learn` in staging.
2. **Retrofit copy** — Static retrofit CMS uses empty text overrides; UI copy comes from i18n + merge helpers (same as before offline).
3. **Direct S3 URLs in homepage.json** — Work through media proxy in app; do not rely on anonymous S3 HEAD.
4. **Portal iframe pages** — Self-contained HTML bundles; not driven by `page_config` elements.

---

## 9. Merge gate (Phase 10)

**Do not merge** until:

- [ ] Staging smoke test: all sections in Phase 6 list
- [ ] Learn videos play (static export **or** media API confirmed)
- [ ] Homepage background + cards
- [ ] PGBC PDFs open via proxy
- [ ] Material hub / disaster dashboard portals load

When approved:

```bash
git checkout main
git merge static-platform-migration
git push origin main
```

---

## New tooling added (this pass)

| Script | Purpose |
|--------|---------|
| `scripts/extract-bundled-seeds.mjs` | Infra + risk seeds from App defaults |
| `scripts/validate-static-content.mjs` | Warn on empty static seeds |
| `scripts/verify-s3-media-links.mjs` | S3 HEAD audit → `docs/S3_MEDIA_AUDIT_REPORT.md` |

