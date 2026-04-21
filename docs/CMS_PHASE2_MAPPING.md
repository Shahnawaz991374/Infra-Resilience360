# Phase 2 CMS Mapping (Preparation Only)

This document defines the Phase 2 non-invasive CMS mapping layer.

- No UI rendering paths are replaced in this phase.
- No fallback/static sources are removed.
- Existing behavior remains unchanged.

## Unified Element Schema

Each mapped element follows:

- `meta`: `{ section, matchedId, type, sourceRef, mappedAt }`
- `content`: text/labels/titles/subtitles and dataset content placeholders
- `style`: visual tokens grouped by colors/typography/spacing/layout
- `media`: image/video/icon/gallery references
- `visibility`: `{ visible, roleMatrix? }`

## Mapped Sections

### Global Shell
- Logo, app shell labels, admin shell labels
- Source refs:
  - `src/App.tsx`
  - `src/admin/AdminAppShell.tsx`
  - `src/i18n/appLocale.ts`

### Homepage
- Hero text/background/colors/footer/cards
- Role visibility and grid metadata placeholders
- Source refs:
  - `src/data/homepageStaticDefaults.json`
  - `src/constants/homepageGrid.ts`

### Learn & Train
- Video metadata catalog + icon mapping placeholders
- Source refs:
  - `src/App.tsx::learnTrainingVideos`
  - `src/App.tsx::learnVideoIconById`

### Infra Models
- Model dataset + PDF/media mapping placeholders
- Source refs:
  - `src/App.tsx::preloadedInfraModelSpecs`
  - `src/App.tsx::modelPDFMap`

### Risk Maps / Readiness
- Province risk tables, district centers, NDMA atlas dataset placeholders
- Readiness recommendation default placeholders
- Source refs:
  - `src/App.tsx::provinceRisk`
  - `src/App.tsx::districtCenters`
  - `src/data/ndmaRiskAtlas.ts::ndmaDistrictRiskProfiles`

### Retrofit
- Default retrofit CMS structure and text-key mapping placeholders
- Source refs:
  - `src/data/retrofitCmsStaticDefaults.json`
  - `public/admin/retrofitCmsTextKeys.json`

### Portals (Placeholder Only in Phase 2)
- Portal metadata, frame titles, visibility, source templates
- No portal internals are modified
- Source refs:
  - `src/App.tsx`
  - `src/utils/portalNavigation.ts`

## Read-Only API Endpoints Added

- `GET /api/cms-mapping/schema`
- `GET /api/cms-mapping/defaults`
- `GET /api/cms-mapping/defaults/:section`

These endpoints expose Mongo-ready mapped structures using current static defaults/source references and are intended for Phase 3+ integration planning.

