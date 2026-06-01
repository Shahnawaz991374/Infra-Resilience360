# Mobile Static Migration Audit (Phase 1)

Generated: 2026-06-01T15:33:30.855Z
Branch: android-static-reconcile
Repository: `D:\R360 final\Resilience360`

## Summary

- **Total media files scanned:** 600
- **Content + local (excl. dist artifacts):** 453
- **Total content media size:** 825.75 MB
- **S3 verified present:** 22
- **Missing from S3 (content candidates):** 397
- **Uploaded this run:** 0

## Methodology notes

- **Reference tracing** scans `src/`, `public/`, portals, `server/`, static JSON, and basename matches. The static platform often references **S3 keys/URLs in `src/data/static/*.json`**, not local `public/` paths — many legacy `public/` copies show **Used? = No** even though production uses S3.
- **S3 verification** uses AWS SDK `HeadObject` with **multiple key candidates** per file (`contentMediaLocalMap` rules). Only **22** locals matched an existing object; **397** had no matching key in `pak-population-data`.
- **Mobile builds** already run `mobile:prune-dist` (removes ~330 MB of portal/PGBC/disaster folders from Capacitor `dist/` before sync). See `docs/MEDIA_BUILD_VALIDATION.md`.
- **No files were deleted** in this audit.

## Classification legend

| Class | Meaning |
| --- | --- |
| Required local asset | Launcher icons, Android res, splash — keep local |
| Content media | Referenced content — should load from S3 via proxy |
| Unused media | No code reference found — review before removal |
| Build artifact | Under `dist/` — regenerate on build |

| Full Path | File Size | Media Type | Referenced By | Used? | Candidate For S3? | Candidate For Removal? |
| --- | --- | --- | --- | --- | --- | --- |
| public/app-background.png | 2.39 MB | image | — | No | Yes | Yes |
| public/app-background.webp | 126.5 KB | image | — | No | Yes | Yes |
| public/apple-touch-icon.svg | 348 B | image | — | No | No | No |
| public/assets/fallback.pdf | 247.6 KB | pdf | — | No | Yes | Yes |
| public/assets/for-disaster-dashboard/Cold wave/Image.png | 5.83 MB | image | — | No | Yes | Yes |
| public/assets/for-disaster-dashboard/Crop Fire/image.png | 6.03 MB | image | — | No | Yes | Yes |
| public/assets/for-disaster-dashboard/Earthquake/image.png | 5.28 MB | image | — | No | Yes | Yes |
| public/assets/for-disaster-dashboard/Flood/image.png | 5.58 MB | image | — | No | Yes | Yes |
| public/assets/for-disaster-dashboard/Heatwave/image.png | 5.79 MB | image | — | No | Yes | Yes |
| public/assets/for-disaster-dashboard/Landslide/image.png | 4.61 MB | image | — | No | Yes | Yes |
| public/assets/for-disaster-dashboard/Loadshedding/image.png | 5.16 MB | image | — | No | Yes | Yes |
| public/assets/for-disaster-dashboard/Smog/image.png | 6.02 MB | image | — | No | Yes | Yes |
| public/assets/for-disaster-dashboard/Storm Cyclone/image.png | 6.02 MB | image | — | No | Yes | Yes |
| public/assets/for-disaster-dashboard/Urban fire/image.png | 4.68 MB | image | — | No | Yes | Yes |
| public/assets/models/adobe-brick.pdf | 145.4 KB | pdf | — | No | Yes | Yes |
| public/assets/models/bamboo-frame-wattle-daub.pdf | 148.3 KB | pdf | — | No | Yes | Yes |
| public/assets/models/cement-bamboo.pdf | 244.8 KB | pdf | — | No | Yes | Yes |
| public/assets/models/confined-concrete.pdf | 152.6 KB | pdf | — | No | Yes | Yes |
| public/assets/models/earthbag.pdf | 151.4 KB | pdf | — | No | Yes | Yes |
| public/assets/models/Elevated Flood Resilient House Structure Updated.pdf | 243.0 KB | pdf | — | No | Yes | Yes |
| public/assets/models/elevated-flood.pdf | 243.0 KB | pdf | — | No | Yes | Yes |
| public/assets/models/floating-amphibious.pdf | 244.3 KB | pdf | — | No | Yes | Yes |
| public/assets/models/fly-ash.pdf | 152.8 KB | pdf | — | No | Yes | Yes |
| public/assets/models/geogrid.pdf | 150.1 KB | pdf | — | No | Yes | Yes |
| public/assets/models/light-gauge-steel.pdf | 145.0 KB | pdf | — | No | Yes | Yes |
| public/assets/models/loh-kaat-timber.pdf | 151.7 KB | pdf | — | No | Yes | Yes |
| public/assets/models/prefabricated.pdf | 146.6 KB | pdf | — | No | Yes | Yes |
| public/assets/models/raised-plinth.pdf | 247.6 KB | pdf | — | No | Yes | Yes |
| public/assets/models/rat-trap.pdf | 141.3 KB | pdf | — | No | Yes | Yes |
| public/assets/models/timber-frame-lath-plaster.pdf | 151.6 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/bamboo-frame-wattle-daub.pdf | 148.3 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/bamboo-frame-with-wattle-and-daub-updated.pdf | 148.3 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/bamboo-frame-with-wattle-and-daub.pdf | 148.3 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/cement-bamboo-frame-structure.pdf | 244.8 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/confined-concrete-block-masonry-structure.pdf | 152.6 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/earthbag-masonry-structure.pdf | 151.4 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/elevated-flood-resilient-house-structure.pdf | 243.0 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/floating-amphibious-structure.pdf | 244.3 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/flood-health-post.pdf | 206.8 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/fly-ash-masonry-structure.pdf | 152.8 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/fly-ash.pdf | 152.8 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/geogrid-reinforced-retaing-wall-structure.pdf | 150.1 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/geogrid-reinforced-retaining-wall-structure.pdf | 150.1 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/geogrid.pdf | 150.1 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/light-gauge-steel-house-structure.pdf | 145.0 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/light-gauge-steel.pdf | 145.0 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/loh-kaat-timber-house-structure.pdf | 151.7 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/loh-kaat.pdf | 151.7 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/pre-fabricated-house-structure.pdf | 146.6 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/raised-plinth-flood-resilient-house.pdf | 247.6 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/rat-trap-bond-masonry-structure.pdf | 141.3 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/reinforced-adobe-brick-structure.pdf | 145.4 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/timber-frame-lath-plaster.pdf | 151.6 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/timber-frame-with-lath-and-plaster.pdf | 151.6 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/timber-frame-with-lath-plaster.pdf | 151.6 KB | pdf | — | No | Yes | Yes |
| public/assets/pdfs/timber-frame.pdf | 151.6 KB | pdf | — | No | Yes | Yes |
| public/background-resilience.png | 2.39 MB | image | — | No | Yes | Yes |
| public/disaster-dashboard/assets/for disaster dashboard/Cold wave/Image.png | 5.83 MB | image | — | No | Yes | Yes |
| public/disaster-dashboard/assets/for disaster dashboard/Crop Fire/image.png | 6.03 MB | image | — | No | Yes | Yes |
| public/disaster-dashboard/assets/for disaster dashboard/Earthquake/image.png | 5.28 MB | image | — | No | Yes | Yes |
| public/disaster-dashboard/assets/for disaster dashboard/Flood/image.png | 5.58 MB | image | — | No | Yes | Yes |
| public/disaster-dashboard/assets/for disaster dashboard/Heatwave/image.png | 5.79 MB | image | — | No | Yes | Yes |
| public/disaster-dashboard/assets/for disaster dashboard/Landslide/image.png | 4.61 MB | image | — | No | Yes | Yes |
| public/disaster-dashboard/assets/for disaster dashboard/Loadshedding/image.png | 5.16 MB | image | — | No | Yes | Yes |
| public/disaster-dashboard/assets/for disaster dashboard/Smog/image.png | 6.02 MB | image | — | No | Yes | Yes |
| public/disaster-dashboard/assets/for disaster dashboard/Storm Cyclone/image.png | 6.02 MB | image | — | No | Yes | Yes |
| public/disaster-dashboard/assets/for disaster dashboard/Urban fire/image.png | 4.68 MB | image | — | No | Yes | Yes |
| public/disaster-dashboard/assets/images/disaster_dashboard_bg.png | 2.08 MB | image | — | No | Yes | Yes |
| public/icons/app-brand-icon.png | 329.4 KB | image | — | No | No | No |
| public/icons/icon-maskable.svg | 539 B | image | — | No | No | No |
| public/icons/icon.svg | 678 B | image | — | No | No | No |
| public/material-hubs/assets/graphs/ndma-logo.png | 61.3 KB | image | — | No | Yes | Yes |
| public/material-hubs/assets/graphs/pakistan-map.png | 722.6 KB | image | — | No | Yes | Yes |
| public/material-hubs/assets/guidance/bamboo-installation-guide.png | 5.16 MB | image | — | No | Yes | Yes |
| public/material-hubs/assets/guidance/cgi-sheet-roofing.png | 6.24 MB | image | — | No | Yes | Yes |
| public/material-hubs/assets/guidance/cotton-rope-tying-methods.png | 5.34 MB | image | — | No | Yes | Yes |
| public/material-hubs/assets/guidance/disaster-resilient-rope-tying-methods.png | 5.34 MB | image | — | No | Yes | Yes |
| public/material-hubs/assets/guidance/durable-wooden-plank-assembly-guide.png | 5.53 MB | image | — | No | Yes | Yes |
| public/material-hubs/assets/guidance/eps-panel-fitting-guide.png | 5.56 MB | image | — | No | Yes | Yes |
| public/material-hubs/assets/guidance/eps-panel-fitting.png | 5.56 MB | image | — | No | Yes | Yes |
| public/material-hubs/assets/guidance/pallet-handling-and-storage.png | 5.28 MB | image | — | No | Yes | Yes |
| public/material-hubs/assets/guidance/polythene-sheet-installation-guide.png | 5.77 MB | image | — | No | Yes | Yes |
| public/material-hubs/assets/guidance/polythene-sheet-usage.png | 5.77 MB | image | — | No | Yes | Yes |
| public/material-hubs/assets/guidance/steel-girder-placement-guide.png | 5.77 MB | image | — | No | Yes | Yes |
| public/material-hubs/assets/guidance/steel-girder-placement.png | 5.77 MB | image | — | No | Yes | Yes |
| public/material-hubs/assets/guidance/wooden-plank-assembly.png | 5.53 MB | image | — | No | Yes | Yes |
| public/material-hubs/assets/guidance/wooden-stick-chick-mat-application.png | 5.11 MB | image | — | No | Yes | Yes |
| public/material-hubs/assets/hubs/gilgit.jpg | 68.7 KB | image | — | No | Yes | Yes |
| public/material-hubs/assets/hubs/muzaffargarh.jpg | 49.2 KB | image | — | No | Yes | Yes |
| public/material-hubs/assets/hubs/sukkur.jpg | 49.0 KB | image | — | No | Yes | Yes |
| public/material-hubs/assets/images/material_hub_bg.png | 3.06 MB | image | — | No | Yes | Yes |
| public/material-hubs/assets/materials/bamboo.jpg | 119.9 KB | image | — | No | Yes | Yes |
| public/material-hubs/assets/materials/cgi-sheet.jpg | 196.3 KB | image | — | No | Yes | Yes |
| public/material-hubs/assets/materials/cotton-rope.jpg | 215.1 KB | image | — | No | Yes | Yes |
| public/material-hubs/assets/materials/eps-panel.jpg | 183.0 KB | image | — | No | Yes | Yes |
| public/material-hubs/assets/materials/pallet.jpg | 101.8 KB | image | — | No | Yes | Yes |
| public/material-hubs/assets/materials/polythene-sheet.jpg | 155.3 KB | image | — | No | Yes | Yes |
| public/material-hubs/assets/materials/steel-girder.jpg | 157.1 KB | image | — | No | Yes | Yes |
| public/material-hubs/assets/materials/wooden-plank.jpg | 195.0 KB | image | — | No | Yes | Yes |
| public/material-hubs/assets/materials/wooden-stick-chick-mat.jpg | 263.1 KB | image | — | No | Yes | Yes |
| public/material-hubs/Guidance images/Bamboo Installation Guide.png | 5.16 MB | image | — | No | Yes | Yes |
| public/material-hubs/Guidance images/CGI Sheet Roofing.png | 6.24 MB | image | — | No | Yes | Yes |
| public/material-hubs/Guidance images/Disaster-Resilient Rope Tying Methods.png | 5.34 MB | image | — | No | Yes | Yes |
| public/material-hubs/Guidance images/Durable Wooden Plank Assembly Guide.png | 5.53 MB | image | — | No | Yes | Yes |
| public/material-hubs/Guidance images/EPS Panel Fitting Guide.png | 5.56 MB | image | — | No | Yes | Yes |
| public/material-hubs/Guidance images/Pallet Handling and Storage.png | 5.28 MB | image | — | No | Yes | Yes |
| public/material-hubs/Guidance images/Polythene Sheet Installation Guide.png | 5.77 MB | image | — | No | Yes | Yes |
| public/material-hubs/Guidance images/Steel Girder Placement Guide.png | 5.77 MB | image | — | No | Yes | Yes |
| public/material-hubs/Guidance images/Wooden Stick Chick Mat Application.png | 5.11 MB | image | — | No | Yes | Yes |
| public/material-hubs/guidance-images/bamboo-installation-guide.png | 5.16 MB | image | — | No | Yes | Yes |
| public/material-hubs/guidance-images/cgi-sheet-roofing.png | 6.24 MB | image | — | No | Yes | Yes |
| public/material-hubs/guidance-images/cotton-rope-tying-methods.png | 5.34 MB | image | — | No | Yes | Yes |
| public/material-hubs/guidance-images/eps-panel-fitting.png | 5.56 MB | image | — | No | Yes | Yes |
| public/material-hubs/guidance-images/pallet-handling-and-storage.png | 5.28 MB | image | — | No | Yes | Yes |
| public/material-hubs/guidance-images/polythene-sheet-usage.png | 5.77 MB | image | — | No | Yes | Yes |
| public/material-hubs/guidance-images/steel-girder-placement.png | 5.77 MB | image | — | No | Yes | Yes |
| public/material-hubs/guidance-images/wooden-plank-assembly.png | 5.53 MB | image | — | No | Yes | Yes |
| public/material-hubs/guidance-images/wooden-stick-chick-mat-application.png | 5.11 MB | image | — | No | Yes | Yes |
| public/NDMA-logo.png | 61.3 KB | image | — | No | Yes | Yes |
| public/pgbc/All Codes/BCP-Energy-Provisions-2011/BCP-Energy-Provisions-2011.pdf | 15.17 MB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_10_Deep_Explanation.pdf | 660.7 KB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_11_Deep_Explanation.pdf | 655.7 KB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_1_Deep_Explanation.pdf | 628.8 KB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_2_Deep_Explanation.pdf | 636.1 KB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_3_Deep_Explanation.pdf | 653.5 KB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_4_Deep_Explanation.pdf | 665.9 KB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_5_Deep_Explanation.pdf | 691.8 KB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_6_Deep_Explanation.pdf | 657.0 KB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_7_Deep_Explanation.pdf | 675.2 KB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_8_Deep_Explanation.pdf | 676.3 KB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_9_Deep_Explanation.pdf | 665.3 KB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/Building Code of Pakistan 2007/Building Code of Pakistan 2007.pdf | 23.26 MB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/Building Code of Pakistan 2021/Building Code of Pakistan 2021.pdf | 13.14 MB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/Building-Code-of-Pakistan-Fire-Safety-Provisions-2016/Building-Code-of-Pakistan-Fire-Safety-Provisions-2016.pdf | 1.28 MB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/ecbc23/ecbc23.pdf | 9.15 MB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/Green Building Code of Pakistan 2023/Code Cover page.jpg | 47.6 KB | image | — | No | Yes | Yes |
| public/pgbc/All Codes/Green Building Code of Pakistan 2023/Green Building Code of Pakistan 2023.pdf | 4.48 MB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/Pakistan-Electric-Telecommunication-Safety-Code-PETSAC-2014/Pakistan-Electric-Telecommunication-Safety-Code-PETSAC-2014.pdf | 2.23 MB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/RWH-BCP-2023/11_RWHP-BCP-2023.docx Issued to Shahnawaz.pdf | 6.37 MB | pdf | — | No | Yes | Yes |
| public/pgbc/All Codes/standardization-of-building-codes-standards-and-specifications-for-low-cost-affordable-units-2021/standardization-of-building-codes-standards-and-specifications-for-low-cost-affordable-units-2021.pdf | 1.98 MB | pdf | — | No | Yes | Yes |
| public/pgbc/background image.png | 2.39 MB | image | — | No | Yes | Yes |
| public/pgbc/gov of pakistan logo.jpg | 73.9 KB | image | — | No | Yes | Yes |
| public/pgbc/NDMA Logo.png | 11.2 KB | image | — | No | Yes | Yes |
| public/resilience-background.png | 2.67 MB | image | — | No | Yes | Yes |
| public/retrofit-calculator/background.png | 2.53 MB | image | — | No | Yes | Yes |
| public/retrofit-calculator/retrofit-background.png | 2.53 MB | image | — | No | Yes | Yes |
| public/smart-construction/assets/images/smart_construction_bg.png | 2.66 MB | image | — | No | Yes | Yes |
| public/vite.svg | 1.5 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/amphibious-foundation-retrofit.jpg | 176.6 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/backflow-prevention-pump-sump.jpg | 197.4 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/base-isolation-for-critical-buildings.jpg | 194.0 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/bridge-approach-seismic-joint-retrofit.jpg | 175.4 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/buckling-restrained-braced-frame-retrofit.jpg | 174.8 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/critical-utility-elevation-protocol.jpg | 185.6 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/deployable-flood-barrier-gate-system.jpg | 201.4 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/embankment-toe-protection-drainage.jpg | 176.4 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/floating-emergency-utility-pods.jpg | 230.3 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/flood-compatible-ground-storey-strategy.jpg | 157.4 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/flood-resilient-school-compound-layout.jpg | 179.3 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/green-blue-sponge-streets.jpg | 189.9 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/lifeline-utility-seismic-restraint-package.jpg | 185.9 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/masonry-confinement-bands-upgrade.jpg | 196.0 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/masonry-infill-decoupling-retrofit.jpg | 215.9 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/non-structural-hazard-mitigation-package.jpg | 186.4 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/performance-based-retrofit-prioritization.jpg | 188.5 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/perimeter-detention-and-controlled-outflow.jpg | 178.4 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/raised-plinth-and-flood-resistant-envelope.jpg | 209.2 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/rocking-wall-post-tensioned-core-system.jpg | 170.3 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/roof-to-wall-anchorage-and-diaphragm-ties.jpg | 201.9 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/smart-pump-station-with-iot-gate-control.jpg | 200.9 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/soft-storey-rc-frame-strengthening.jpg | 175.4 KB | image | — | No | Yes | Yes |
| src/assets/best-practices/steel-damper-wall-retrofit.jpg | 164.4 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/bamboo-frame-wattle-daub.pdf | 148.3 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/bamboo-frame-with-wattle-and-daub-updated.pdf | 148.3 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/bamboo-frame-with-wattle-and-daub.pdf | 148.3 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/cement-bamboo-frame-structure.pdf | 244.8 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/confined-concrete-block-masonry-structure.pdf | 152.6 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/earthbag-masonry-structure.pdf | 151.4 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/elevated-flood-resilient-house-structure.pdf | 243.0 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/floating-amphibious-structure.pdf | 244.3 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/fly-ash-masonry-structure.pdf | 152.8 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/geogrid-reinforced-retaing-wall-structure.pdf | 150.1 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/geogrid-reinforced-retaining-wall-structure.pdf | 150.1 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/light-gauge-steel-house-structure.pdf | 145.0 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/loh-kaat-timber-house-structure.pdf | 151.7 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/pre-fabricated-house-structure.pdf | 146.6 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/raised-plinth-flood-resilient-house.pdf | 247.6 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/rat-trap-bond-masonry-structure.pdf | 141.3 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/reinforced-adobe-brick-structure.pdf | 145.4 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/timber-frame-lath-plaster.pdf | 151.6 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/timber-frame-with-lath-and-plaster.pdf | 151.6 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-board-pdfs/timber-frame-with-lath-plaster.pdf | 151.6 KB | pdf | — | No | Yes | Yes |
| src/assets/infra-model-boards/bamboo-frame-wattle-daub.png | 124.6 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/bamboo-frame-with-wattle-and-daub.png | 124.6 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/bridge-approach-resilience-pk.jpg | 196.0 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/cement-bamboo-frame-structure.png | 154.2 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/community-shelter-hub-pk.jpg | 248.0 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/confined-concrete-block-masonry-structure.png | 262.9 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/district-eoc-building-pk.jpg | 243.7 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/earthbag-masonry-structure.png | 234.1 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/elevated-flood-resilient-housing-cluster.png | 191.9 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/floating-amphibious-structure.png | 232.8 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/flood-health-post-pk.jpg | 203.4 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/flood-housing-cluster-pk.png | 191.9 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/flood-housing-cluster.png | 191.9 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/fly-ash-masonry-structure.png | 150.7 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/geogrid-reinforced-retaining-wall-structure.png | 258.3 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/lifeline-utility-corridor-pk.jpg | 190.2 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/light-gauge-steel-house-structure.png | 145.5 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/loh-kaat-timber-house-structure.png | 226.9 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/pre-fabricated-house-structure.png | 102.4 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/raised-plinth-flood-resilient-house.png | 195.7 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/rat-trap-bond-masonry-structure.png | 175.4 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/reinforced-adobe-brick-structure.png | 160.8 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/resilient-market-block-pk.jpg | 204.7 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/resilient-waterpoint-pk.jpg | 139.1 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/seismic-school-block-pk.jpg | 181.0 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/sponge-street-drainage-pk.jpg | 172.5 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/timber-frame-lath-plaster.png | 264.5 KB | image | — | No | Yes | Yes |
| src/assets/infra-model-boards/timber-frame-with-lath-and-plaster.png | 264.5 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/bamboo-frame-wattle-daub.png | 124.6 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/bamboo-frame-with-wattle-and-daub.png | 124.6 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/bridge-approach-resilience-pk.jpg | 196.0 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/cement-bamboo-frame-structure.png | 154.2 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/community-shelter-hub-pk.jpg | 248.0 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/confined-concrete-block-masonry-structure.png | 262.9 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/district-eoc-building-pk.jpg | 243.7 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/earthbag-masonry-structure.png | 234.1 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/elevated-flood-resilient-housing-cluster.png | 191.9 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/floating-amphibious-structure.png | 232.8 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/flood-health-post-pk.jpg | 203.4 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/flood-housing-cluster-pk.jpg | 168.4 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/flood-housing-cluster-pk.png | 191.9 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/flood-housing-cluster.png | 191.9 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/fly-ash-masonry-structure.png | 150.7 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/geogrid-reinforced-retaining-wall-structure.png | 258.3 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/lifeline-utility-corridor-pk.jpg | 190.2 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/light-gauge-steel-house-structure.png | 145.5 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/loh-kaat-timber-house-structure.png | 226.9 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/pre-fabricated-house-structure.png | 102.4 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/raised-plinth-flood-resilient-house.png | 195.7 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/rat-trap-bond-masonry-structure.png | 175.4 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/reinforced-adobe-brick-structure.png | 160.8 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/resilient-market-block-pk.jpg | 204.7 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/resilient-waterpoint-pk.jpg | 139.1 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/seismic-school-block-pk.jpg | 181.0 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/sponge-street-drainage-pk.jpg | 172.5 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/timber-frame-lath-plaster.png | 264.5 KB | image | — | No | Yes | Yes |
| src/assets/infra-models/timber-frame-with-lath-and-plaster.png | 264.5 KB | image | — | No | Yes | Yes |
| src/assets/react.svg | 4.0 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/app-background.png | 608.4 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/app-background.webp | 126.5 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/apple-touch-icon.svg | 348 B | image | — | No | No | No |
| android/app/src/main/assets/public/assets/fallback.pdf | 247.6 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/models/adobe-brick.pdf | 145.4 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/models/bamboo-frame-wattle-daub.pdf | 148.3 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/models/cement-bamboo.pdf | 244.8 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/models/confined-concrete.pdf | 152.6 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/models/earthbag.pdf | 151.4 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/models/Elevated Flood Resilient House Structure Updated.pdf | 243.0 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/models/elevated-flood.pdf | 243.0 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/models/floating-amphibious.pdf | 244.3 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/models/fly-ash.pdf | 152.8 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/models/geogrid.pdf | 150.1 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/models/light-gauge-steel.pdf | 145.0 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/models/loh-kaat-timber.pdf | 151.7 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/models/prefabricated.pdf | 146.6 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/models/raised-plinth.pdf | 247.6 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/models/rat-trap.pdf | 141.3 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/models/timber-frame-lath-plaster.pdf | 151.6 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/bamboo-frame-wattle-daub.pdf | 148.3 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/bamboo-frame-with-wattle-and-daub-updated.pdf | 148.3 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/bamboo-frame-with-wattle-and-daub.pdf | 148.3 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/cement-bamboo-frame-structure.pdf | 244.8 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/confined-concrete-block-masonry-structure.pdf | 152.6 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/earthbag-masonry-structure.pdf | 151.4 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/elevated-flood-resilient-house-structure.pdf | 243.0 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/floating-amphibious-structure.pdf | 244.3 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/flood-health-post.pdf | 206.8 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/fly-ash-masonry-structure.pdf | 152.8 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/fly-ash.pdf | 152.8 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/geogrid-reinforced-retaing-wall-structure.pdf | 150.1 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/geogrid-reinforced-retaining-wall-structure.pdf | 150.1 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/geogrid.pdf | 150.1 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/light-gauge-steel-house-structure.pdf | 145.0 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/light-gauge-steel.pdf | 145.0 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/loh-kaat-timber-house-structure.pdf | 151.7 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/loh-kaat.pdf | 151.7 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/pre-fabricated-house-structure.pdf | 146.6 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/raised-plinth-flood-resilient-house.pdf | 247.6 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/rat-trap-bond-masonry-structure.pdf | 141.3 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/reinforced-adobe-brick-structure.pdf | 145.4 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/timber-frame-lath-plaster.pdf | 151.6 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/timber-frame-with-lath-and-plaster.pdf | 151.6 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/timber-frame-with-lath-plaster.pdf | 151.6 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/assets/pdfs/timber-frame.pdf | 151.6 KB | pdf | — | No | Yes | Yes |
| android/app/src/main/assets/public/background-resilience.png | 608.4 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Cold wave/Image.png | 2.02 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Crop Fire/image.png | 1.98 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Earthquake/image.png | 1.77 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Flood/image.png | 1.83 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Heatwave/image.png | 1.68 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Landslide/image.png | 1.52 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Loadshedding/image.png | 1.51 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Smog/image.png | 1.86 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Storm Cyclone/image.png | 1.64 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Urban fire/image.png | 1.62 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/disaster-dashboard/assets/images/disaster_dashboard_bg.png | 498.5 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/icons/app-brand-icon.png | 329.4 KB | image | — | No | No | No |
| android/app/src/main/assets/public/icons/icon-maskable.svg | 539 B | image | — | No | No | No |
| android/app/src/main/assets/public/icons/icon.svg | 678 B | image | — | No | No | No |
| android/app/src/main/assets/public/material-hubs/assets/graphs/ndma-logo.png | 61.3 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/graphs/pakistan-map.png | 174.4 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/guidance/bamboo-installation-guide.png | 1.76 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/guidance/cgi-sheet-roofing.png | 2.07 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/guidance/cotton-rope-tying-methods.png | 1.27 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/guidance/disaster-resilient-rope-tying-methods.png | 1.27 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/guidance/durable-wooden-plank-assembly-guide.png | 1.65 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/guidance/eps-panel-fitting-guide.png | 1.64 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/guidance/eps-panel-fitting.png | 1.64 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/guidance/pallet-handling-and-storage.png | 1.56 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/guidance/polythene-sheet-installation-guide.png | 1.66 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/guidance/polythene-sheet-usage.png | 1.66 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/guidance/steel-girder-placement-guide.png | 1.91 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/guidance/steel-girder-placement.png | 1.91 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/guidance/wooden-plank-assembly.png | 1.65 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/guidance/wooden-stick-chick-mat-application.png | 1.34 MB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/hubs/gilgit.jpg | 68.7 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/hubs/muzaffargarh.jpg | 49.2 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/hubs/sukkur.jpg | 49.0 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/images/material_hub_bg.png | 722.3 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/materials/bamboo.jpg | 119.9 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/materials/cgi-sheet.jpg | 196.3 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/materials/cotton-rope.jpg | 215.1 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/materials/eps-panel.jpg | 183.0 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/materials/pallet.jpg | 101.8 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/materials/polythene-sheet.jpg | 155.3 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/materials/steel-girder.jpg | 157.1 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/materials/wooden-plank.jpg | 195.0 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/material-hubs/assets/materials/wooden-stick-chick-mat.jpg | 263.1 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/NDMA-logo.png | 61.3 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/pgbc/background image.png | 592.8 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/pgbc/gov of pakistan logo.jpg | 73.9 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/pgbc/NDMA Logo.png | 11.2 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/resilience-background.png | 714.4 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/retrofit-calculator/background.png | 700.8 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/retrofit-calculator/retrofit-background.png | 700.8 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/smart-construction/assets/images/smart_construction_bg.png | 612.0 KB | image | — | No | Yes | Yes |
| android/app/src/main/assets/public/vite.svg | 1.5 KB | image | — | No | Yes | Yes |
| android/app/src/main/res/drawable/splash.png | 3.9 KB | image | — | No | No | No |
| android/app/src/main/res/drawable-land-hdpi/splash.png | 7.5 KB | image | — | No | No | No |
| android/app/src/main/res/drawable-land-mdpi/splash.png | 3.9 KB | image | — | No | No | No |
| android/app/src/main/res/drawable-land-xhdpi/splash.png | 9.0 KB | image | — | No | No | No |
| android/app/src/main/res/drawable-land-xxhdpi/splash.png | 13.7 KB | image | — | No | No | No |
| android/app/src/main/res/drawable-land-xxxhdpi/splash.png | 17.3 KB | image | — | No | No | No |
| android/app/src/main/res/drawable-port-hdpi/splash.png | 7.7 KB | image | — | No | No | No |
| android/app/src/main/res/drawable-port-mdpi/splash.png | 4.0 KB | image | — | No | No | No |
| android/app/src/main/res/drawable-port-xhdpi/splash.png | 9.6 KB | image | — | No | No | No |
| android/app/src/main/res/drawable-port-xxhdpi/splash.png | 13.0 KB | image | — | No | No | No |
| android/app/src/main/res/drawable-port-xxxhdpi/splash.png | 17.1 KB | image | — | No | No | No |
| android/app/src/main/res/mipmap-hdpi/ic_launcher.png | 2.7 KB | image | — | No | No | No |
| android/app/src/main/res/mipmap-hdpi/ic_launcher_foreground.png | 3.4 KB | image | — | No | No | No |
| android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png | 4.2 KB | image | — | No | No | No |
| android/app/src/main/res/mipmap-mdpi/ic_launcher.png | 1.8 KB | image | — | No | No | No |
| android/app/src/main/res/mipmap-mdpi/ic_launcher_foreground.png | 2.1 KB | image | — | No | No | No |
| android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png | 2.7 KB | image | — | No | No | No |
| android/app/src/main/res/mipmap-xhdpi/ic_launcher.png | 3.9 KB | image | — | No | No | No |
| android/app/src/main/res/mipmap-xhdpi/ic_launcher_foreground.png | 4.9 KB | image | — | No | No | No |
| android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png | 6.4 KB | image | — | No | No | No |
| android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png | 6.5 KB | image | — | No | No | No |
| android/app/src/main/res/mipmap-xxhdpi/ic_launcher_foreground.png | 9.6 KB | image | — | No | No | No |
| android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png | 10.2 KB | image | — | No | No | No |
| android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png | 9.2 KB | image | — | No | No | No |
| android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png | 15.2 KB | image | — | No | No | No |
| android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png | 15.5 KB | image | — | No | No | No |
| Material Hub Digital Portal/Guidance images/Bamboo Installation Guide.png | 5.16 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/Guidance images/CGI Sheet Roofing.png | 6.24 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/Guidance images/Disaster-Resilient Rope Tying Methods.png | 5.34 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/Guidance images/Durable Wooden Plank Assembly Guide.png | 5.53 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/Guidance images/EPS Panel Fitting Guide.png | 5.56 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/Guidance images/Pallet Handling and Storage.png | 5.28 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/Guidance images/Polythene Sheet Installation Guide.png | 5.77 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/Guidance images/Steel Girder Placement Guide.png | 5.77 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/Guidance images/Wooden Stick Chick Mat Application.png | 5.11 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/graphs/ndma-logo.png | 61.3 KB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/graphs/pakistan-map.png | 722.6 KB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/guidance/bamboo-installation-guide.png | 5.16 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/guidance/cgi-sheet-roofing.png | 6.24 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/guidance/cotton-rope-tying-methods.png | 5.34 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/guidance/disaster-resilient-rope-tying-methods.png | 5.34 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/guidance/durable-wooden-plank-assembly-guide.png | 5.53 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/guidance/eps-panel-fitting-guide.png | 5.56 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/guidance/eps-panel-fitting.png | 5.56 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/guidance/pallet-handling-and-storage.png | 5.28 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/guidance/polythene-sheet-installation-guide.png | 5.77 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/guidance/polythene-sheet-usage.png | 5.77 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/guidance/steel-girder-placement-guide.png | 5.77 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/guidance/steel-girder-placement.png | 5.77 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/guidance/wooden-plank-assembly.png | 5.53 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/guidance/wooden-stick-chick-mat-application.png | 5.11 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/hubs/gilgit.jpg | 68.7 KB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/hubs/muzaffargarh.jpg | 49.2 KB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/hubs/sukkur.jpg | 49.0 KB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/images/material_hub_bg.png | 3.06 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/materials/bamboo.jpg | 119.9 KB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/materials/cgi-sheet.jpg | 196.3 KB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/materials/cotton-rope.jpg | 215.1 KB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/materials/eps-panel.jpg | 183.0 KB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/materials/pallet.jpg | 101.8 KB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/materials/polythene-sheet.jpg | 155.3 KB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/materials/steel-girder.jpg | 157.1 KB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/materials/wooden-plank.jpg | 195.0 KB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/assets/materials/wooden-stick-chick-mat.jpg | 263.1 KB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/Guidance images/Bamboo Installation Guide.png | 5.16 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/Guidance images/CGI Sheet Roofing.png | 6.24 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/Guidance images/Disaster-Resilient Rope Tying Methods.png | 5.34 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/Guidance images/Durable Wooden Plank Assembly Guide.png | 5.53 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/Guidance images/EPS Panel Fitting Guide.png | 5.56 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/Guidance images/Pallet Handling and Storage.png | 5.28 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/Guidance images/Polythene Sheet Installation Guide.png | 5.77 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/Guidance images/Steel Girder Placement Guide.png | 5.77 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/Guidance images/Wooden Stick Chick Mat Application.png | 5.11 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/guidance-images/bamboo-installation-guide.png | 5.16 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/guidance-images/cgi-sheet-roofing.png | 6.24 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/guidance-images/cotton-rope-tying-methods.png | 5.34 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/guidance-images/eps-panel-fitting.png | 5.56 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/guidance-images/pallet-handling-and-storage.png | 5.28 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/guidance-images/polythene-sheet-usage.png | 5.77 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/guidance-images/steel-girder-placement.png | 5.77 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/guidance-images/wooden-plank-assembly.png | 5.53 MB | image | — | No | Yes | Yes |
| Material Hub Digital Portal/public/guidance-images/wooden-stick-chick-mat-application.png | 5.11 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Cold wave/Image.png | 5.83 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Crop Fire/image.png | 6.03 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Earthquake/image.png | 5.28 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Flood/image.png | 5.58 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Heatwave/image.png | 5.79 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Landslide/image.png | 4.61 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Loadshedding/image.png | 5.16 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Smog/image.png | 6.02 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Storm Cyclone/image.png | 6.02 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Urban fire/image.png | 4.68 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/public/assets/images/disaster_dashboard_bg.png | 2.08 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/src/assets/images/disaster_dashboard_bg.png | 2.08 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/view guidance/Cold wave/Image.png | 5.83 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/view guidance/Crop Fire/image.png | 6.03 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/view guidance/Earthquake/image.png | 5.28 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/view guidance/Flood/image.png | 5.58 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/view guidance/Heatwave/image.png | 5.79 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/view guidance/Landslide/image.png | 4.61 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/view guidance/Loadshedding/image.png | 5.16 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/view guidance/Smog/image.png | 6.02 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/view guidance/Storm Cyclone/image.png | 6.02 MB | image | — | No | Yes | Yes |
| Disaster Dashboard UX Flow/view guidance/Urban fire/image.png | 4.68 MB | image | — | No | Yes | Yes |