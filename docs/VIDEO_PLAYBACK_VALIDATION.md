# Video Playback Validation

## Symptom

Learn modal opens, controls appear, video does not play (Android WebView).

## Root causes identified

| Issue | Impact |
| --- | --- |
| Single playback URL, no fallback when primary S3 key 404 | Stall / error |
| `crossOrigin="anonymous"` on Capacitor | CORS / CORS-mode fetch issues with proxy |
| Stripping query on `/api/media/s3/` URLs | **Correct** — enables HTTP Range caching |
| Wrong API host (`api.resilience360.com` vs production) | All media fail |

## Fixes

1. `buildLearnPlaybackCandidates()` — primary URL + `s3Key` + `s3KeyAlternates`, all via `/api/media/s3/`.
2. `learnVideoSourceIndex` — advance on `onError` (same pattern as infra layout video).
3. `crossOrigin` unset on Capacitor native (`App.tsx`).
4. `DEFAULT_CAPACITOR_API_ORIGIN` → `https://api.sustainablesolution360.com`.

## Server requirements (production EC2)

Proxy must support:

- `Accept-Ranges: bytes`
- HTTP **206** Partial Content for `Range: bytes=0-`
- `Content-Type: video/mp4` (not `application/octet-stream`)
- `Content-Length` on full and partial responses

Implemented in `server/s3CmsHelpers.mjs` → `streamS3ObjectToResponse`.

## Verification procedure

1. Install APK, open Learn, play each video **≥10 seconds**.
2. In `chrome://inspect` → Network, filter `media/s3`:
   - First request may be 206 with `Range: bytes=0-`
   - Status not 404/403
3. Test seek: drag progress bar; expect additional 206 requests.
4. Test fullscreen control.

## Catalog entries

All 13 videos in `src/data/static/learn.json` use:

```
/api/media/s3/resilience360/learn/<canonical-filename>.mp4
```

Production HEAD validation: **13/13 OK** (see `docs/S3_MEDIA_FINAL_AUDIT.md`).
