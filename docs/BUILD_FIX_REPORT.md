# Build fix report — S3 media migration TypeScript

Date: 2026-06-01  
Branch: `main`  
Command: `npm run build` (`tsc -b && vite build`)

## Summary

Production build completes successfully with **zero TypeScript errors**. One compile blocker (TS6133) was fixed in the S3 local path map. S3 media routing (`contentMediaResolver`, `contentMediaLocalMap`, `/static/media/s3/*`) is unchanged in behavior.

## TypeScript errors fixed

| File | Code | Issue | Fix |
| --- | --- | --- | --- |
| `src/utils/contentMediaLocalMap.ts` | TS6133 | Parameter `rel` unused in PGBC `toS3Key` callback (line 85) | Renamed to `_rel` to match other prefix rules |

## Unused variables / parameters fixed

| Location | Before | After |
| --- | --- | --- |
| `contentMediaLocalMap.ts` — `pgbc-pdf` rule `toS3Key` | `(rel, m)` | `(_rel, m)` |

No other `noUnusedLocals` / `noUnusedParameters` violations were reported by `tsc -b` for `tsconfig.app.json` (main app `src/`).

## Files changed (this fix + S3 media migration on main)

### TypeScript build fix

- `src/utils/contentMediaLocalMap.ts`

### S3 media migration (preserved architecture)

- `src/utils/contentMediaConstants.ts`
- `src/utils/contentMediaResolver.ts`
- `src/utils/resolveMedia.ts`
- `src/utils/sectionMediaUrl.ts`
- `src/components/media/mediaLoading.css`
- `src/components/media/S3MediaImage.tsx`
- `src/components/media/S3MediaVideo.tsx`
- `src/components/media/S3MediaPdfFrame.tsx`
- `src/components/home/HomeCardTile.tsx`
- `Material Hub Digital Portal/src/utils/portalContentMedia.ts`
- `Material Hub Digital Portal/src/app/pages/public/HomePage.tsx`
- `Material Hub Digital Portal/src/app/pages/public/TrainingPortal.tsx`
- `Disaster Dashboard UX Flow/src/utils/guidanceVideoUrls.ts`
- `Disaster Dashboard UX Flow/src/app/components/DisasterGuidanceMedia.tsx`
- `Disaster Dashboard UX Flow/src/i18n/disasterDashboardStrings.ts`
- `public/pgbc/contentMediaResolver.js`
- `public/pgbc/script.js`, `index.html`, `library.html`, `code-viewer.html`
- `public/admin/app.js`
- `scripts/generate-s3-media-migration-report.mjs`
- `docs/S3_MEDIA_MIGRATION_REPORT.md`
- `package.json` (script: `cms:media:migration-report`)

### Not modified

- Android / Capacitor / Gradle
- Mongo schemas, auth, backend business logic (`media.routes.mjs`, `dynamicMedia.mjs`, `mediaKeyRouting.mjs` unchanged)

## Build result

```
npm run build
✓ tsc -b
✓ vite build (508 modules)
✓ PWA generateSW
Exit code: 0
```

## Remaining warnings (non-blocking)

| Source | Message |
| --- | --- |
| Vite/Rollup | Some chunks > 500 kB after minification (suggests code-splitting; pre-existing) |

No TypeScript warnings remain in the main app project reference build.

## Media verification checklist (static / architecture)

Verified by code paths and successful production bundle; runtime S3 object presence depends on bucket sync.

| Area | Resolver / delivery | Status |
| --- | --- | --- |
| **A. Homepage spotlight** | `resolveContentMediaCandidates` + `resolveSectionMediaUrl` in `HomeCardTile.tsx` | Routes to `/static/media/s3/resilience360-static/spotlight…` |
| **B. Disaster dashboard** | `guidanceVideoUrls.ts` → `/static/media/s3/`; friendly copy in `disasterDashboardStrings.ts` | Image/audio/video via API; errors sanitized |
| **C. PGBC** | `public/pgbc/contentMediaResolver.js` + `resolvePgbcPdfPath` in `script.js` | PDFs → `/static/media/s3/resilience360/pgbc/…` |
| **D. Material hubs** | `portalContentMedia.ts` in Home + Training portals | Guidance/hub/material images → `/static/media/s3/resilience360-static/portals/material-hubs/…` |
| **E. Learn & train** | Existing `sectionMediaUrl` + `resolveMedia` + `contentMediaResolver` local map | `learn-and-train/*` keys |
| **F. Infrastructure models** | `App.tsx` infra helpers + `resilient-infra-models/` keys in resolver | PDFs via `/static/media/s3/` |
| **G. Retrofit calculator** | `assets/pdfs/` prefix rules in `contentMediaLocalMap.ts` | `resilience360/retrofit/*` |

**Note:** Embedded portal bundles under `public/material-hubs` and `public/disaster-dashboard` must be rebuilt from source when deploying portal UI changes.

## Regenerate migration inventory

```bash
npm run cms:media:migration-report
```

Output: `docs/S3_MEDIA_MIGRATION_REPORT.md`

