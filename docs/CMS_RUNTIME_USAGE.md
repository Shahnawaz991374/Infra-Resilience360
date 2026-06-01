# CMS Runtime Usage Audit (Frontend)

**Date:** 2026-06-01  
**Scope:** Active runtime HTTP calls to CMS/content APIs (comments and types excluded)

---

## Public CMS routes on backend (`main`)

From `server/index.mjs`:

```text
registerMediaRoutes(app)   → GET /api/media/s3/*, GET /api/media/:disaster
// CMS/page-config APIs removed — bundled static JSON
```

**Not registered on default boot:**

- `GET /api/cms`, `GET /api/cms/`
- `GET /api/homepage-config`
- `GET /api/page-config` (via `registerPageConfigRoutes` — not invoked)
- `GET /api/media` (Mongo library list)
- `GET /api/content/:section` (section manifests)

Admin mutation routes exist in modules but are not mounted unless `ADMIN_SERVICE_MODE` / legacy admin registration is used.

---

## Frontend: `/api/cms`

| File | Runtime behavior |
| --- | --- |
| `src/services/cmsService.ts` | **`getStaticCmsPage()` only** — no `fetch` to `/api/cms` |
| `src/components/PublicPageConfigHydration.tsx` | `fetchCMSPageSafe` → static |
| `src/hooks/usePageConfigElements.ts` | `fetchCMSPageSafe` → static |
| `src/components/BackgroundMedia.tsx` | `fetchCMSPageSafe` → static |

**Runtime calls to `/api/cms`:** **none**

---

## Frontend: `/api/homepage-config`

| File | Runtime behavior |
| --- | --- |
| `src/services/homepageConfig.ts` | **`getStaticHomepageConfig()`** — no network |

**Runtime calls to `/api/homepage-config`:** **none**

---

## Frontend: `/api/content`

| File | Runtime behavior |
| --- | --- |
| `src/services/sectionContent.ts` | `fetchSectionContent()` may try `/api/content/:section` **after** static/learn paths and `/api/media` fallbacks |

**Order in `fetchSectionContent`:**

1. **Learn** → bundled `learnStaticCatalog` (no API)
2. `fetchAllMedia()` → `GET /api/media` (endpoint **not registered** → fails fast)
3. `fetchMediaBySection()` → `GET /api/media?section=` (not registered)
4. Legacy `buildSectionContentFetchTargets()` → `/content/:section`, `/api/content/:section` (not registered on main)

**Effective behavior:** returns empty section payload or static-derived data; primary media URLs come from **`contentMediaResolver`** → `/api/media/s3/*` in components and static JSON.

**Runtime dependency on `/api/content` for core pages:** **no** (fallback only; usually empty)

---

## Frontend: media delivery (active)

| Path | Usage |
| --- | --- |
| `/api/media/s3/*` | **Primary** — `contentMediaResolver`, `S3MediaImage`/`Video`/`PdfFrame`, Learn catalog, portals |
| `/api/media/:disaster` | Disaster dashboard presign helper (registered) |

**Runtime calls to `/api/media` (Mongo list):** attempted as fallback in `sectionContent.ts` but **not required** when static/S3 resolver paths are used.

---

## Admin-only client APIs (not used in public app)

`src/services/cmsMediaApi.ts`:

- `postAdminSyncS3`, `postAdminMediaAiMapFromS3`, etc. → `/api/admin/*`  
- No imports from public `App.tsx` settings flow on static `main`

---

## Summary

| Endpoint | Public app still calls at runtime? |
| --- | --- |
| `/api/cms` | No |
| `/api/homepage-config` | No |
| `/api/content/*` | Fallback only; routes unregistered on main |
| `/api/media` (list) | Fallback only; route unregistered |
| `/api/media/s3/*` | **Yes** (required for S3-backed media) |

Static content source of truth: `src/data/static/*.json` via `src/services/staticContent.ts`.
