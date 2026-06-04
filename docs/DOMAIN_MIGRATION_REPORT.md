# Domain Migration Report: infraresilience.org

Generated: 2026-06-04  
Branch during migration: `main`

## Scope

Completed a project-wide domain migration to:
- `https://www.infraresilience.org`
- `https://www.infraresilience.org`
- `https://api.infraresilience.org`
- `https://media.infraresilience.org` (targeted for CDN/media routing)

Coverage included web runtime defaults, API/CORS configuration, PWA manifest metadata, Capacitor defaults, Android intent filters, iOS associated domains/universal links configuration, and environment templates.

## Old Domains Found and Replaced

Replaced all legacy production-domain references discovered during repository scan.

Post-migration repository scan confirms no remaining references to the previous production domains.

## Files Changed

- `.env.example`
- `.env.production`
- `API_KEY_SETUP.md`
- `Disaster Dashboard UX Flow/.env.example`
- `Material Hub Digital Portal/.env.example`
- `android/app/src/main/AndroidManifest.xml`
- `capacitor.config.ts`
- `deploy/net360-verify-cors-and-api.sh`
- `deploy/nginx-api.infraresilience.org.conf.example`
- `deploy/production.env.template`
- `docs/DOMAIN_MIGRATION_REPORT.md`
- `index.html`
- `ios/App/App.xcodeproj/project.pbxproj`
- `ios/App/App/App.entitlements`
- `ios/App/App/Info.plist`
- `ios/App/CapApp-SPM/Package.swift` (sync-generated)
- `package.json`
- `public/live-earthquake-alerts.html`
- `public/services/populationService.js`
- `server/index.mjs`
- `src/App.tsx`
- `src/config/api.ts`
- `src/services/apiBase.ts`
- `src/vite-env.d.ts`
- `vite.config.ts`

## Web Migration Details

- Updated default web API origin and Capacitor API origin to `https://api.infraresilience.org`.
- Updated fallback portal base URL to `https://www.infraresilience.org` (via app runtime/env).
- Updated embedded earthquake page API fallback to `https://api.infraresilience.org`.
- Added canonical and OpenGraph URL in `index.html` pointing to `https://www.infraresilience.org/`.
- Updated PWA manifest generation in `vite.config.ts`:
  - `id`
  - `scope`
  - `start_url`
  - `shortcuts`
  - `share_target`
  - Introduced `VITE_SITE_URL` defaulting to `https://www.infraresilience.org`.

## Environment and Deployment Config Updates

- Added `.env.production` with:
  - `VITE_SITE_URL=https://api.infraresilience.org`
  - `VITE_PORTAL_BASE_URL=https://www.infraresilience.org`
  - `VITE_PORTAL_STATIC_BASE_URL=https://api.infraresilience.org`
  - `VITE_SITE_URL=https://www.infraresilience.org`
- Updated `.env.example`, portal `.env.example` files, deploy templates, and helper scripts to new infraresilience domains.
- Updated `package.json` `build:capacitor` script to bake infraresilience production URLs.

## Android Validation

### Configuration changes
- Added verified deep-link `intent-filter` entries in `android/app/src/main/AndroidManifest.xml` for:
  - `https://www.infraresilience.org`
  - `https://www.infraresilience.org`
- Updated Capacitor `allowNavigation` entries to infraresilience domains and API/media subdomains.

### Sync/build validation
- Ran `npx cap sync android` successfully.
- Result: no domain-related manifest sync errors.

## iOS Validation

### Configuration changes
- Added Associated Domains entitlements file:
  - `applinks:infraresilience.org`
  - `applinks:www.infraresilience.org`
- Wired entitlements into Xcode project (`CODE_SIGN_ENTITLEMENTS`).
- Added URL scheme in `Info.plist`:
  - `infraresilience`

### Sync/build validation
- Ran `npx cap sync ios` successfully.
- Result: no sync-time universal link configuration errors.

## API / CORS Validation

- Updated API CORS primary allowlist in `server/index.mjs` to:
  - `https://www.infraresilience.org`
  - `https://www.infraresilience.org`
  - `https://api.infraresilience.org`
- Removed legacy production domains from hardcoded CORS defaults.
- Updated browser-origin fast-path checks accordingly.

## Domain Health Verification

Executed header checks:
- `https://www.infraresilience.org` -> `308` redirect to `https://www.infraresilience.org/` (expected).
- `https://www.infraresilience.org` -> `200` (HTTPS healthy).
- `https://api.infraresilience.org` -> DNS resolution failed from current environment at validation time.

Notes:
- Web apex/www behavior is correctly configured.
- API DNS/certificate cutover appears pending externally for `api.infraresilience.org`.

## Build and Lint Status

- `npm install` -> success.
- `npm run build` -> success.
- `npm run lint` -> fails due to pre-existing repository-wide lint violations in unrelated portal/vendor paths; no new lint errors were introduced in the domain-migration edited files.

## Deployment Status

- Codebase migration completed.
- Web domain redirects verified for apex/www.
- API subdomain DNS still pending/propagating in runtime checks.
- Mobile platform sync completed after migration changes.



