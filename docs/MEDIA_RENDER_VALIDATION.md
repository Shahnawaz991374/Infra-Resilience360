# Media Render Validation

**API:** `https://api.sustainablesolution360.com`  
**Branch:** `android-static-release-final`

## Validation rules

For each asset class we require:

1. **Referenced URL** in static JSON or resolver  
2. **Resolved URL** after `resolveSectionMediaUrl` / `buildS3ProxyMediaUrl`  
3. **HTTP response** from production proxy (HEAD/GET)  
4. **Rendered output** in UI (device verify after fix)

HTTP 200 alone is insufficient if the UI still shows a placeholder.

## Learn videos (production HEAD)

| Video ID | Resolved path | HTTP |
| --- | --- | --- |
| flood-barriers | `resilience360/learn/flood-protection-barriers.mp4` | 200 |
| (all 13 catalog entries) | `resilience360/learn/*.mp4` | 200 |

**Runtime fix:** rotate through `s3KeyAlternates` on `<video>` error.

## Homepage

| Asset | Key | HTTP |
| --- | --- | --- |
| Background video | `resilience360/homepage/background/1776706466680_background_video_generation_for_app.mp4` | 200 |
| Background image | `universal-cms/homepage/background/app-background.webp` | 200 |

## Infrastructure models

| Check | Status |
| --- | --- |
| Proxy-first hero candidates | Fixed (`getInfraModelImage` uses `buildInfraModelHeroFallbackUrls`) |
| `resilient-infra-models/{folder}/image.jpeg` | Verify per folder on device |
| PDF board | `ModelBoardPdfViewer` + `infraModelPdfCandidates` |

## Best practices

| Pattern | Resolved URL |
| --- | --- |
| `{slug}/{slug}.jpg` | `/api/media/s3/universal-cms/bestpractices/{slug}/{slug}.jpg` |

Some slugs may 404 on S3; UI should show broken image unless alternate exists in CMS map (empty in static mode).

## PGBC PDFs

| Code | S3 key (representative) |
| --- | --- |
| BCP 2021 | `resilience360/pgbc/All Codes/Building Code of Pakistan 2021/...pdf` |

**Native fix:** Capacitor uses `<object type="application/pdf">` instead of iframe.

## Portal sections (images)

Material Hubs / Disaster Dashboard images resolve via portal helpers to `/api/media/s3/universal-cms/portals/...` or `resilience360/disaster-dashboard/...`.

**Requires:** `window.__R360_API_BASE__` set before portal mount (`installPortalRuntimeBridge`).

## Device render checklist

- [ ] Material Hubs: hub carousel photos visible  
- [ ] Disaster Dashboard: hazard card images visible  
- [ ] Smart Construction: home/planner UI populated  
- [ ] Infra Models: hero image not SVG placeholder  
- [ ] Best Practices: thumbnail per practice  
- [ ] PGBC: PDF renders in viewer  
- [ ] Learn: video plays ≥10s, seek works  
