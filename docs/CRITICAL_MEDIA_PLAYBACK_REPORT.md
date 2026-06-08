# Critical Media Playback Report (Phase E)

Generated: 2026-06-01T18:57:13.100Z
API: `https://api.sustainablesolution360.com`

| Section | S3 key | In S3 | HEAD | HTTP | Range | MIME |
| --- | --- | --- | --- | --- | --- | --- |
| Homepage | resilience360/background/home.mp4 | No | FAIL | 0 | FAIL |  |
| Homepage | resilience360/background/home.jpg | No | FAIL | 0 | FAIL |  |
| Learn | learn-and-train/flood-barriers/video.mp4 | No | FAIL | 0 | FAIL |  |
| Learn | learn-and-train/monsoon-damages/video.mp4 | No | FAIL | 0 | FAIL |  |
| Disaster Dashboard | resilience360/disaster-dashboard/cold-wave/image.png | Yes | OK | 200 | OK | image/png |
| Disaster Dashboard | resilience360/disaster-dashboard/crop-fire/image.png | Yes | OK | 200 | OK | image/png |
| Disaster Dashboard | resilience360/disaster-dashboard/earthquake/image.png | Yes | OK | 200 | OK | image/png |
| Disaster Dashboard | resilience360/disaster-dashboard/flood/image.png | Yes | OK | 200 | OK | image/png |
| Disaster Dashboard | resilience360/disaster-dashboard/heatwave/image.png | Yes | OK | 200 | OK | image/png |
| Disaster Dashboard | resilience360/disaster-dashboard/landslide/image.png | Yes | OK | 200 | OK | image/png |
| Disaster Dashboard | resilience360/disaster-dashboard/load-shedding/image.png | Yes | OK | 200 | OK | image/png |
| Disaster Dashboard | resilience360/disaster-dashboard/smog/image.png | Yes | OK | 200 | OK | image/png |
| Disaster Dashboard | resilience360/disaster-dashboard/storm-cyclone/image.png | Yes | OK | 200 | OK | image/png |
| Disaster Dashboard | resilience360/disaster-dashboard/urban-fire/image.png | Yes | OK | 200 | OK | image/png |
| PGBC | resilience360/pgbc/All Codes/Building Code of Pakistan 2021/Building Code of Pakistan 2021.pdf | Yes | OK | 200 | OK | application/pdf |
| PGBC | resilience360/pgbc/All Codes/Green Building Code of Pakistan 2023/Green Building Code of Pakistan 2023.pdf | Yes | OK | 200 | OK | application/pdf |
| PGBC | resilience360/pgbc/All Codes/Building Code of Pakistan 2007/Building Code of Pakistan 2007.pdf | Yes | OK | 200 | OK | application/pdf |
| PGBC | resilience360/pgbc/All Codes/BCP-Energy-Provisions-2011/BCP-Energy-Provisions-2011.pdf | Yes | OK | 200 | OK | application/pdf |

## Success criteria

- All rows: S3 exists, HEAD 200, Range OK, correct MIME for type
- Disaster: lowercase kebab keys under `resilience360/disaster-dashboard/{slug}/`
- PGBC: exact `resilience360/pgbc/All Codes/...` paths used by `contentMediaResolver.js`