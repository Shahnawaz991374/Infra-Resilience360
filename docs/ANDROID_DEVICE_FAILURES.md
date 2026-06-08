# Android Device Failures (automated pre-check)

Generated: 2026-06-01T20:36:52.849Z
API: https://api.sustainablesolution360.com

## Physical device status

| Item | Status |
| --- | --- |
| ADB device connected | **No** (`adb devices` empty) |
| APK installed on hardware | **Not verified by agent** |
| `chrome://inspect` console capture | **Not verified by agent** |
| Section screenshots | **Not captured** (operator must attach device) |

**Completion is blocked until a human runs Phase 1–2 on hardware.** Automated S3 probes below are necessary but not sufficient.

## Mapping fixes applied (pending device confirm)

| Fix | Purpose |
| --- | --- |
| `cmsMediaApi` reads `media` or `items` from `/api/media` | Section media loads on Android when API reachable |
| Static `mediaLibrary` in `best-practices.json` + `infra-models.json` | Offline-safe images/PDFs without Mongo |
| `staticSectionMedia` + `fetchSectionContent` static path | Best practices / infra use bundled manifest first |
| Infra aliases: geogrid typo, timber-frame paths | Match real S3 folder names |
| Server `mediaKeyCandidates` geogrid/timber aliases | Proxy resolves historical key typos |
| `getBestPracticeImage` → `resilience360/best-practices/` candidates | Drop dead `universal-cms/bestpractices/{slug}/` pattern |

**No Android device was attached via ADB in the CI/agent environment.**
Screenshots, `chrome://inspect` console capture, and per-section UI verification must be completed on a USB-connected device.

### Device verification steps (operator)

1. `adb install -r android/app/build/outputs/apk/debug/app-universal-debug.apk`
2. Enable USB debugging → Chrome → `chrome://inspect` → Infra Resilience360 WebView
3. Per section: confirm content visible; Network tab for failed URLs
4. Console: `copy(JSON.stringify(window.__R360_RUNTIME_LOGS__ || [], null, 2))`

## Automated media probe summary

| Section | OK | Failed |
| --- | ---: | ---: |
| Material Hubs | 21 | 0 |
| PGBC | 8 | 0 |
| Learn | 13 | 0 |
| Disaster Dashboard | 50 | 0 |
| Best Practices | 6 | 0 |
| Infrastructure Models | 18 | 3 |

## Failures (fix root S3 mapping)

### Infrastructure Models — resilient-market-block-pk

- **HTTP:** 404
- **Candidates tried:** `universal-cms/infra-models/resilient-market-block-pk/resilient-market-block-pk.jpg`, `universal-cms/infra-models/resilient-market-block-pk/image.jpg`, `universal-cms/infra-models/resilient-market-block-pk/resilient-market-block-pk.jpeg`, `universal-cms/infra-models/resilient-market-block-pk/image.jpeg`, `universal-cms/infra-models/resilient-market-block-pk/resilient-market-block-pk.png`, `universal-cms/infra-models/resilient-market-block-pk/image.png`

### Infrastructure Models — district-eoc-building-pk

- **HTTP:** 404
- **Candidates tried:** `universal-cms/infra-models/district-eoc-building-pk/district-eoc-building-pk.jpg`, `universal-cms/infra-models/district-eoc-building-pk/image.jpg`, `universal-cms/infra-models/district-eoc-building-pk/district-eoc-building-pk.jpeg`, `universal-cms/infra-models/district-eoc-building-pk/image.jpeg`, `universal-cms/infra-models/district-eoc-building-pk/district-eoc-building-pk.png`, `universal-cms/infra-models/district-eoc-building-pk/image.png`

### Infrastructure Models — bamboo-frame-wattle-daub

- **HTTP:** 404
- **Candidates tried:** `universal-cms/infra-models/bamboo-frame-wattle-daub/bamboo-frame-wattle-daub.jpg`, `universal-cms/infra-models/bamboo-frame-wattle-daub/image.jpg`, `universal-cms/infra-models/bamboo-frame-wattle-daub/bamboo-frame-wattle-daub.jpeg`, `universal-cms/infra-models/bamboo-frame-wattle-daub/image.jpeg`, `universal-cms/infra-models/bamboo-frame-wattle-daub/bamboo-frame-wattle-daub.png`, `universal-cms/infra-models/bamboo-frame-wattle-daub/image.png`


## Learn video Range check

All learn catalog primary keys returned 200/206 in probe.

## Remaining unresolved (S3 content missing — not mapping)

These models have **no object** under `resilience360/infra-models/` or `universal-cms/infra-models/` (requires S3 upload; mapping cannot invent files):

- `resilient-market-block-pk`
- `district-eoc-building-pk`
- `bamboo-frame-wattle-daub`

**Best practices:** only **6** distinct images exist in S3 for **24** cards; the app reuses available images when `isBestPracticesFullyMapped` (static manifest). Per-card unique photos require new S3 uploads keyed by `matchedId`.