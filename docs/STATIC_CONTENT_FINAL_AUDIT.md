# Static Content Final Audit

**Branch:** `android-static-release-final`  
**Generated:** 2026-06-01

## Architecture

| Layer | Implementation |
| --- | --- |
| UI & navigation | Static React shell (`src/App.tsx`) |
| Catalog data | `src/data/static/*.json` |
| Portal sections | Pre-built bundles in `public/*/`, mounted via `PortalDistMount` (no iframe) |
| PGBC | Native React `PgbcNativeSection` + S3 PDF proxy |
| Media | `/api/media/s3/*` → EC2 → S3 |

## Section status

| Section | Rendering | Media |
| --- | --- | --- |
| Homepage | Static React + `homepage.json` | S3 proxy backgrounds |
| Learn | Static React + `learn.json` | 13 videos via S3 proxy |
| Material Hubs | `PortalDistMount` `/material-hubs` | S3 via portal resolver |
| PGBC | `PgbcNativeSection` | PDFs via S3 proxy |
| Smart Construction | `PortalDistMount` `/smart-construction` | S3 via portal bundle |
| Disaster Dashboard | `PortalDistMount` `/disaster-dashboard` | S3 via portal bundle |
| Retrofit Guide | Static React in shell | S3 / static seeds |
| Retrofit Calculator | `PortalDistMount` `/retrofit-calculator` | Static calculator bundle |
| Best Practices | Static React | S3 `universal-cms/bestpractices/{slug}/{slug}.jpg` |
| Infrastructure Models | Static React + `infra-models.json` seeds | S3 resilient-infra + infra-resilience paths |
| Readiness | Static React + `readiness.json` | Map/risk static data |
| Design Toolkit | Static React | S3 when configured |

## Portal sync (required before mobile build)

```bash
npm run sync:portals
```

Copies Vite `dist/` from each portal project into `public/material-hubs`, `public/disaster-dashboard`, `public/smart-construction`, and `public/retrofit-calculator`.

`npm run mobile:prepare` runs `sync:portals` automatically.

## Removed / disabled

- CMS runtime editing (`isAdminMode` / `isEditMode` false)
- Admin static server
- Mongo-backed portal iframe URLs (static bundles only)
- Supabase live sync in Material Hubs (seed/mock data for static APK)

## Related reports

- [ANDROID_MEDIA_READY_REPORT.md](./ANDROID_MEDIA_READY_REPORT.md)
- [S3_MEDIA_FINAL_AUDIT.md](./S3_MEDIA_FINAL_AUDIT.md)
- [ANDROID_BUILD_READY_REPORT.md](./ANDROID_BUILD_READY_REPORT.md)
