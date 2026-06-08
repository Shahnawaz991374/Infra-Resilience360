# Web Release Readiness Report

**Project:** Infra Resilience360 (Vite 7 + React 19)  
**Date:** 2026-06-05  
**Branch:** `main`

---

## Required Files — Verified

| Path | Status |
|------|--------|
| `index.html` | OK — SPA entry |
| `vite.config.ts` | OK — PWA + code splitting |
| `package.json` | OK |
| `src/` | OK — 329+ source files |
| `public/` | OK — static assets + embedded portals |
| `.env.example` | OK |

Web entry is **`index.html` + `src/`** (not a Flutter `web/` folder).

---

## PWA & Manifest

| Asset | Status |
|-------|--------|
| `public/manifest.json` | OK |
| `public/favicon.ico` | OK |
| `public/favicon.png` | OK |
| `public/apple-touch-icon.png` | OK |
| `public/icon-192.png` | OK |
| `public/icon-512.png` | OK |
| `public/icons/icon.svg` | OK |
| Service worker | Generated at build → `dist/sw.js`, `dist/manifest.webmanifest` |

---

## Embedded Portals (`public/`)

| Portal | Sync script | Status (2026-06-05) |
|--------|-------------|------------------------|
| `public/retrofit-calculator/` | Manual / Retrofit Calculator build | OK |
| `public/disaster-dashboard/` | `npm run disaster-dashboard:sync` | OK (rebuilt) |
| `public/material-hubs/` | `npm run material-hubs:sync` | OK (rebuilt + import fix) |
| `public/smart-construction/` | No sync script | OK — bundle present |
| `public/pgbc/` | Static HTML portal | OK |

---

## Production Build

```bash
npm install
npm run build
```

Deploy contents of **`dist/`** to Vercel or static host.

API base: `https://api.infraresilience.org` (configured in `src/config/apiBase.ts` and `VITE_*` env vars).

---

## Validation Results

| Step | Result |
|------|--------|
| `npm install` | PASS |
| `npm run build` | PASS |
| `npx tsc --noEmit` | PASS |
| PWA precache | 54 entries (~3.2 MB) |

---

## Known Asset Patterns

| Pattern | Notes |
|---------|-------|
| `public/assets/*` | Branding, backgrounds, fonts — present for shell UI |
| S3 URLs in config | Disaster/material media served from `pak-population-data.s3.amazonaws.com` |
| `src/data/*.geojson` | Pakistan admin boundaries — present, bundled by Vite |

---

## Blockers

1. **Backend deploy** — API must be live at `api.infraresilience.org` for AI/features
2. **Environment variables** — set `VITE_API_BASE_URL` / `VITE_SITE_URL` for non-default hosts
3. **Portal rebuild** — after portal source changes, run `material-hubs:sync` / `disaster-dashboard:sync` before deploy
