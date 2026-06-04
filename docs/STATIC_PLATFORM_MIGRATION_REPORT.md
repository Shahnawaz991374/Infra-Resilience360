# Static Platform Migration Report

**Branch:** `static-platform-migration`  
**Date:** 2026-06-01  
**Objective:** Public Resilience360 renders from bundled static JSON + S3 media only. No CMS UI, no admin panel, no MongoDB dependency for page content.

## Summary

The web app no longer calls `GET /api/cms`, `GET /api/homepage-config`, or CMS mapping endpoints for public rendering. Content is loaded from `src/data/static/*.json` at build time. Media continues to flow **S3 → EC2 `/static/media` proxy → app** using the existing resolver (`contentMediaResolver.ts`, `S3Media*` components).

`npm run build` completes successfully after migration.

## Files added

| Path | Purpose |
|------|---------|
| `src/data/static/*.json` | Bundled page config, seeds, homepage, retrofit CMS |
| `src/services/staticContent.ts` | Static JSON registry and seed helpers |
| `src/services/cmsServiceTypes.ts` | Shared CMS page JSON type |
| `src/utils/normalizeCmsElements.ts` | Element map normalization (shared) |
| `src/types/universalElement.ts` | CMS element types (moved from admin) |
| `src/utils/cmsMediaUrl.ts` | Media URL helper |
| `src/utils/sectionPageSlug.ts` | Section → page slug mapping |
| `src/constants/cmsEvents.ts` | `CMS_UPDATED_EVENT` stub |
| `src/cms/universalDom.ts` | DOM hydration for public page config |
| `src/cms/cmsUiPolicy.ts` | CMS UI policy (read-only hydration) |
| `src/cms/shadowDomTree.ts` | Shadow DOM helpers |
| `scripts/export-static-cms-content.mjs` | Regenerate static JSON from defaults/Mongo |
| `docs/STATIC_PLATFORM_MIGRATION_REPORT.md` | This report |

## Files removed

| Path | Notes |
|------|-------|
| `src/admin/**` | Entire admin shell, WYSIWYG, universal editor |
| `src/components/retrofitCms/RetrofitCmsAdminLayer.tsx` | Retrofit inline admin |
| `admin.html`, `admin-homepage.html` | Vite admin entries |
| `src/admin.tsx`, `src/admin-homepage.tsx`, `src/admin-disabled.tsx` | Admin entrypoints |
| `public/admin/` | Static admin assets (if present) |

## APIs removed from server registration

The following are **no longer registered** in `server/index.mjs` (static app does not call them):

- `registerEarlyPublicCmsRoutes` — `/api/cms`, `/api/page-config`
- `registerCmsRoutes` — `/api/homepage-config`, `/api/cms/retrofit`, etc.
- `registerAdminRoutes` — `/api/admin/*`

**Kept:** `registerMediaRoutes` and all feature APIs (auth, AI, maps, earthquake, vision, sockets, etc.) per migration rules.

> Legacy route handlers may still exist in `server/routes/*.mjs` for reference; they are not mounted unless re-enabled manually.

## Mongo dependencies removed (content rendering)

| Former source | Replacement |
|---------------|-------------|
| `homepage_config` | `src/data/static/homepage.json` |
| `page_config` | `src/data/static/<page-slug>.json` |
| `cms_phase2_mappings` / mapping API | `staticContent.getStaticCmsMappedSection()` + seeds in JSON |
| Retrofit CMS API | `src/data/static/retrofit.json` (`cms` block) |

**Optional runtime:** `GET /static/media?section=learn` still used when static learn catalog is empty (video library from media API, not page_config).

## S3 paths preserved

- Background: `resilience360/background/home.mp4`, `home.jpg`
- Shell logo: `resilience360-static/homepage/shell/ndma-logo.png`
- All `contentMediaResolver` / `contentMediaLocalMap` keys unchanged
- Portal and section media resolution unchanged

## Android compatibility

- **Capacitor / Gradle / `android/`:** Not modified
- **APK/AAB:** Uses same Vite build; static JSON bundled in `main` chunk; portal base URLs still adjusted via `portalDelivery` + Capacitor env
- **Media:** Same S3 → `/static/media/s3/*` path as web

## Regenerating static content

```bash
# From repo root (optional MONGODB_URI for production snapshot)
node scripts/export-static-cms-content.mjs
npm run build
```

## Validation checklist

- [x] `npm run build`
- [ ] Manual: Homepage, Learn, Disaster Dashboard, Material Hubs, PGBC, Infra Models, Retrofit, Best Practices, Portals
- [ ] Manual: Videos, images, PDFs via S3 proxy

## Do not merge to `main` until

All manual validation items pass in staging/production-like environment.

