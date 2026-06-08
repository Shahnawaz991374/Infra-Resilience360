# Android Runtime Errors (Root Cause Analysis)

**Branch:** `android-static-release-final`  
**Date:** 2026-06-01  
**Method:** Code-path analysis + production API probes (device `chrome://inspect` recommended to confirm)

## Executive summary

Build and install succeed; blank sections are **runtime content mount failures**, not missing UI routes.

| Root cause | Sections affected | Severity |
| --- | --- | --- |
| **Duplicate `#root` ID** — portal bundles call `document.getElementById('root')` and attach to the **main shell** instead of the section container; React throws or renders nothing in the panel | Material Hubs, Disaster Dashboard, Smart Construction, Retrofit Calculator | **Critical** |
| **PortalDistMount** loaded secondary Vite bundles via `<script type="module">` into a nested `#root`, worsening the conflict | Same as above | **Critical** |
| **Direct S3 URLs** for infra hero thumbnails without preferring `/api/media/s3/` proxy first | Infrastructure Models (placeholder) | High |
| **Learn video** single URL, no alternate key rotation on `MEDIA_ERR_*` | Learn | High |
| **PGBC PDF** iframe in WebView often fails; needs `<object type="application/pdf">` on native | PGBC | Medium |
| **Capacitor API default** pointed at `api.resilience360.com` when env missing | All media | Medium (fixed to match baked `VITE_API_BASE_URL`) |

## Expected console signatures (chrome://inspect)

When using the broken `PortalDistMount` approach:

```
Uncaught Error: createRoot(...): Target container is not a DOM element
// or
Warning: You are calling ReactDOMClient.createRoot() on a container that has already been passed to createRoot() before.
```

When portal `index.html` fetch fails (pruned assets):

```
[portal] Missing portal bundle at /material-hubs/index.html (404)
```

When media proxy 404:

```
GET https://api.sustainablesolution360.com/api/media/s3/... 404
[learn-video] playback error { errorCode: 4, ... }
```

## Fixes applied in this recovery

1. **`PortalNativeHost`** — `createRoot(hostDiv)` on an isolated mount node; MemoryRouter portal entries (no `#root` collision).
2. **`getInfraModelImage`** — returns first `/api/media/s3/` candidate from `buildInfraModelHeroFallbackUrls`.
3. **`buildLearnPlaybackCandidates`** — alternates + index rotation on video error.
4. **`S3MediaPdfFrame`** — `<object data=... type=application/pdf>` on Capacitor native.
5. **`installRuntimeDiagnostics`** — buffers `console.error` / `console.warn` to `window.__R360_RUNTIME_LOGS__` for inspect debugging.

## Device verification checklist

1. Install debug APK, USB debug on, open `chrome://inspect`.
2. Select **Infra Resilience360** WebView.
3. Navigate each section; confirm **no** `createRoot` errors.
4. Run in console: `copy(JSON.stringify(window.__R360_RUNTIME_LOGS__ || [], null, 2))`
5. Network tab: media requests must hit `https://api.sustainablesolution360.com/api/media/s3/...` with **206** for video Range requests.
