# Android Final Static Platform Report

**Generated:** 2026-06-01  
**Branch:** `android-static-reconcile`  
**Product:** Infra Resilience360 (static, S3-driven)

---

## Executive summary

The Android build is configured as a **fully static public app**: CMS editing is disabled in runtime, offline/lightweight mode toggles are removed, user-facing branding uses **Infra Resilience360**, and heavy content media was **uploaded to S3** then **removed from the repository** (portals still load via remote URLs + `/api/media/s3/*`).

| Area | Status |
|------|--------|
| Static platform / bundled JSON | OK |
| CMS admin editing in app | Removed ( `isAdminMode = false`, retrofit editor state removed ) |
| Offline / lightweight modes | Removed (legacy keys cleared on boot) |
| Branding | Updated (package id unchanged: `com.resilience360.mobile`) |
| S3 media (priority PGBC) | 8 PDFs uploaded |
| S3 media (disaster) | Canonical lowercase keys already present |
| Local content media prune | 7 directories removed (~330 MB source trees) |
| `npm run build` | PASS |
| `npm run mobile:prepare` | PASS |
| `npx cap sync android` | PASS |
| Release APK (signed) | **Blocked** — release keystore not in repo |
| Release APK (unsigned) | Built |
| Release AAB | Built (unsigned bundle) |

---

## Media migrated / uploaded / removed

### Uploaded to S3 (`pak-population-data`)

| Asset | S3 key |
|-------|--------|
| PGBC Building Code 2021 PDF | `resilience360/pgbc/All Codes/Building Code of Pakistan 2021/Building Code of Pakistan 2021.pdf` |
| PGBC Green Building Code 2023 | `resilience360/pgbc/All Codes/Green Building Code of Pakistan 2023/Green Building Code of Pakistan 2023.pdf` |
| PGBC BCP 2007 | `resilience360/pgbc/All Codes/Building Code of Pakistan 2007/Building Code of Pakistan 2007.pdf` |
| PGBC Energy 2011 | `resilience360/pgbc/All Codes/BCP-Energy-Provisions-2011/BCP-Energy-Provisions-2011.pdf` |
| PGBC Fire Safety 2016 | `resilience360/pgbc/All Codes/Building-Code-of-Pakistan-Fire-Safety-Provisions-2016/Building-Code-of-Pakistan-Fire-Safety-Provisions-2016.pdf` |
| PGBC ECBC 2023 | `resilience360/pgbc/All Codes/ecbc23/ecbc23.pdf` |
| PGBC PETSAC 2014 | `resilience360/pgbc/All Codes/Pakistan-Electric-Telecommunication-Safety-Code-PETSAC-2014/Pakistan-Electric-Telecommunication-Safety-Code-PETSAC-2014.pdf` |
| PGBC standardization 2021 | `resilience360/pgbc/All Codes/standardization-of-building-codes-standards-and-specifications-for-low-cost-affordable-units-2021/standardization-of-building-codes-standards-and-specifications-for-low-cost-affordable-units-2021.pdf` |

Log: `docs/.finalize-static-log.json`

### Disaster dashboard

Production expects `resilience360/disaster-dashboard/{slug}/image.png` and `audio.m4a`. Objects already existed under mixed Pascal/kebab prefixes; **no new uploads required** in this pass.

### Removed from repository (not from S3)

- `public/assets/for-disaster-dashboard/`
- `public/assets/pdfs/`
- `public/assets/models/`
- `public/pgbc/All Codes/`
- `public/material-hubs/assets/`
- `public/material-hubs/Guidance images/`
- `public/disaster-dashboard/assets/`

**Kept local:** `public/icons/*`, brand images, PGBC HTML/JS shells (PDFs via S3 proxy), portal embed stubs.

### Static JSON proxy URLs

`src/data/static/homepage.json` background media now uses:

- `/api/media/s3/resilience360/background/home.mp4`
- `/api/media/s3/resilience360/background/home.jpg`

`src/services/staticContent.ts` fallbacks updated to the same proxy paths.

### Capacitor dist pruning (every mobile build)

`scripts/prune-capacitor-dist.mjs` removes from APK payload:

- `material-hubs`, `pgbc`, `disaster-dashboard`, `retrofit-calculator`, `smart-construction`

`scripts/prune-android-assets.mjs` reclaimed **~12.8 MB** from packaged Android assets (maps + image optimization).

---

## CMS / admin removal

| Item | Action |
|------|--------|
| `isAdminMode` | Hard-coded `false` |
| Retrofit CMS inline editor | State and draft hooks removed from `App.tsx` |
| `VITE_MOBILE_ALLOW_REMOTE_CMS` | Removed from `build:capacitor` |
| Admin HTML entry | Not in Vite build inputs (main shell only) |

Public read-only content continues via `src/data/static/*.json` and S3 proxy.

---

## Offline / lightweight removal

| Item | Action |
|------|--------|
| `r360-offline` / `r360-lightweight` localStorage | Cleared on app init (`App.tsx`) |
| Settings UI toggles | Previously removed on `main` static migration |

Vision/advisory “offline fallback” strings remain for **network failure** messaging (not offline mode feature).

---

## Branding changes (user-facing)

| Location | Value |
|----------|--------|
| `capacitor.config.ts` `appName` | Infra Resilience360 |
| `android/.../strings.xml` | Infra Resilience360 |
| `index.html` title | Infra Resilience360 (already set) |
| PWA manifest (`vite.config.ts`) | Infra Resilience360 |
| `src/i18n/appLocale.ts` | Infra Resilience360 in titles/reports |
| Homepage static JSON | Infra Resilience360° |

**Unchanged:** `com.resilience360.mobile`, S3 prefixes `resilience360/`, API routes, Mongo, env var names.

---

## Build validation

```
npm run build                 → PASS
npm run mobile:prepare        → PASS
npx cap sync android          → PASS (via mobile:prepare)
npm run mobile:prune:android-assets → PASS (~12.8 MB reclaimed)
```

**Android Gradle**

- `assembleDebug` → PASS (universal debug APK ~9.16 MB)
- `assembleRelease` → PASS **unsigned** (~5.04 MB universal)
- `bundleRelease` → PASS **unsigned** AAB (~5.93 MB)

---

## APK / AAB paths

| Artifact | Path | Signed |
|----------|------|--------|
| Debug universal APK | `android/app/build/outputs/apk/debug/app-universal-debug.apk` | Debug cert |
| Release universal APK | `android/app/build/outputs/apk/release/app-release-unsigned.apk` | **No** |
| Release AAB | `android/app/build/outputs/bundle/release/app-release.aab` | **No** |

### Signing blocker

Release signing requires:

- `android/keystore.properties` (from `android/keystore.properties.template`)
- `android/app/resilience360-release.keystore`

Neither file is present in this workspace (gitignored). `android/app/build.gradle` now loads signing **only when** `keystore.properties` exists.

**To produce Play Store–ready signed artifacts:** place the existing keystore + properties file, then run:

```bash
npm run android:prepare:release
cd android && ./gradlew assembleRelease bundleRelease
```

---

## Repository size

| Metric | Value |
|--------|--------|
| Working tree (excl. `node_modules`, `.git`, Gradle caches) | **~754 MB** |
| Packaged Android web assets (after prune) | **~14 MB** (approx.) |
| Release APK size | **~5.0 MB** (unsigned, minified) |

Prior bundled content under `public/pgbc`, `public/material-hubs`, etc. removed from repo (~330 MB source media trees).

---

## Playback expectations (production API)

With `VITE_API_BASE_URL=https://api.sustainablesolution360.com`:

| Section | Delivery |
|---------|----------|
| Homepage | `/api/media/s3/resilience360/background/*` |
| Learn | `/api/media/s3/learn-and-train/...` (static catalog) |
| Disaster Dashboard | `/api/media/s3/resilience360/disaster-dashboard/{slug}/image.png` + signed video API |
| PGBC | `/api/media/s3/resilience360/pgbc/All Codes/...pdf` |
| Material Hubs | Remote portal + S3 (not bundled in APK) |

---

## Related reports

- `docs/BRANCH_RECONCILIATION_REPORT.md`
- `docs/ANDROID_BRANCH_MERGE_REPORT.md`
- `docs/MOBILE_STATIC_MIGRATION_AUDIT.md`
- `docs/S3_UPLOAD_PHASE4_REPORT.md`
- `docs/MEDIA_BUILD_VALIDATION.md`

---

## Next steps

1. Add `android/keystore.properties` + `android/app/resilience360-release.keystore` and rebuild signed release APK/AAB.
2. Device QA on Learn, PGBC PDF viewer, Disaster Dashboard images/audio, Material Hubs portal.
3. Merge `android-static-reconcile` → `main` after review.
