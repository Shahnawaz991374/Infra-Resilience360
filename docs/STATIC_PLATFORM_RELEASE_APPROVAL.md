# Static Platform — Release Approval

**Branch:** `static-platform-migration`  
**Date:** 2026-06-01  
**Recommendation:** Approve merge after **staging smoke test** (Learn playback + homepage background via EC2 proxy).

---

## Merge gate checklist

| Criterion | Status | Evidence |
|-----------|--------|----------|
| Learn content complete | **Pass** | `learn.json` — **13 videos**, categories, iconMap, S3 keys + `/static/media/s3/*` URLs |
| S3 media architecture | **Pass** | `contentMediaResolver`, `media.routes.mjs`, `dynamicMedia.mjs` unchanged |
| No CMS page APIs | **Pass** | `cmsService` / `homepageConfig` / `pageConfig` → static JSON |
| Admin removed | **Pass** | No `src/admin`, no admin Vite entries, CMS routes unmounted |
| Build | **Pass** | `npm run build` — 0 TypeScript errors |
| Public pages (automated) | **Partial** | Static validation script; manual UI smoke test required |
| S3 playback (automated) | **Partial** | HEAD audit — private keys 403 direct; proxy path documented |

---

## 1. Learn verification

**Source of truth (priority used):**

1. Production Mongo (`MONGODB_URI`) — supported by export script when available  
2. **Bundled catalog** — `src/data/bundled/learnVideoCatalog.json` (13 cards from `server/data/cmsKnownIds.json` + `appLocale` copy)  
3. Export writes `src/data/static/learn.json` with proxy URLs  

**Runtime:**

- `fetchLearnSeedsStrict()` reads **static JSON only** (no `GET /static/media?section=learn`).  
- `fetchSectionContent('learn')` uses `learnStaticCatalog.ts` (static items, not Mongo).  

**To refresh from production Mongo:**

```bash
set MONGODB_URI=<production-uri>
node scripts/export-static-cms-content.mjs
```

---

## 2. S3 verification

- Media delivery: **`/static/media/s3/{key}`** (EC2 proxy → `pak-population-data`).  
- Audit: `node scripts/verify-s3-media-links.mjs` → `docs/S3_MEDIA_AUDIT_REPORT.md`.  
- Learn keys: `learn-and-train/{card-id}/video.mp4` (+ alternates in catalog).  
- User errors: `MEDIA_UNAVAILABLE_MESSAGE` — no AWS codes exposed.  

**Staging must confirm:** homepage background video, Learn playback, PGBC PDFs, Material Hub images.

---

## 3. Page verification (static content)

| Section | Static data |
|---------|-------------|
| Homepage | 11 cards + S3 background |
| Learn | 13 videos + categories |
| Infra models | 21 models (bundled seeds) |
| Risk / readiness | Province + district seeds |
| Portals | iframe URLs |
| Retrofit | 3 CMS pages (defaults) |
| Portal iframes (PGBC, hubs, dashboard) | Self-contained HTML + S3 via resolver |

Shell-only `page.elements` for iframe sections is **expected** (content lives in portal bundles).

---

## 4. Vercel compatibility

- Single Vite entry (`index.html`).  
- Static JSON imported at build time (bundled in `main` chunk).  
- Set `VITE_SITE_URL=https://api.<your-production-api>` for media proxy + feature APIs.  
- No dependency on CMS or admin routes for rendering.  

---

## 5. Android compatibility

- No changes under `android/` / Capacitor / Gradle.  
- Same static bundle; `VITE_CAPACITOR=1` + API base for `/static/media/s3/*`.  
- Portal paths use existing `portalDelivery` helpers.  

---

## 6. Remaining risks

| Risk | Mitigation |
|------|------------|
| S3 key mismatch for a Learn card | `s3KeyAlternates` in catalog; server `mediaKeyCandidates` |
| Stale copy vs production Mongo | Re-export with `MONGODB_URI` |
| Retrofit text overrides empty in static JSON | i18n + `retrofitCmsStaticDefaults` merge (unchanged UX) |

---

## 7. Merge instructions

When staging smoke test passes:

```bash
git checkout main
git merge static-platform-migration
git push origin main
```

**Do not merge** until Learn videos and homepage background play correctly against production EC2 + S3.

---

## Tooling added

| Script | Purpose |
|--------|---------|
| `scripts/extract-bundled-seeds.mjs` | Infra + risk seeds |
| `scripts/export-static-cms-content.mjs` | All static JSON (+ Mongo optional) |
| `scripts/validate-static-content.mjs` | Block empty learn/homepage |
| `scripts/verify-s3-media-links.mjs` | S3 HEAD audit |
| `server/bundledLearnVideoCatalog.mjs` | Learn catalog builder |

