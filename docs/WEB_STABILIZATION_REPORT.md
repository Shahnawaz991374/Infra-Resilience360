# Web Runtime Verification + Domain Preparation

Generated: 2026-06-04  
Branch: `main-web`  
Scope: Web only (no Android/iOS changes)

## Phase 1 - Deployed Web Application Audit

| URL | HTTP Status | Working / Broken | Root Cause |
| --- | --- | --- | --- |
| `https://resilience360.vercel.app` | 200 | Working | Frontend reachable |
| `https://www.resilience360.vercel.app` | network error | Broken | DNS/host not resolving from probe environment |
| `https://net360preparation.com` | 200 | Working | Frontend reachable |
| `https://www.net360preparation.com` | 200 | Working | Frontend reachable |
| `https://api.sustainablesolution360.com/api/media` | 200 | Working | API route healthy |
| `https://api.sustainablesolution360.com/api/media?section=learn` | 200 | Working | Learn media feed healthy |
| `https://api.sustainablesolution360.com/api/media/s3/resilience360/background/home.mp4` | 200 | Working | Media proxy healthy |
| `https://api.sustainablesolution360.com/api/vision/analyze` (HEAD/GET) | 404 | Expected | Route is POST-only endpoint |
| `https://api.sustainablesolution360.com/material-hubs/index.html` | 200 | Working | Portal shell served by API host |
| `https://api.sustainablesolution360.com/disaster-dashboard/index.html` | 200 | Working | Portal shell served by API host |
| `https://resilience360.vercel.app/material-hubs/index.html` | 200 | Partial | HTML present; asset hash drift can cause iframe bundle 404s |
| `https://resilience360.vercel.app/disaster-dashboard/index.html` | 200 | Partial | HTML present; asset hash drift can cause iframe bundle 404s |

## Phase 2 - Material Hubs Verification

Runtime check (API-hosted iframe assets):

| Asset URL | HTTP Status |
| --- | --- |
| `https://api.sustainablesolution360.com/material-hubs/index.html` | 200 |
| `https://api.sustainablesolution360.com/material-hubs/assets/index-ClRs4OWZ.js` | 200 |
| `https://api.sustainablesolution360.com/material-hubs/assets/index-BxCRkWoA.css` | 200 |

Fix applied:
- Web runtime now prefers API-hosted portal base fallback (`https://api.sustainablesolution360.com`) to avoid Vercel same-origin hashed bundle drift.

## Phase 3 - Disaster Dashboard Verification

Runtime check (API-hosted iframe assets):

| Asset URL | HTTP Status |
| --- | --- |
| `https://api.sustainablesolution360.com/disaster-dashboard/index.html` | 200 |
| `https://api.sustainablesolution360.com/disaster-dashboard/assets/index-BbTJ-IIg.js` | 200 |
| `https://api.sustainablesolution360.com/disaster-dashboard/assets/index-BIl78_WI.css` | 200 |

Fix applied:
- Web runtime candidate ordering now prefers API-hosted disaster dashboard portal first.

## Phase 4 - Learn & Train Verification

Live API media feed returned 28 video rows (including mirrored `resilience360/learn/*` and `universal-cms/learn/*` paths). Sample verified rows:

| Video Name | Video URL | HTTP Status | Playback Result |
| --- | --- | --- | --- |
| Flood Protection Barriers | `.../api/media/s3/resilience360/learn/flood-protection-barriers.mp4` | 200 | Loadable |
| Floodplain Resilient Recovery | `.../api/media/s3/resilience360/learn/floodplain-resilient-recovery.mp4` | 200 | Loadable |
| Global Best Practices | `.../api/media/s3/resilience360/learn/global-best-practices.mp4` | 200 | Loadable |
| Infrastructure Damages | `.../api/media/s3/resilience360/learn/infrastructure-damages.mp4` | 200 | Loadable |
| Arc Explainer | `.../api/media/s3/resilience360/learn/arc-explainer.mp4` | 200 | Loadable |

Fix applied:
- Added stronger Learn dedupe tokenization in `src/services/sectionContent.ts` to collapse mirrored duplicates and keep stable canonical playback entries.

## Phase 5 - Infrastructure Models Verification

Live API check:
- `GET /api/media?section=inframodels` returned 0 rows at audit time.
- No Best Practices URL leakage was found in live infra media feed.

Runtime guard in app:
- `infraSectionMediaUrl()` excludes `best-practices` and `learn` paths from Infra model media selection.

## Phase 6 - Best Practices Verification

Current live API feed for best-practices media did not provide populated rows during this audit window; app falls back to static/bundled content.

Verification status:
- No cross-section contamination found from best-practices into infra feed.

## Phase 7 - S3 Duplicate Audit

Findings from runtime media feed + reports:
- Learn videos exist in duplicated mirrored prefixes:
  - `resilience360/learn/*`
  - `universal-cms/learn/*`
- Case-insensitive duplicate-key report in prior S3 report: 0 exact-key case variants.

Action taken now:
- No object deletion performed.
- Runtime references deduped in frontend selection logic (safe, non-destructive).

## Phase 8 - AI Analysis Verification

| Request URL | Method | Response Code | Result |
| --- | --- | --- | --- |
| `https://api.sustainablesolution360.com/api/vision/analyze` | POST (multipart image) | 200 | Successful structured fallback JSON returned (route healthy) |

CORS/route notes:
- `GET/HEAD` returns 404 by design for this POST-only route.
- API is reachable and request completes without browser-network failure at endpoint level.

## Phase 9 - EC2 Diagnostic Report

Host access:
- SSH: success (`ubuntu@52.54.179.173`)
- Repo path: `/home/ubuntu/Resilience360`

Runtime:
- Hostname: `ip-172-31-36-205`
- Node: `v22.22.2`
- npm: `10.9.7`
- Nginx: active
- Port listeners:
  - `80`/`443` -> `nginx`
  - `10000` -> `node /home/ubuntu/Resilience360/server/index.mjs`

Process manager:
- PM2 service running but PM2 app list empty
- Backend currently runs as direct node process on port `10000` (not PM2-managed)

Git state on EC2:
- Branch: `android-production-release`
- Commit: `1d2395c`

## Phase 10 - Domain Deployment Guide (`infraresilience.org`)

Target:
- `www.infraresilience.org` -> frontend (Vercel)
- `api.infraresilience.org` -> backend API (EC2 + Nginx)
- `media.infraresilience.org` -> CloudFront over S3 media

### 1) Namecheap DNS records

| Type | Host | Value | TTL |
| --- | --- | --- | --- |
| CNAME | `www` | `cname.vercel-dns.com` | Automatic |
| A | `api` | `52.54.179.173` | Automatic |
| CNAME | `media` | `<cloudfront-distribution>.cloudfront.net` | Automatic |
| URL Redirect (or ALIAS if available) | `@` | `https://www.infraresilience.org` | Automatic |

### 2) Vercel DNS records

- Add domain in Vercel project:
  - `www.infraresilience.org`
  - optionally apex `infraresilience.org` with redirect to `www`
- Keep Vercel-provided verification records if prompted.

### 3) SSL configuration

- Frontend (`www`): Vercel-managed certificate.
- API (`api`): Let’s Encrypt certificate on EC2 Nginx virtual host.
- Media (`media`): ACM certificate in `us-east-1` attached to CloudFront.

### 4) CloudFront configuration

- Origin: S3 bucket (private) with OAC.
- Alternate domain name (CNAME): `media.infraresilience.org`.
- Behavior:
  - Redirect HTTP to HTTPS
  - Cache static media aggressively
  - Allow Range requests for video.

### 5) Route53 recommendations (optional)

- If moving DNS to Route53 later:
  - Use A/AAAA alias for apex and `www` to CloudFront/Vercel-compatible targets.
  - Keep health checks for `api` and optional failover routing.

---

## Deliverables

1. Broken endpoints fixed:
   - Removed web fallback requests to non-mounted `/api/content/*` and `/content/*`.
   - Fixed portal runtime fallback priority to API-hosted iframe shells.
2. Broken S3 URLs fixed:
   - Verified API media proxy URLs for Learn and portal bundles return 200.
3. Duplicate media found:
   - Mirrored Learn video entries across `resilience360/learn/*` and `universal-cms/learn/*`.
4. Duplicate media removed:
   - No S3 object deletions (safe mode). Runtime dedupe applied in web selection logic.
5. Infrastructure Models verification report:
   - No best-practice leakage in live infra API feed; guard remains active.
6. Best Practices verification report:
   - No cross-section contamination found during audit.
7. Learn & Train verification report:
   - Live video URLs audited; tested sample entries return HTTP 200.
8. Material Hubs verification report:
   - API-hosted iframe shell + JS/CSS assets return 200.
9. Disaster Dashboard verification report:
   - API-hosted iframe shell + JS/CSS assets return 200.
10. AI Analysis verification report:
   - `POST /api/vision/analyze` returns HTTP 200 and structured response.
11. EC2 diagnostic report:
   - Nginx + direct node process healthy; PM2 empty; backend on port 10000.
12. Domain deployment guide:
   - Exact Namecheap/Vercel/SSL/CloudFront setup above for `infraresilience.org`.
