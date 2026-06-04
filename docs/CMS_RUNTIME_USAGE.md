# CMS Runtime Usage Audit (Frontend)

**Date:** 2026-06-01  
**Scope:** Active runtime HTTP calls to CMS/content APIs (comments and types excluded)

---

## Public CMS routes on backend (`main`)

From `server/index.mjs`:

```text
registerMediaRoutes(app)   → GET /static/media/s3/*, GET /static/media/:disaster
// CMS/page-config APIs removed — bundled static JSON
```

**Not registered on default boot:**

- `GET /api/cms`, `GET /api/cms/`
- `GET /api/homepage-config`
- `GET /api/page-config` (via `registerPageConfigRoutes` — not invoked)
- `GET /static/media` (Mongo library list)
- `GET /static/content/:section` (section manifests)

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

## Frontend: `/static/content`

| File | Runtime behavior |
| --- | --- |
| `src/services/sectionContent.ts` | `fetchSectionContent()` may try `/static/content/:section` **after** static/learn paths and `/static/media` fallbacks |

**Order in `fetchSectionContent`:**

1. **Learn** → bundled `learnStaticCatalog` (no API)
2. `fetchAllMedia()` → `GET /static/media` (endpoint **not registered** → fails fast)
3. `fetchMediaBySection()` → `GET /static/media?section=` (not registered)
4. Legacy `buildSectionContentFetchTargets()` → `/content/:section`, `/static/content/:section` (not registered on main)

**Effective behavior:** returns empty section payload or static-derived data; primary media URLs come from **`contentMediaResolver`** → `/static/media/s3/*` in components and static JSON.

**Runtime dependency on `/static/content` for core pages:** **no** (fallback only; usually empty)

---

## Frontend: media delivery (active)

| Path | Usage |
| --- | --- |
| `/static/media/s3/*` | **Primary** — `contentMediaResolver`, `S3MediaImage`/`Video`/`PdfFrame`, Learn catalog, portals |
| `/static/media/:disaster` | Disaster dashboard presign helper (registered) |

**Runtime calls to `/static/media` (Mongo list):** attempted as fallback in `sectionContent.ts` but **not required** when static/S3 resolver paths are used.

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
| `/static/content/*` | Fallback only; routes unregistered on main |
| `/static/media` (list) | Fallback only; route unregistered |
| `/static/media/s3/*` | **Yes** (required for S3-backed media) |

Static content source of truth: `src/data/static/*.json` via `src/services/staticContent.ts`.

