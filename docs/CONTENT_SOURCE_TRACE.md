# Content Source Trace

**Branch:** `android-static-release-final`

## Summary table

| Section | Original CMS source | Static JSON | Runtime source (Android) | Gap before fix |
| --- | --- | --- | --- | --- |
| Homepage | Mongo `homepage-config` | `src/data/static/homepage.json` | `getStaticHomepageConfig()` + S3 proxy backgrounds | None |
| Learn | Mongo learn catalog | `src/data/static/learn.json` | `fetchLearnSeedsWithFallback()` → `/api/media/s3/resilience360/learn/*.mp4` | Video alternates not retried |
| Material Hubs | Portal iframe + Supabase | `material-hubs.json` (shell only) | **Portal app** via `MaterialHubsNativeEntry` + mock inventory seeds | **Portal mount to wrong `#root`** |
| Disaster Dashboard | Portal iframe + API | `disaster-dashboard.json` (shell) | **Portal app** `DisasterDashboardNativeEntry` + `disasters.ts` static data | **Portal mount failure** |
| Smart Construction | Portal iframe | `smart-construction.json` (shell) | **Portal app** `SmartConstructionNativeEntry` | **Portal mount failure** |
| Retrofit Calculator | Portal iframe | `retrofit-calculator.json` (shell) | **Portal app** `RetrofitCalculatorNativeEntry` | **Portal mount failure** |
| Retrofit Guide | Mongo + uploads | `retrofit.json` | Inline `App.tsx` section + S3 PDF map | Image uploads user-driven |
| Best Practices | Mongo images | `best-practices.json` (empty media) | `globalPracticeLibrary` + `resolveBestPracticeImage()` → S3 proxy | CMS image map empty; falls back to slug URL |
| Infra Models | Mongo media library | `infra-models.json` seeds (text only) | `preloadedInfraModelSpecs` + `buildInfraModelHeroFallbackUrls` | Hero used direct S3 URL first |
| PGBC | Portal HTML + PDF paths | `pgbc.json` (shell) | **`PgbcNativeSection`** + `EXACT_LOCAL_TO_S3_KEY` | iframe PDF viewer; incomplete native library |

## Material Hubs

| Layer | Path |
| --- | --- |
| Catalog / inventory | `Material Hub Digital Portal/src/app/data/materialHubCatalog.ts`, `mockData.ts` |
| Images | `Material Hub Digital Portal/src/utils/portalContentMedia.ts` → `/api/media/s3/universal-cms/portals/material-hubs/...` |
| UI | `MaterialHubsNativeEntry.tsx` → MemoryRouter → `HomePage.tsx` |

## Disaster Dashboard

| Layer | Path |
| --- | --- |
| Hazard cards | `Disaster Dashboard UX Flow/src/app/data/disasters.ts` |
| Media URLs | `Disaster Dashboard UX Flow/src/utils/guidanceVideoUrls.ts` → `/api/media/s3/resilience360/disaster-dashboard/...` |
| UI | `DisasterDashboardNativeEntry.tsx` |

## Smart Construction

| Layer | Path |
| --- | --- |
| Planner UI | `Smart construction/src/app/pages/*.tsx` |
| UI host | `SmartConstructionNativeEntry.tsx` |

## PGBC

| Layer | Path |
| --- | --- |
| PDF keys | `src/utils/contentMediaLocalMap.ts` (`EXACT_LOCAL_TO_S3_KEY`) |
| UI | `src/sections/pgbc/PgbcNativeSection.tsx` |
| Server aliases | `server/routes/media.routes.mjs` (`mediaKeyCandidates` PGBC block) |

## Infrastructure Models

| Layer | Path |
| --- | --- |
| Text seeds | `src/data/static/infra-models.json`, `preloadedInfraModelSpecs` in `App.tsx` |
| Images / PDFs | `buildInfraModelHeroFallbackUrls`, `buildInfraModelPdfFallbackUrls`, `InfraModelHeroImage` |

## Best Practices

| Layer | Path |
| --- | --- |
| Text | `globalPracticeLibrary` in `App.tsx` |
| Images | `getBestPracticeImage` → `universal-cms/bestpractices/{slug}/{slug}.jpg` via proxy |

## Learn

| Layer | Path |
| --- | --- |
| Catalog | `src/data/static/learn.json` |
| Playback | `buildLearnPlaybackCandidates` in `src/utils/learnVideoPlayback.ts` |
