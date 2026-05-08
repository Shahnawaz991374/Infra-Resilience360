# Android APK Phase 2 - Heavy Media Delivery Migration

Date: 2026-05-08  
Repository: `F:/Resilience360`

## Goal

Reduce APK payload while keeping functionality intact by moving heavy portal/dashboard static delivery to remote CDN/S3 paths for mobile runtime, and preventing those heavy trees from being packaged in Capacitor builds.

## Implemented Changes

## 1) Mobile portal delivery switched to remote-first

Updated app runtime behavior for Capacitor builds:

- `src/App.tsx`
  - Uses `VITE_CAPACITOR=1` + `VITE_PORTAL_BASE_URL` to load portal roots from remote host.
  - Applies this to:
    - `pgbc`
    - `material-hubs`
    - `retrofit-calculator`
    - `smart-construction`
    - `disaster-dashboard` candidate list

Result: mobile app no longer depends on bundling heavy local portal trees.

## 2) Centralized portal URL resolver

- Added `src/services/portalDelivery.ts`
  - `normalizeBaseUrl()`
  - `toPortalBaseWithSlash()`
  - `resolvePortalSourceRuntime()`
  - `buildDisasterDashboardCandidatesRuntime()`

Result: one place for mobile/web portal source logic, fallback behavior, and URL normalization.

## 3) Pruned heavy local trees from mobile packaging path

- Added `scripts/prune-capacitor-dist.mjs`
- `mobile:prepare` now runs:
  - `build:capacitor`
  - prune heavy dist directories
  - `cap sync`

Pruned targets from `dist` before sync:

- `material-hubs`
- `pgbc`
- `disaster-dashboard`
- `retrofit-calculator`
- `smart-construction`
- `assets/for-disaster-dashboard`

Result: these trees are no longer copied into `android/app/src/main/assets/public`.

## 4) Added Phase 2 S3 migration command

- Added script: `scripts/phase2-upload-heavy-media-to-s3.mjs`
- Added npm command:
  - `npm run phase2:s3:upload-heavy`

This orchestrates existing non-destructive upload/index scripts:

- `cms-portals-smart-material-static-to-s3.mjs`
- `cms-static-assets-to-s3.mjs`
- `run-sync-s3.mjs`

## Validation Summary

- Web build passes: `npm run build`
- Mobile prepare path uses remote portal runtime and pruned local heavy trees.
- Existing APIs/S3/Mongo integrations are preserved; media fetch paths remain remote-compatible.

## Notes

- This phase is intentionally non-destructive to repository media sources.
- Local source assets remain in repo while APK packaging is reduced via runtime remote delivery + dist pruning.
- S3 upload commands are provided for operational migration and repeatability.

