# Read-only public platform report

Date: 2026-06-01  
Branch: `readonly-public-platform`

## Objective

Disable all user-facing and administrator-facing CMS editing while preserving public content viewing, MongoDB reads, and S3 media delivery (`/static/media/s3/*`).

## Summary

| Area | Status |
| --- | --- |
| Public web app (`index.html` → `main.tsx`) | Unchanged behavior for visitors |
| Admin HTML (`/admin`, `/admin.html`, `/admin-homepage.html`) | Shows permanent disable notice |
| CMS/admin API mutations | HTTP 403 with JSON error |
| Public GET APIs | Operational |
| S3 media routing | Unchanged (`media.routes.mjs`, `dynamicMedia.mjs`, `mediaKeyRouting.mjs`) |
| Mongo models / collections | Unchanged (read-only enforcement at HTTP layer) |
| Android / Capacitor / Gradle | Not modified |

## Files modified

### Server

| File | Change |
| --- | --- |
| `server/middleware/readOnlyMode.mjs` | **New** — blocks POST/PUT/PATCH/DELETE on `/api/admin/*`, CMS writes, `POST /api/upload` |
| `server/index.mjs` | Mount middleware; admin routes serve disabled page |

### Frontend (public app)

| File | Change |
| --- | --- |
| `src/main.tsx` | Removed `?adminEdit=1` iframe exception |
| `src/App.tsx` | Disabled `adminEdit` deep links; `retrofitAdminEdit` always false; URL sync uses `?view=` only |
| `src/utils/adminMode.ts` | `shouldActivateAdminShell()` always `false` |
| `src/constants/readOnlyPlatform.ts` | **New** — shared message constant |
| `src/components/AdministrativeEditingDisabled.tsx` | **New** — admin route UI |
| `src/admin-disabled.tsx` | **New** — entry for admin HTML bundles |
| `src/admin.tsx` | Renders disabled notice only |
| `src/admin-homepage.tsx` | Renders disabled notice only |
| `admin.html` | Loads `admin-disabled.tsx` |
| `admin-homepage.html` | Loads `admin-disabled.tsx` |

### Legacy static admin

| File | Change |
| --- | --- |
| `public/admin/index.html` | Static disable page (no redirect to editor) |

## Routes disabled (UI)

| Route | Behavior |
| --- | --- |
| `/admin` | Redirect → `/admin.html` |
| `/admin.html` | “Administrative editing has been permanently disabled.” |
| `/admin-homepage.html` | Same notice |
| `/admin/*` (no file extension) | Same notice |
| `?adminEdit=1` on public app | Ignored; no CMS edit layers |

Static assets under `/admin/*.js` still served for compatibility but `public/admin/index.html` no longer loads the editor.

## API mutations blocked (403)

Response body:

```json
{ "error": "Administrative editing has been disabled." }
```

| Pattern | Methods blocked |
| --- | --- |
| `/api/admin/*` | POST, PUT, PATCH, DELETE |
| `/api/cms` | POST, PUT, PATCH, DELETE |
| `/api/cms/*` (except `mapping-status`) | POST, PUT, PATCH, DELETE |
| `POST /api/upload` | POST |

Examples (non-exhaustive): `/api/admin/page-config`, `/api/admin/homepage-config`, `/api/admin/cms/retrofit`, `/api/admin/upload`, `/api/admin/media`, `/api/cms`, `POST /api/upload`.

## APIs preserved (GET / public POST)

| Endpoint | Purpose |
| --- | --- |
| `GET /api/cms` | Public CMS page config |
| `GET /api/page-config` | Page config read |
| `GET /api/homepage-config` | Homepage layout/media |
| `GET /static/media` | Media library / disaster presign |
| `GET /static/media/s3/*` | S3 proxy stream |
| `GET /static/content/*` | Section content reads |
| Public feature POST | Vision, PGBC Q&A, guidance, notifications, etc. (not CMS writes) |

## S3 paths preserved

No changes to:

- `server/routes/media.routes.mjs`
- `server/dynamicMedia.mjs`
- `server/mediaKeyRouting.mjs`
- `src/utils/contentMediaResolver.ts`

Delivery path remains: **S3 → EC2 `/static/media/s3/*` → frontend**.

## Mongo collections preserved

No schema, model, or collection deletions. Content continues to be read via existing GET handlers and `page_config` / `cms_media_library` services.

## Build validation

```
npm run build
✓ tsc -b — zero TypeScript errors
✓ vite build — success
```

## Runtime verification checklist

| Surface | Expected |
| --- | --- |
| Homepage + spotlight | Loads from CMS + S3 |
| Learn & Train | Videos via CMS/S3 |
| Disaster Dashboard | Media via manifest + `/static/media/s3/*` |
| PGBC | PDFs via `contentMediaResolver` proxy |
| Material Hubs | Guidance/hub images via S3 proxy |
| Infrastructure Models | PDFs/images via S3 |
| Retrofit | Public calculator; no CMS admin layer |
| Portals | Iframe shells unchanged |
| `/admin` | Disable message only |

## Remaining warnings

- Vite chunk size warnings (>500 kB) — pre-existing, non-blocking.

## Android

No changes under `android/`, `capacitor.config.*`, or Gradle. APK continues to use the same public GET and S3 media APIs.

