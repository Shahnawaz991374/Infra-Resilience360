# Android Runtime Audit

**Branch:** `android-static-release-final`

## Agent environment status

| Step | Status |
| --- | --- |
| ADB device connected | **No** — `adb devices` empty |
| APK installed on hardware | **Not performed by agent** |
| `chrome://inspect` WebView attach | **Not performed by agent** |
| Per-section screenshots | **Not captured** |

**This document cannot be marked complete until a human operator completes Phase 1–2 on a physical device.**

## Operator checklist

1. Install: `android/app/build/outputs/apk/debug/app-universal-debug.apk`
2. USB debugging on → Chrome → `chrome://inspect` → **Infra Resilience360**
3. For each section below, confirm: opens, content visible, no console errors, media loads via `https://api.sustainablesolution360.com/api/media/s3/...`

| Section | Verify |
| --- | --- |
| Homepage | Background, navigation |
| Learn | Every video plays ≥10s, seek, fullscreen |
| Infrastructure Models | Catalog images + PDFs (19 models) |
| Best Practices | Card images (no cross-module infra images) |
| Retrofit | Background image, upload/calculator flow |
| Material Hubs | Portal content, cards, images |
| Disaster Dashboard | Hazard content, images |
| Smart Construction | Sections, cards |
| PGBC | Every PDF opens |
| Portals / Readiness / Design Toolkit / Live Earthquake | Per product scope |

4. Console export:

```javascript
copy(JSON.stringify(window.__R360_RUNTIME_LOGS__ || [], null, 2))
```

5. Paste results into this file under **Device capture** (below).

## Device capture

_Operator: paste runtime logs, failed URLs, and notes here after testing._

## Expected improvements (code-side, pending device confirm)

- Module catalogs isolate infra / best-practices / retrofit media
- No runtime `/api/media` scan for those three sections
- Infra list limited to catalog-backed model IDs
- Retrofit section background from `retrofit.json` catalog
