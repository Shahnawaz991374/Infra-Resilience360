# Media Root Cause Analysis

**Date:** 2026-06-01  
**Platform:** Vercel frontend + EC2 API + private S3 `pak-population-data`

---

## Symptom

- UI renders; videos, PDFs, images, and audio fail or stall.
- `GET /static/media?section=learn` returns `https://pak-population-data.s3....amazonaws.com/...` → **AccessDenied** in browser.
- `curl -I http://localhost:10000/static/media/s3/resilience360/learn/global-best-practices.mp4` **never returns**.

---

## End-to-end path

```text
Browser (Vercel)
  → VITE_SITE_URL / DEFAULT_PRODUCTION_WEB_API_ORIGIN
  → https://<api-host>/static/media/s3/<encoded-key>
  → EC2 Express media.routes.mjs
  → streamS3ObjectToResponse (s3CmsHelpers.mjs)
  → AWS SDK GetObject / HeadObject
  → S3 bucket (private)
```

Static SPA also uses bundled JSON + `contentMediaResolver.ts` to build the same `/static/media/s3/*` URLs.

---

## Root causes

### 1. Direct S3 URLs exposed to clients (critical)

`buildPublicS3MediaUrl` / `buildS3Url` in `server/s3CmsHelpers.mjs` were implemented to return **direct** `https://<bucket>.s3.<region>.amazonaws.com/...` URLs.

`serializeMediaDoc` in `cmsMediaLibraryHelpers.mjs` used `buildS3Url` when shaping `GET /static/media` responses.

The bucket is **private**, so browsers receive **AccessDenied** when loading those URLs.

`rewriteCmsOutboundMediaUrls` did not fix this — it reinforced direct URLs.

**Fix:** Client-facing builders now emit **`/static/media/s3/...`** (absolute when `PUBLIC_API_BASE_URL` is set).

### 2. HEAD requests not handled on proxy route (critical — “hangs”)

Only `app.get('/static/media/s3/*')` was registered.

`curl -I` sends **HEAD**, which did not match the route and could fall through to static/SPA middleware — appearing to hang.

**Fix:** `app.head('/static/media/s3/*', ...)` registered; `streamS3ObjectToResponse` serves HEAD with **HeadObject only** (no body stream).

### 3. Inefficient / fragile streaming

Previous GET path always ran **HeadObject + GetObject** (two round trips).

HEAD-with-body risk on mistaken code paths.

**Fix:** HEAD uses HeadObject only; GET uses single GetObject (Head only when `Range` header present). Body streams via `.pipe()` — no full-file buffering.

### 4. Learn key aliasing

Catalog may reference `global-best-practice` while object is `global-best-practices.mp4` (or legacy `learn-and-train/.../video.mp4`).

**Fix:** `mediaKeyCandidates` expanded for learn + homepage background paths.

### 5. CORS gaps (secondary)

Preview Vercel URLs and `Range` header were not always allowed.

**Fix:** Expanded allowlist + `CORS_ORIGINS` env + exposed `Content-Range` / `Accept-Ranges`.

### 6. `/static/media` not mounted on minimal server boot (secondary)

`registerPageConfigRoutes` was removed from `server/index.mjs`; some clients still call `GET /static/media`.

**Fix:** `GET /static/media` registered in `registerMediaRoutes` with proxy-only URLs.

---

## What was NOT the problem

- EC2 IAM / AWS CLI access (confirmed working).
- S3 object missing for tested keys (CLI download succeeds).
- Frontend static migration itself (URLs must point at proxy, not bucket).

---

## Files changed (fix)

| File | Role |
| --- | --- |
| `server/s3CmsHelpers.mjs` | Proxy URL builders; HEAD/GET stream; S3 timeout |
| `server/routes/media.routes.mjs` | GET+HEAD proxy; `GET /static/media`; key aliases |
| `server/cmsMediaLibraryHelpers.mjs` | `serializeMediaDoc` → proxy URLs |
| `server/index.mjs` | CORS (already updated in prior commit) |

---

## Verification

```bash
# After EC2 deploy
curl -I "$API/static/media/s3/resilience360/learn/global-best-practices.mp4"
curl -I -H "Range: bytes=0-1023" "$API/static/media/s3/resilience360/learn/global-best-practices.mp4"
curl -s "$API/static/media?section=learn" | jq '.media[0].url'

node scripts/media-full-audit.mjs
```

Expected:

- HEAD returns **200** quickly with `Content-Type: video/mp4`, `Accept-Ranges: bytes`.
- Range returns **206** with `Content-Range`.
- `/static/media` items use `https://<api>/static/media/s3/...` only — **no** `amazonaws.com`.

