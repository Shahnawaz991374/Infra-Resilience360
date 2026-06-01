# S3 Media Audit Report

Generated: 2026-06-01T10:26:37.403Z

Bucket: `pak-population-data` (eu-north-1)
API proxy: not configured (direct S3 HEAD only)

## Summary

- Keys audited: **31**
- Direct S3 OK: **21**
- Missing / error: **10**
- Case-insensitive duplicate keys: **0**

## Missing or broken keys

| Key | Status | Sources |
| --- | --- | --- |
| `resilience360/pgbc/All Codes/Green Building Code of Pakistan 2023/Green Building Code of Pakistan 2023.pdf` | 403 | contentMediaLocalMap.ts |
| `resilience360/background/home.jpg` | 403 | static/homepage.json, homepage-default |
| `resilience360/pgbc/All Codes/BCP-Energy-Provisions-2011/BCP-Energy-Provisions-2011.pdf` | 403 | contentMediaLocalMap.ts |
| `resilience360/background/home.mp4` | 403 | static/homepage.json, homepage-default |
| `resilience360/pgbc/All Codes/ecbc23/ecbc23.pdf` | 403 | contentMediaLocalMap.ts |
| `resilience360/pgbc/All Codes/Building Code of Pakistan 2007/Building Code of Pakistan 2007.pdf` | 403 | contentMediaLocalMap.ts |
| `resilience360/pgbc/All Codes/Building Code of Pakistan 2021/Building Code of Pakistan 2021.pdf` | 403 | contentMediaLocalMap.ts |
| `resilience360/pgbc/All Codes/Building-Code-of-Pakistan-Fire-Safety-Provisions-2016/Building-Code-of-Pakistan-Fire-Safety-Provisions-2016.pdf` | 403 | contentMediaLocalMap.ts |
| `resilience360/pgbc/All Codes/standardization-of-building-codes-standards-and-specifications-for-low-cost-affordable-units-2021/standardization-of-building-codes-standards-and-specifications-for-low-cost-affordable-units-2021.pdf` | 403 | contentMediaLocalMap.ts |
| `resilience360/pgbc/All Codes/Pakistan-Electric-Telecommunication-Safety-Code-PETSAC-2014/Pakistan-Electric-Telecommunication-Safety-Code-PETSAC-2014.pdf` | 403 | contentMediaLocalMap.ts |

## Verified OK (sample)

| Key | Content-Type |
| --- | --- |
| `universal-cms/portals/material-hubs/material-hubs-guidance-wooden-plank/durable-wooden-plank-assembly-guide.png` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-guidance-eps-panel/eps-panel-fitting-guide.png` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-guidance-pallet/pallet-handling-and-storage.png` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-guidance-bamboo-installation/bamboo-installation-guide.png` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-guidance-cgi-sheet-roofing/cgi-sheet-roofing.png` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-guidance-rope-tying/disaster-resilient-rope-tying-methods.png` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-guidance-steel-girder/steel-girder-placement-guide.png` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-guidance-chick-mat/wooden-stick-chick-mat-application.png` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-guidance-polythene-sheet/polythene-sheet-installation-guide.png` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-bamboo/bamboo.jpg` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-muzaffargarh/muzaffargarh.jpg` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-sukkur/sukkur.jpg` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-gilgit/gilgit.jpg` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-wooden-stick-chick-mat/wooden-stick-chick-mat.jpg` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-pallet/pallet.jpg` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-wooden-plank/wooden-plank.jpg` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-cotton-rope/cotton-rope.jpg` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-polythene-sheet/polythene-sheet.jpg` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-cgi-sheet/cgi-sheet.jpg` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-eps-panel/eps-panel.jpg` | binary/octet-stream |
| `universal-cms/portals/material-hubs/material-hubs-steel-girder/steel-girder.jpg` | binary/octet-stream |

## Notes

- This script performs read-only HTTP HEAD checks; it does not modify S3.
- Learn videos may be loaded at runtime via `GET /api/media?section=learn` when not listed in static JSON.
- Re-run after `node scripts/export-static-cms-content.mjs` with `MONGODB_URI` for production catalog sync.
