# Android Media Final Audit

**Branch:** `android-static-release-final`  
**Generated:** 2026-06-01 (catalog normalization)

## Architecture

| Layer | Source |
| --- | --- |
| Infra Models | `src/data/catalogs/infra-models.json` only |
| Best Practices | `src/data/catalogs/best-practices.json` only |
| Retrofit Guide | `src/data/catalogs/retrofit.json` only |
| All URLs | `/api/media/s3/*` (HEAD-verified at catalog build time) |

`fetchSectionContent` returns **empty** payloads for `infra-models`, `best-practices`, and `retrofit` — no `/api/media` discovery, no wildcard S3 probing.

## Catalog coverage (HEAD 200 at build)

| Module | Entries | Notes |
| --- | ---: | --- |
| Infrastructure Models | 19 | Models without S3 hero/PDF omitted from list |
| Best Practices | 24 | 3 unique S3 images rotated across cards |
| Retrofit | 2 | Background + hero image |

## Regenerate catalogs

```bash
npm run build:catalogs
```

Writes:

- `src/data/catalogs/*.json`
- `docs/S3_CONTENT_INVENTORY.md`
- `docs/DUPLICATE_ASSET_REPORT.md`

## Device verification (required)

Automated HEAD checks do **not** replace on-device rendering. Use `docs/ANDROID_DEVICE_FAILURES.md` and `docs/ANDROID_RUNTIME_AUDIT.md`.
