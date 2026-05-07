# Phase 1 - APK Size Analysis Report

Date: 2026-05-08
Repo: `D:/R360/Resilience360`

## Objective

Identify what is making the Android APK very large (~570MB+), without deleting or moving any assets yet.

## How APK size is currently formed

- Capacitor uses `webDir: dist` in `capacitor.config.ts`.
- Android package includes `android/app/src/main/assets/public` after `npx cap copy`.
- Vite copies the full `public/` directory into `dist/`.
- Result: any heavy content in `public/` is directly packaged into APK.

## Measured heavy contributors (filesystem scan)

### Top heavy directories (approx)

- `public/` ~410.66 MB
- `public/material-hubs` ~184.25 MB
- `public/pgbc` ~87.29 MB
- `public/disaster-dashboard` ~58.28 MB
- `public/assets` ~62.26 MB
- `src/assets` ~18.47 MB

### Additional large source/work folders (repo weight; may not all ship in APK directly)

- `Material Hub Digital Portal` ~233.42 MB
- `Disaster Dashboard UX Flow` ~114.66 MB
- `GlobalBuildingAtlas-main` ~31.12 MB

### Largest files observed (sample)

- `public/pgbc/All Codes/Building Code of Pakistan 2007/Building Code of Pakistan 2007.pdf` ~23.26 MB
- `public/pgbc/All Codes/BCP-Energy-Provisions-2011/BCP-Energy-Provisions-2011.pdf` ~15.17 MB
- `public/pgbc/All Codes/Building Code of Pakistan 2021/Building Code of Pakistan 2021.pdf` ~13.14 MB
- `public/pgbc/All Codes/ecbc23/ecbc23.pdf` ~9.15 MB
- Many duplicated ~5-6 MB guidance images across:
  - `public/material-hubs/...`
  - `Material Hub Digital Portal/...`
  - `public/disaster-dashboard/assets/...`
  - `Disaster Dashboard UX Flow/public/...`

## Root causes of oversized APK

1. **Heavy `public/` payload is bundled into APK**
   - Primary contributor.
2. **Portal assets duplicated across multiple directories**
   - Same image/content repeated in both source portal folders and packaged public folders.
3. **Large PDF corpora in `public/pgbc`**
   - Valuable content, but expensive to bundle offline in APK.
4. **Large static guidance images for dashboards/hubs**
   - Many MB-class images under packaged public paths.

## What should remain local in APK

- App shell essentials:
  - icons
  - minimal branding assets
  - lightweight startup UI resources
  - critical offline-safe fallback assets (small only)
- Minimal route bootstrap assets and small placeholders.

## What should move to S3/CDN (Phase 2 target)

- Large PDFs under `public/pgbc/All Codes/...`
- Large portal media under:
  - `public/material-hubs/...`
  - `public/disaster-dashboard/...`
  - `public/assets/for-disaster-dashboard/...`
- Heavy module media and guidance images.
- Any large static downloadable resources.

## What should be lazy loaded (Phase 3 target)

- Large portal modules/pages and associated datasets/media.
- Map-heavy resources and large static data files.
- Admin-only surfaces and non-essential runtime features on initial app load.

## Duplicates and cleanup candidates (no deletion in Phase 1)

- Material Hubs guidance images repeated in:
  - `public/material-hubs/...`
  - `Material Hub Digital Portal/public/...`
  - `Material Hub Digital Portal/Guidance images/...`
- Disaster Dashboard guidance images repeated in:
  - `public/disaster-dashboard/assets/...`
  - `public/assets/for-disaster-dashboard/...`
  - `Disaster Dashboard UX Flow/public/assets/...`
  - `Disaster Dashboard UX Flow/view guidance/...`

These should be normalized to a single cloud source with URL-based loading.

## Android packaging risk summary

- Current architecture packages heavy web static content into APK by default.
- Even if service worker excludes some paths from precache, APK still includes those files if they exist in `dist`.
- APK-size reduction requires moving heavy static media out of packaged `public/` path and loading via cloud URLs at runtime.

## Phase 1 outcome

- Analysis completed.
- No functional code changes made.
- No asset deletions performed.
- Ready to execute Phase 2 (S3/CDN migration and URL refactor).

