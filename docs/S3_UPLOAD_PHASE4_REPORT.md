# S3 Upload Phase 4 Report

**Generated:** 2026-06-01  
**Branch:** `android-static-reconcile`  
**Action taken:** No bulk uploads executed (safety gate)

---

## Summary

| Item | Count |
|------|-------|
| Local content media files (excl. `dist/`) | 453 |
| Verified present in S3 (SDK HeadObject, multi-key candidates) | **22** |
| Missing from S3 (content candidates) | **397** |
| Files uploaded this audit run | **0** |

---

## Why uploads were not run automatically

1. **Volume:** ~397 candidate objects across PGBC, retrofit PDFs, infra models, disaster dashboard, and legacy `public/` trees.
2. **Key validation:** Many objects require exact keys from `contentMediaLocalMap.ts` and CMS migration scripts — not guessed paths.
3. **Safety rule:** Upload only after confirming missing keys; verify via `/api/media/s3/{key}` before marking removable.
4. **Environment:** `UPLOAD_MISSING=1` was not enabled; use existing CMS migration scripts with `MONGODB_URI` + AWS credentials when ready.

---

## Static catalog S3 audit (parallel check)

`node scripts/verify-s3-media-links.mjs` (keys from static JSON + maps):

| Metric | Value |
|--------|-------|
| Keys audited | 71 |
| Direct S3 HEAD OK | 21 |
| Missing / error | 50 |

Output: `docs/S3_MEDIA_AUDIT_REPORT.md`

Note: Direct S3 HEAD may return **403** on private objects; production delivery uses EC2 **`/api/media/s3/*`**.

---

## Proxy validation (production API)

From `docs/S3_PROXY_VALIDATION_REPORT.md`:

| Metric | Value |
|--------|-------|
| Objects probed (S3-verified locals) | 22 |
| HEAD OK | 12 |
| Range OK | 12 |
| FAIL (504 gateway) | 10 (mostly disaster-dashboard images) |

**Material Hub** thumbnails under `universal-cms/portals/material-hubs/...` — proxy **200** + Range OK.

---

## Recommended upload order (manual / scripted)

Use existing project scripts (do not delete locals until proxy verified):

```bash
# Requires MONGODB_URI, AWS credentials, S3_BUCKET in .env
node scripts/cms-portals-smart-material-static-to-s3.mjs
node scripts/cms-retrofit-local-media-to-s3.mjs
node scripts/cms-inframodels-static-to-s3.mjs
node scripts/cms-inframodels-pdf-static-to-s3.mjs
node scripts/cms-homepage-static-to-s3.mjs
node scripts/run-sync-s3.mjs
```

Or targeted audit upload (after review):

```bash
UPLOAD_MISSING=1 node scripts/mobile-static-media-audit.mjs
```

---

## Post-upload verification

For each uploaded key:

1. `HEAD` `https://api.sustainablesolution360.com/api/media/s3/{encoded-key}`
2. `GET` with `Range: bytes=0-1023` (expect 206 for video/PDF)
3. Re-run: `node scripts/mobile-static-media-audit.mjs`
4. Update `docs/MEDIA_REMOVAL_PLAN.md` only when **Exists In S3** + **Proxy OK** + **Referenced**

---

## Local folders pending S3 parity (largest)

| Path | Approx. size |
|------|----------------|
| `public/material-hubs/` | 184 MB |
| `public/pgbc/` | 87 MB |
| `public/assets/for-disaster-dashboard/` | 55 MB |
| `public/assets/pdfs/` | 4 MB |
| `public/assets/models/` | 3 MB |

These are already **pruned from Capacitor dist** for mobile builds; repository copies remain for web/dev until S3 migration is signed off.
