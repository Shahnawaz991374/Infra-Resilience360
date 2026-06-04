# S3 Media Verification Report (Phase 3)

Generated: 2026-06-01T15:33:30.869Z
Bucket: `s3://pak-population-data/`
Prefixes: `resilience360/`, `resilience360-static/`, `resilient-infra-models/`
Check method: AWS SDK HeadObject (private bucket; multiple key candidates per file)

## Summary

- Verified in S3: **22** / 453
- Missing (content candidates): **397**

| Local File | S3 Key | Exists In S3 | Check | Safe To Remove |
| --- | --- | --- | --- | --- |
| public/app-background.png | resilience360-static/migrated/app-background.png | No | sdk-missing-all-candidates | No |
| public/app-background.webp | resilience360-static/migrated/app-background.webp | No | sdk-missing-all-candidates | No |
| public/apple-touch-icon.svg | resilience360-static/migrated/apple-touch-icon.svg | No | sdk-missing-all-candidates | No |
| public/assets/fallback.pdf | resilience360-static/migrated/assets/fallback.pdf | No | sdk-missing-all-candidates | No |
| public/assets/for-disaster-dashboard/Cold wave/Image.png | resilience360/disaster-dashboard/cold-wave/image.png | Yes | sdk-head | No |
| public/assets/for-disaster-dashboard/Crop Fire/image.png | resilience360/disaster-dashboard/crop-fire/image.png | Yes | sdk-head | No |
| public/assets/for-disaster-dashboard/Earthquake/image.png | resilience360/disaster-dashboard/earthquake/image.png | No | sdk-missing-all-candidates | No |
| public/assets/for-disaster-dashboard/Flood/image.png | resilience360/disaster-dashboard/flood/image.png | No | sdk-missing-all-candidates | No |
| public/assets/for-disaster-dashboard/Heatwave/image.png | resilience360/disaster-dashboard/heatwave/image.png | No | sdk-missing-all-candidates | No |
| public/assets/for-disaster-dashboard/Landslide/image.png | resilience360/disaster-dashboard/landslide/image.png | No | sdk-missing-all-candidates | No |
| public/assets/for-disaster-dashboard/Loadshedding/image.png | resilience360/disaster-dashboard/loadshedding/image.png | No | sdk-missing-all-candidates | No |
| public/assets/for-disaster-dashboard/Smog/image.png | resilience360/disaster-dashboard/smog/image.png | No | sdk-missing-all-candidates | No |
| public/assets/for-disaster-dashboard/Storm Cyclone/image.png | resilience360/disaster-dashboard/storm-cyclone/image.png | Yes | sdk-head | No |
| public/assets/for-disaster-dashboard/Urban fire/image.png | resilience360/disaster-dashboard/urban-fire/image.png | Yes | sdk-head | No |
| public/assets/models/adobe-brick.pdf | resilient-infra-models/adobe-brick-pdf/model.pdf | No | sdk-missing-all-candidates | No |
| public/assets/models/bamboo-frame-wattle-daub.pdf | resilient-infra-models/bamboo-frame-wattle-daub-pdf/model.pdf | No | sdk-missing-all-candidates | No |
| public/assets/models/cement-bamboo.pdf | resilient-infra-models/cement-bamboo-pdf/model.pdf | No | sdk-missing-all-candidates | No |
| public/assets/models/confined-concrete.pdf | resilient-infra-models/confined-concrete-pdf/model.pdf | No | sdk-missing-all-candidates | No |
| public/assets/models/earthbag.pdf | resilient-infra-models/earthbag-pdf/model.pdf | No | sdk-missing-all-candidates | No |
| public/assets/models/Elevated Flood Resilient House Structure Updated.pdf | resilient-infra-models/elevated-flood-resilient-house-structure-updated-pdf/model.pdf | No | sdk-missing-all-candidates | No |
| public/assets/models/elevated-flood.pdf | resilient-infra-models/elevated-flood-pdf/model.pdf | No | sdk-missing-all-candidates | No |
| public/assets/models/floating-amphibious.pdf | resilient-infra-models/floating-amphibious-pdf/model.pdf | No | sdk-missing-all-candidates | No |
| public/assets/models/fly-ash.pdf | resilient-infra-models/fly-ash-pdf/model.pdf | No | sdk-missing-all-candidates | No |
| public/assets/models/geogrid.pdf | resilient-infra-models/geogrid-pdf/model.pdf | No | sdk-missing-all-candidates | No |
| public/assets/models/light-gauge-steel.pdf | resilient-infra-models/light-gauge-steel-pdf/model.pdf | No | sdk-missing-all-candidates | No |
| public/assets/models/loh-kaat-timber.pdf | resilient-infra-models/loh-kaat-timber-pdf/model.pdf | No | sdk-missing-all-candidates | No |
| public/assets/models/prefabricated.pdf | resilient-infra-models/prefabricated-pdf/model.pdf | No | sdk-missing-all-candidates | No |
| public/assets/models/raised-plinth.pdf | resilient-infra-models/raised-plinth-pdf/model.pdf | No | sdk-missing-all-candidates | No |
| public/assets/models/rat-trap.pdf | resilient-infra-models/rat-trap-pdf/model.pdf | No | sdk-missing-all-candidates | No |
| public/assets/models/timber-frame-lath-plaster.pdf | resilient-infra-models/timber-frame-lath-plaster-pdf/model.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/bamboo-frame-wattle-daub.pdf | resilience360/retrofit/bamboo-frame-wattle-daub.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/bamboo-frame-with-wattle-and-daub-updated.pdf | resilience360/retrofit/bamboo-frame-with-wattle-and-daub-updated.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/bamboo-frame-with-wattle-and-daub.pdf | resilience360/retrofit/bamboo-frame-with-wattle-and-daub.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/cement-bamboo-frame-structure.pdf | resilience360/retrofit/cement-bamboo-frame-structure.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/confined-concrete-block-masonry-structure.pdf | resilience360/retrofit/confined-concrete-block-masonry-structure.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/earthbag-masonry-structure.pdf | resilience360/retrofit/earthbag-masonry-structure.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/elevated-flood-resilient-house-structure.pdf | resilience360/retrofit/elevated-flood-resilient-house-structure.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/floating-amphibious-structure.pdf | resilience360/retrofit/floating-amphibious-structure.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/flood-health-post.pdf | resilience360/retrofit/flood-health-post.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/fly-ash-masonry-structure.pdf | resilience360/retrofit/fly-ash-masonry-structure.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/fly-ash.pdf | resilience360/retrofit/fly-ash.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/geogrid-reinforced-retaing-wall-structure.pdf | resilience360/retrofit/geogrid-reinforced-retaing-wall-structure.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/geogrid-reinforced-retaining-wall-structure.pdf | resilience360/retrofit/geogrid-reinforced-retaining-wall-structure.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/geogrid.pdf | resilience360/retrofit/geogrid.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/light-gauge-steel-house-structure.pdf | resilience360/retrofit/light-gauge-steel-house-structure.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/light-gauge-steel.pdf | resilience360/retrofit/light-gauge-steel.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/loh-kaat-timber-house-structure.pdf | resilience360/retrofit/loh-kaat-timber-house-structure.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/loh-kaat.pdf | resilience360/retrofit/loh-kaat.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/pre-fabricated-house-structure.pdf | resilience360/retrofit/pre-fabricated-house-structure.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/raised-plinth-flood-resilient-house.pdf | resilience360/retrofit/raised-plinth-flood-resilient-house.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/rat-trap-bond-masonry-structure.pdf | resilience360/retrofit/rat-trap-bond-masonry-structure.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/reinforced-adobe-brick-structure.pdf | resilience360/retrofit/reinforced-adobe-brick-structure.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/timber-frame-lath-plaster.pdf | resilience360/retrofit/timber-frame-lath-plaster.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/timber-frame-with-lath-and-plaster.pdf | resilience360/retrofit/timber-frame-with-lath-and-plaster.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/timber-frame-with-lath-plaster.pdf | resilience360/retrofit/timber-frame-with-lath-plaster.pdf | No | sdk-missing-all-candidates | No |
| public/assets/pdfs/timber-frame.pdf | resilience360/retrofit/timber-frame.pdf | No | sdk-missing-all-candidates | No |
| public/background-resilience.png | resilience360-static/migrated/background-resilience.png | No | sdk-missing-all-candidates | No |
| public/disaster-dashboard/assets/for disaster dashboard/Cold wave/Image.png | resilience360/disaster-dashboard/cold-wave/image.png | Yes | sdk-head | No |
| public/disaster-dashboard/assets/for disaster dashboard/Crop Fire/image.png | resilience360/disaster-dashboard/crop-fire/image.png | Yes | sdk-head | No |
| public/disaster-dashboard/assets/for disaster dashboard/Earthquake/image.png | resilience360/disaster-dashboard/earthquake/image.png | No | sdk-missing-all-candidates | No |
| public/disaster-dashboard/assets/for disaster dashboard/Flood/image.png | resilience360/disaster-dashboard/flood/image.png | No | sdk-missing-all-candidates | No |
| public/disaster-dashboard/assets/for disaster dashboard/Heatwave/image.png | resilience360/disaster-dashboard/heatwave/image.png | No | sdk-missing-all-candidates | No |
| public/disaster-dashboard/assets/for disaster dashboard/Landslide/image.png | resilience360/disaster-dashboard/landslide/image.png | No | sdk-missing-all-candidates | No |
| public/disaster-dashboard/assets/for disaster dashboard/Loadshedding/image.png | resilience360/disaster-dashboard/loadshedding/image.png | No | sdk-missing-all-candidates | No |
| public/disaster-dashboard/assets/for disaster dashboard/Smog/image.png | resilience360/disaster-dashboard/smog/image.png | No | sdk-missing-all-candidates | No |
| public/disaster-dashboard/assets/for disaster dashboard/Storm Cyclone/image.png | resilience360/disaster-dashboard/storm-cyclone/image.png | Yes | sdk-head | No |
| public/disaster-dashboard/assets/for disaster dashboard/Urban fire/image.png | resilience360/disaster-dashboard/urban-fire/image.png | Yes | sdk-head | No |
| public/disaster-dashboard/assets/images/disaster_dashboard_bg.png | resilience360-static/migrated/disaster-dashboard/assets/images/disaster_dashboard_bg.png | No | sdk-missing-all-candidates | No |
| public/icons/app-brand-icon.png | resilience360-static/migrated/icons/app-brand-icon.png | No | sdk-missing-all-candidates | No |
| public/icons/icon-maskable.svg | resilience360-static/migrated/icons/icon-maskable.svg | No | sdk-missing-all-candidates | No |
| public/icons/icon.svg | resilience360-static/migrated/icons/icon.svg | No | sdk-missing-all-candidates | No |
| public/material-hubs/assets/graphs/ndma-logo.png | resilience360-static/migrated/material-hubs/assets/graphs/ndma-logo.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/assets/graphs/pakistan-map.png | resilience360-static/migrated/material-hubs/assets/graphs/pakistan-map.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/assets/guidance/bamboo-installation-guide.png | resilience360-static/portals/material-hubs/material-hubs-guidance-bamboo-installation-guide/bamboo-installation-guide.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/assets/guidance/cgi-sheet-roofing.png | resilience360-static/portals/material-hubs/material-hubs-guidance-cgi-sheet-roofing/cgi-sheet-roofing.png | Yes | sdk-head | No |
| public/material-hubs/assets/guidance/cotton-rope-tying-methods.png | resilience360-static/portals/material-hubs/material-hubs-guidance-cotton-rope-tying-methods/cotton-rope-tying-methods.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/assets/guidance/disaster-resilient-rope-tying-methods.png | resilience360-static/portals/material-hubs/material-hubs-guidance-disaster-resilient-rope-tying-methods/disaster-resilient-rope-tying-methods.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/assets/guidance/durable-wooden-plank-assembly-guide.png | resilience360-static/portals/material-hubs/material-hubs-guidance-durable-wooden-plank-assembly-guide/durable-wooden-plank-assembly-guide.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/assets/guidance/eps-panel-fitting-guide.png | resilience360-static/portals/material-hubs/material-hubs-guidance-eps-panel-fitting-guide/eps-panel-fitting-guide.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/assets/guidance/eps-panel-fitting.png | resilience360-static/portals/material-hubs/material-hubs-guidance-eps-panel-fitting/eps-panel-fitting.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/assets/guidance/pallet-handling-and-storage.png | resilience360-static/portals/material-hubs/material-hubs-guidance-pallet-handling-and-storage/pallet-handling-and-storage.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/assets/guidance/polythene-sheet-installation-guide.png | resilience360-static/portals/material-hubs/material-hubs-guidance-polythene-sheet-installation-guide/polythene-sheet-installation-guide.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/assets/guidance/polythene-sheet-usage.png | resilience360-static/portals/material-hubs/material-hubs-guidance-polythene-sheet-usage/polythene-sheet-usage.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/assets/guidance/steel-girder-placement-guide.png | resilience360-static/portals/material-hubs/material-hubs-guidance-steel-girder-placement-guide/steel-girder-placement-guide.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/assets/guidance/steel-girder-placement.png | resilience360-static/portals/material-hubs/material-hubs-guidance-steel-girder-placement/steel-girder-placement.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/assets/guidance/wooden-plank-assembly.png | resilience360-static/portals/material-hubs/material-hubs-guidance-wooden-plank-assembly/wooden-plank-assembly.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/assets/guidance/wooden-stick-chick-mat-application.png | resilience360-static/portals/material-hubs/material-hubs-guidance-wooden-stick-chick-mat-application/wooden-stick-chick-mat-application.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/assets/hubs/gilgit.jpg | resilience360-static/portals/material-hubs/material-hubs-gilgit/gilgit.jpg | Yes | sdk-head | No |
| public/material-hubs/assets/hubs/muzaffargarh.jpg | resilience360-static/portals/material-hubs/material-hubs-muzaffargarh/muzaffargarh.jpg | Yes | sdk-head | No |
| public/material-hubs/assets/hubs/sukkur.jpg | resilience360-static/portals/material-hubs/material-hubs-sukkur/sukkur.jpg | Yes | sdk-head | No |
| public/material-hubs/assets/images/material_hub_bg.png | resilience360-static/migrated/material-hubs/assets/images/material_hub_bg.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/assets/materials/bamboo.jpg | resilience360-static/portals/material-hubs/material-hubs-bamboo/bamboo.jpg | Yes | sdk-head | No |
| public/material-hubs/assets/materials/cgi-sheet.jpg | resilience360-static/portals/material-hubs/material-hubs-cgi-sheet/cgi-sheet.jpg | Yes | sdk-head | No |
| public/material-hubs/assets/materials/cotton-rope.jpg | resilience360-static/portals/material-hubs/material-hubs-cotton-rope/cotton-rope.jpg | Yes | sdk-head | No |
| public/material-hubs/assets/materials/eps-panel.jpg | resilience360-static/portals/material-hubs/material-hubs-eps-panel/eps-panel.jpg | Yes | sdk-head | No |
| public/material-hubs/assets/materials/pallet.jpg | resilience360-static/portals/material-hubs/material-hubs-pallet/pallet.jpg | Yes | sdk-head | No |
| public/material-hubs/assets/materials/polythene-sheet.jpg | resilience360-static/portals/material-hubs/material-hubs-polythene-sheet/polythene-sheet.jpg | Yes | sdk-head | No |
| public/material-hubs/assets/materials/steel-girder.jpg | resilience360-static/portals/material-hubs/material-hubs-steel-girder/steel-girder.jpg | Yes | sdk-head | No |
| public/material-hubs/assets/materials/wooden-plank.jpg | resilience360-static/portals/material-hubs/material-hubs-wooden-plank/wooden-plank.jpg | Yes | sdk-head | No |
| public/material-hubs/assets/materials/wooden-stick-chick-mat.jpg | resilience360-static/portals/material-hubs/material-hubs-wooden-stick-chick-mat/wooden-stick-chick-mat.jpg | Yes | sdk-head | No |
| public/material-hubs/Guidance images/Bamboo Installation Guide.png | resilience360-static/portals/material-hubs/material-hubs-guidance-bamboo-installation-guide/Bamboo Installation Guide.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/Guidance images/CGI Sheet Roofing.png | resilience360-static/portals/material-hubs/material-hubs-guidance-cgi-sheet-roofing/CGI Sheet Roofing.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/Guidance images/Disaster-Resilient Rope Tying Methods.png | resilience360-static/portals/material-hubs/material-hubs-guidance-disaster-resilient-rope-tying-methods/Disaster-Resilient Rope Tying Methods.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/Guidance images/Durable Wooden Plank Assembly Guide.png | resilience360-static/portals/material-hubs/material-hubs-guidance-durable-wooden-plank-assembly-guide/Durable Wooden Plank Assembly Guide.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/Guidance images/EPS Panel Fitting Guide.png | resilience360-static/portals/material-hubs/material-hubs-guidance-eps-panel-fitting-guide/EPS Panel Fitting Guide.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/Guidance images/Pallet Handling and Storage.png | resilience360-static/portals/material-hubs/material-hubs-guidance-pallet-handling-and-storage/Pallet Handling and Storage.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/Guidance images/Polythene Sheet Installation Guide.png | resilience360-static/portals/material-hubs/material-hubs-guidance-polythene-sheet-installation-guide/Polythene Sheet Installation Guide.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/Guidance images/Steel Girder Placement Guide.png | resilience360-static/portals/material-hubs/material-hubs-guidance-steel-girder-placement-guide/Steel Girder Placement Guide.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/Guidance images/Wooden Stick Chick Mat Application.png | resilience360-static/portals/material-hubs/material-hubs-guidance-wooden-stick-chick-mat-application/Wooden Stick Chick Mat Application.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/guidance-images/bamboo-installation-guide.png | resilience360-static/portals/material-hubs/material-hubs-guidance-bamboo-installation-guide/bamboo-installation-guide.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/guidance-images/cgi-sheet-roofing.png | resilience360-static/portals/material-hubs/material-hubs-guidance-cgi-sheet-roofing/cgi-sheet-roofing.png | Yes | sdk-head | No |
| public/material-hubs/guidance-images/cotton-rope-tying-methods.png | resilience360-static/portals/material-hubs/material-hubs-guidance-cotton-rope-tying-methods/cotton-rope-tying-methods.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/guidance-images/eps-panel-fitting.png | resilience360-static/portals/material-hubs/material-hubs-guidance-eps-panel-fitting/eps-panel-fitting.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/guidance-images/pallet-handling-and-storage.png | resilience360-static/portals/material-hubs/material-hubs-guidance-pallet-handling-and-storage/pallet-handling-and-storage.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/guidance-images/polythene-sheet-usage.png | resilience360-static/portals/material-hubs/material-hubs-guidance-polythene-sheet-usage/polythene-sheet-usage.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/guidance-images/steel-girder-placement.png | resilience360-static/portals/material-hubs/material-hubs-guidance-steel-girder-placement/steel-girder-placement.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/guidance-images/wooden-plank-assembly.png | resilience360-static/portals/material-hubs/material-hubs-guidance-wooden-plank-assembly/wooden-plank-assembly.png | No | sdk-missing-all-candidates | No |
| public/material-hubs/guidance-images/wooden-stick-chick-mat-application.png | resilience360-static/portals/material-hubs/material-hubs-guidance-wooden-stick-chick-mat-application/wooden-stick-chick-mat-application.png | No | sdk-missing-all-candidates | No |
| public/NDMA-logo.png | resilience360-static/migrated/NDMA-logo.png | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/BCP-Energy-Provisions-2011/BCP-Energy-Provisions-2011.pdf | resilience360/pgbc/All Codes/BCP-Energy-Provisions-2011/BCP-Energy-Provisions-2011.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_10_Deep_Explanation.pdf | resilience360/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_10_Deep_Explanation.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_11_Deep_Explanation.pdf | resilience360/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_11_Deep_Explanation.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_1_Deep_Explanation.pdf | resilience360/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_1_Deep_Explanation.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_2_Deep_Explanation.pdf | resilience360/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_2_Deep_Explanation.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_3_Deep_Explanation.pdf | resilience360/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_3_Deep_Explanation.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_4_Deep_Explanation.pdf | resilience360/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_4_Deep_Explanation.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_5_Deep_Explanation.pdf | resilience360/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_5_Deep_Explanation.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_6_Deep_Explanation.pdf | resilience360/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_6_Deep_Explanation.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_7_Deep_Explanation.pdf | resilience360/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_7_Deep_Explanation.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_8_Deep_Explanation.pdf | resilience360/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_8_Deep_Explanation.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_9_Deep_Explanation.pdf | resilience360/pgbc/All Codes/Building Code of Pakistan 2007/BCP_2007_Chapter_9_Deep_Explanation.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/Building Code of Pakistan 2007/Building Code of Pakistan 2007.pdf | resilience360/pgbc/All Codes/Building Code of Pakistan 2007/Building Code of Pakistan 2007.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/Building Code of Pakistan 2021/Building Code of Pakistan 2021.pdf | resilience360/pgbc/All Codes/Building Code of Pakistan 2021/Building Code of Pakistan 2021.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/Building-Code-of-Pakistan-Fire-Safety-Provisions-2016/Building-Code-of-Pakistan-Fire-Safety-Provisions-2016.pdf | resilience360/pgbc/All Codes/Building-Code-of-Pakistan-Fire-Safety-Provisions-2016/Building-Code-of-Pakistan-Fire-Safety-Provisions-2016.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/ecbc23/ecbc23.pdf | resilience360/pgbc/All Codes/ecbc23/ecbc23.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/Green Building Code of Pakistan 2023/Code Cover page.jpg | resilience360-static/migrated/pgbc/All Codes/Green Building Code of Pakistan 2023/Code Cover page.jpg | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/Green Building Code of Pakistan 2023/Green Building Code of Pakistan 2023.pdf | resilience360/pgbc/All Codes/Green Building Code of Pakistan 2023/Green Building Code of Pakistan 2023.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/Pakistan-Electric-Telecommunication-Safety-Code-PETSAC-2014/Pakistan-Electric-Telecommunication-Safety-Code-PETSAC-2014.pdf | resilience360/pgbc/All Codes/Pakistan-Electric-Telecommunication-Safety-Code-PETSAC-2014/Pakistan-Electric-Telecommunication-Safety-Code-PETSAC-2014.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/RWH-BCP-2023/11_RWHP-BCP-2023.docx Issued to Shahnawaz.pdf | resilience360/pgbc/All Codes/RWH-BCP-2023/11_RWHP-BCP-2023.docx Issued to Shahnawaz.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/All Codes/standardization-of-building-codes-standards-and-specifications-for-low-cost-affordable-units-2021/standardization-of-building-codes-standards-and-specifications-for-low-cost-affordable-units-2021.pdf | resilience360/pgbc/All Codes/standardization-of-building-codes-standards-and-specifications-for-low-cost-affordable-units-2021/standardization-of-building-codes-standards-and-specifications-for-low-cost-affordable-units-2021.pdf | No | sdk-missing-all-candidates | No |
| public/pgbc/background image.png | resilience360-static/migrated/pgbc/background image.png | No | sdk-missing-all-candidates | No |
| public/pgbc/gov of pakistan logo.jpg | resilience360-static/migrated/pgbc/gov of pakistan logo.jpg | No | sdk-missing-all-candidates | No |
| public/pgbc/NDMA Logo.png | resilience360-static/migrated/pgbc/NDMA Logo.png | No | sdk-missing-all-candidates | No |
| public/resilience-background.png | resilience360-static/migrated/resilience-background.png | No | sdk-missing-all-candidates | No |
| public/retrofit-calculator/background.png | resilience360-static/migrated/retrofit-calculator/background.png | No | sdk-missing-all-candidates | No |
| public/retrofit-calculator/retrofit-background.png | resilience360-static/migrated/retrofit-calculator/retrofit-background.png | No | sdk-missing-all-candidates | No |
| public/smart-construction/assets/images/smart_construction_bg.png | resilience360-static/migrated/smart-construction/assets/images/smart_construction_bg.png | No | sdk-missing-all-candidates | No |
| public/vite.svg | resilience360-static/migrated/vite.svg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/amphibious-foundation-retrofit.jpg | resilience360/assets/best-practices/amphibious-foundation-retrofit.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/backflow-prevention-pump-sump.jpg | resilience360/assets/best-practices/backflow-prevention-pump-sump.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/base-isolation-for-critical-buildings.jpg | resilience360/assets/best-practices/base-isolation-for-critical-buildings.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/bridge-approach-seismic-joint-retrofit.jpg | resilience360/assets/best-practices/bridge-approach-seismic-joint-retrofit.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/buckling-restrained-braced-frame-retrofit.jpg | resilience360/assets/best-practices/buckling-restrained-braced-frame-retrofit.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/critical-utility-elevation-protocol.jpg | resilience360/assets/best-practices/critical-utility-elevation-protocol.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/deployable-flood-barrier-gate-system.jpg | resilience360/assets/best-practices/deployable-flood-barrier-gate-system.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/embankment-toe-protection-drainage.jpg | resilience360/assets/best-practices/embankment-toe-protection-drainage.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/floating-emergency-utility-pods.jpg | resilience360/assets/best-practices/floating-emergency-utility-pods.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/flood-compatible-ground-storey-strategy.jpg | resilience360/assets/best-practices/flood-compatible-ground-storey-strategy.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/flood-resilient-school-compound-layout.jpg | resilience360/assets/best-practices/flood-resilient-school-compound-layout.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/green-blue-sponge-streets.jpg | resilience360/assets/best-practices/green-blue-sponge-streets.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/lifeline-utility-seismic-restraint-package.jpg | resilience360/assets/best-practices/lifeline-utility-seismic-restraint-package.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/masonry-confinement-bands-upgrade.jpg | resilience360/assets/best-practices/masonry-confinement-bands-upgrade.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/masonry-infill-decoupling-retrofit.jpg | resilience360/assets/best-practices/masonry-infill-decoupling-retrofit.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/non-structural-hazard-mitigation-package.jpg | resilience360/assets/best-practices/non-structural-hazard-mitigation-package.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/performance-based-retrofit-prioritization.jpg | resilience360/assets/best-practices/performance-based-retrofit-prioritization.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/perimeter-detention-and-controlled-outflow.jpg | resilience360/assets/best-practices/perimeter-detention-and-controlled-outflow.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/raised-plinth-and-flood-resistant-envelope.jpg | resilience360/assets/best-practices/raised-plinth-and-flood-resistant-envelope.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/rocking-wall-post-tensioned-core-system.jpg | resilience360/assets/best-practices/rocking-wall-post-tensioned-core-system.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/roof-to-wall-anchorage-and-diaphragm-ties.jpg | resilience360/assets/best-practices/roof-to-wall-anchorage-and-diaphragm-ties.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/smart-pump-station-with-iot-gate-control.jpg | resilience360/assets/best-practices/smart-pump-station-with-iot-gate-control.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/soft-storey-rc-frame-strengthening.jpg | resilience360/assets/best-practices/soft-storey-rc-frame-strengthening.jpg | No | sdk-missing-all-candidates | No |
| src/assets/best-practices/steel-damper-wall-retrofit.jpg | resilience360/assets/best-practices/steel-damper-wall-retrofit.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/bamboo-frame-wattle-daub.pdf | resilience360/assets/infra-model-board-pdfs/bamboo-frame-wattle-daub.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/bamboo-frame-with-wattle-and-daub-updated.pdf | resilience360/assets/infra-model-board-pdfs/bamboo-frame-with-wattle-and-daub-updated.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/bamboo-frame-with-wattle-and-daub.pdf | resilience360/assets/infra-model-board-pdfs/bamboo-frame-with-wattle-and-daub.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/cement-bamboo-frame-structure.pdf | resilience360/assets/infra-model-board-pdfs/cement-bamboo-frame-structure.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/confined-concrete-block-masonry-structure.pdf | resilience360/assets/infra-model-board-pdfs/confined-concrete-block-masonry-structure.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/earthbag-masonry-structure.pdf | resilience360/assets/infra-model-board-pdfs/earthbag-masonry-structure.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/elevated-flood-resilient-house-structure.pdf | resilience360/assets/infra-model-board-pdfs/elevated-flood-resilient-house-structure.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/floating-amphibious-structure.pdf | resilience360/assets/infra-model-board-pdfs/floating-amphibious-structure.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/fly-ash-masonry-structure.pdf | resilience360/assets/infra-model-board-pdfs/fly-ash-masonry-structure.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/geogrid-reinforced-retaing-wall-structure.pdf | resilience360/assets/infra-model-board-pdfs/geogrid-reinforced-retaing-wall-structure.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/geogrid-reinforced-retaining-wall-structure.pdf | resilience360/assets/infra-model-board-pdfs/geogrid-reinforced-retaining-wall-structure.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/light-gauge-steel-house-structure.pdf | resilience360/assets/infra-model-board-pdfs/light-gauge-steel-house-structure.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/loh-kaat-timber-house-structure.pdf | resilience360/assets/infra-model-board-pdfs/loh-kaat-timber-house-structure.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/pre-fabricated-house-structure.pdf | resilience360/assets/infra-model-board-pdfs/pre-fabricated-house-structure.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/raised-plinth-flood-resilient-house.pdf | resilience360/assets/infra-model-board-pdfs/raised-plinth-flood-resilient-house.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/rat-trap-bond-masonry-structure.pdf | resilience360/assets/infra-model-board-pdfs/rat-trap-bond-masonry-structure.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/reinforced-adobe-brick-structure.pdf | resilience360/assets/infra-model-board-pdfs/reinforced-adobe-brick-structure.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/timber-frame-lath-plaster.pdf | resilience360/assets/infra-model-board-pdfs/timber-frame-lath-plaster.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/timber-frame-with-lath-and-plaster.pdf | resilience360/assets/infra-model-board-pdfs/timber-frame-with-lath-and-plaster.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-board-pdfs/timber-frame-with-lath-plaster.pdf | resilience360/assets/infra-model-board-pdfs/timber-frame-with-lath-plaster.pdf | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/bamboo-frame-wattle-daub.png | resilience360/assets/infra-model-boards/bamboo-frame-wattle-daub.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/bamboo-frame-with-wattle-and-daub.png | resilience360/assets/infra-model-boards/bamboo-frame-with-wattle-and-daub.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/bridge-approach-resilience-pk.jpg | resilience360/assets/infra-model-boards/bridge-approach-resilience-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/cement-bamboo-frame-structure.png | resilience360/assets/infra-model-boards/cement-bamboo-frame-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/community-shelter-hub-pk.jpg | resilience360/assets/infra-model-boards/community-shelter-hub-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/confined-concrete-block-masonry-structure.png | resilience360/assets/infra-model-boards/confined-concrete-block-masonry-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/district-eoc-building-pk.jpg | resilience360/assets/infra-model-boards/district-eoc-building-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/earthbag-masonry-structure.png | resilience360/assets/infra-model-boards/earthbag-masonry-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/elevated-flood-resilient-housing-cluster.png | resilience360/assets/infra-model-boards/elevated-flood-resilient-housing-cluster.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/floating-amphibious-structure.png | resilience360/assets/infra-model-boards/floating-amphibious-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/flood-health-post-pk.jpg | resilience360/assets/infra-model-boards/flood-health-post-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/flood-housing-cluster-pk.png | resilience360/assets/infra-model-boards/flood-housing-cluster-pk.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/flood-housing-cluster.png | resilience360/assets/infra-model-boards/flood-housing-cluster.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/fly-ash-masonry-structure.png | resilience360/assets/infra-model-boards/fly-ash-masonry-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/geogrid-reinforced-retaining-wall-structure.png | resilience360/assets/infra-model-boards/geogrid-reinforced-retaining-wall-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/lifeline-utility-corridor-pk.jpg | resilience360/assets/infra-model-boards/lifeline-utility-corridor-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/light-gauge-steel-house-structure.png | resilience360/assets/infra-model-boards/light-gauge-steel-house-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/loh-kaat-timber-house-structure.png | resilience360/assets/infra-model-boards/loh-kaat-timber-house-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/pre-fabricated-house-structure.png | resilience360/assets/infra-model-boards/pre-fabricated-house-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/raised-plinth-flood-resilient-house.png | resilience360/assets/infra-model-boards/raised-plinth-flood-resilient-house.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/rat-trap-bond-masonry-structure.png | resilience360/assets/infra-model-boards/rat-trap-bond-masonry-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/reinforced-adobe-brick-structure.png | resilience360/assets/infra-model-boards/reinforced-adobe-brick-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/resilient-market-block-pk.jpg | resilience360/assets/infra-model-boards/resilient-market-block-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/resilient-waterpoint-pk.jpg | resilience360/assets/infra-model-boards/resilient-waterpoint-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/seismic-school-block-pk.jpg | resilience360/assets/infra-model-boards/seismic-school-block-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/sponge-street-drainage-pk.jpg | resilience360/assets/infra-model-boards/sponge-street-drainage-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/timber-frame-lath-plaster.png | resilience360/assets/infra-model-boards/timber-frame-lath-plaster.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-model-boards/timber-frame-with-lath-and-plaster.png | resilience360/assets/infra-model-boards/timber-frame-with-lath-and-plaster.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/bamboo-frame-wattle-daub.png | resilience360/assets/infra-models/bamboo-frame-wattle-daub.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/bamboo-frame-with-wattle-and-daub.png | resilience360/assets/infra-models/bamboo-frame-with-wattle-and-daub.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/bridge-approach-resilience-pk.jpg | resilience360/assets/infra-models/bridge-approach-resilience-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/cement-bamboo-frame-structure.png | resilience360/assets/infra-models/cement-bamboo-frame-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/community-shelter-hub-pk.jpg | resilience360/assets/infra-models/community-shelter-hub-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/confined-concrete-block-masonry-structure.png | resilience360/assets/infra-models/confined-concrete-block-masonry-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/district-eoc-building-pk.jpg | resilience360/assets/infra-models/district-eoc-building-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/earthbag-masonry-structure.png | resilience360/assets/infra-models/earthbag-masonry-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/elevated-flood-resilient-housing-cluster.png | resilience360/assets/infra-models/elevated-flood-resilient-housing-cluster.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/floating-amphibious-structure.png | resilience360/assets/infra-models/floating-amphibious-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/flood-health-post-pk.jpg | resilience360/assets/infra-models/flood-health-post-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/flood-housing-cluster-pk.jpg | resilience360/assets/infra-models/flood-housing-cluster-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/flood-housing-cluster-pk.png | resilience360/assets/infra-models/flood-housing-cluster-pk.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/flood-housing-cluster.png | resilience360/assets/infra-models/flood-housing-cluster.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/fly-ash-masonry-structure.png | resilience360/assets/infra-models/fly-ash-masonry-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/geogrid-reinforced-retaining-wall-structure.png | resilience360/assets/infra-models/geogrid-reinforced-retaining-wall-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/lifeline-utility-corridor-pk.jpg | resilience360/assets/infra-models/lifeline-utility-corridor-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/light-gauge-steel-house-structure.png | resilience360/assets/infra-models/light-gauge-steel-house-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/loh-kaat-timber-house-structure.png | resilience360/assets/infra-models/loh-kaat-timber-house-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/pre-fabricated-house-structure.png | resilience360/assets/infra-models/pre-fabricated-house-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/raised-plinth-flood-resilient-house.png | resilience360/assets/infra-models/raised-plinth-flood-resilient-house.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/rat-trap-bond-masonry-structure.png | resilience360/assets/infra-models/rat-trap-bond-masonry-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/reinforced-adobe-brick-structure.png | resilience360/assets/infra-models/reinforced-adobe-brick-structure.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/resilient-market-block-pk.jpg | resilience360/assets/infra-models/resilient-market-block-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/resilient-waterpoint-pk.jpg | resilience360/assets/infra-models/resilient-waterpoint-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/seismic-school-block-pk.jpg | resilience360/assets/infra-models/seismic-school-block-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/sponge-street-drainage-pk.jpg | resilience360/assets/infra-models/sponge-street-drainage-pk.jpg | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/timber-frame-lath-plaster.png | resilience360/assets/infra-models/timber-frame-lath-plaster.png | No | sdk-missing-all-candidates | No |
| src/assets/infra-models/timber-frame-with-lath-and-plaster.png | resilience360/assets/infra-models/timber-frame-with-lath-and-plaster.png | No | sdk-missing-all-candidates | No |
| src/assets/react.svg | resilience360/assets/react.svg | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/app-background.png | resilience360/migrated/android/app/src/main/assets/public/app-background.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/app-background.webp | resilience360/migrated/android/app/src/main/assets/public/app-background.webp | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/apple-touch-icon.svg | resilience360/migrated/android/app/src/main/assets/public/apple-touch-icon.svg | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/fallback.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/fallback.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/models/adobe-brick.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/models/adobe-brick.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/models/bamboo-frame-wattle-daub.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/models/bamboo-frame-wattle-daub.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/models/cement-bamboo.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/models/cement-bamboo.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/models/confined-concrete.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/models/confined-concrete.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/models/earthbag.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/models/earthbag.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/models/Elevated Flood Resilient House Structure Updated.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/models/Elevated Flood Resilient House Structure Updated.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/models/elevated-flood.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/models/elevated-flood.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/models/floating-amphibious.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/models/floating-amphibious.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/models/fly-ash.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/models/fly-ash.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/models/geogrid.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/models/geogrid.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/models/light-gauge-steel.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/models/light-gauge-steel.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/models/loh-kaat-timber.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/models/loh-kaat-timber.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/models/prefabricated.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/models/prefabricated.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/models/raised-plinth.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/models/raised-plinth.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/models/rat-trap.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/models/rat-trap.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/models/timber-frame-lath-plaster.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/models/timber-frame-lath-plaster.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/bamboo-frame-wattle-daub.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/bamboo-frame-wattle-daub.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/bamboo-frame-with-wattle-and-daub-updated.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/bamboo-frame-with-wattle-and-daub-updated.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/bamboo-frame-with-wattle-and-daub.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/bamboo-frame-with-wattle-and-daub.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/cement-bamboo-frame-structure.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/cement-bamboo-frame-structure.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/confined-concrete-block-masonry-structure.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/confined-concrete-block-masonry-structure.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/earthbag-masonry-structure.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/earthbag-masonry-structure.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/elevated-flood-resilient-house-structure.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/elevated-flood-resilient-house-structure.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/floating-amphibious-structure.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/floating-amphibious-structure.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/flood-health-post.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/flood-health-post.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/fly-ash-masonry-structure.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/fly-ash-masonry-structure.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/fly-ash.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/fly-ash.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/geogrid-reinforced-retaing-wall-structure.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/geogrid-reinforced-retaing-wall-structure.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/geogrid-reinforced-retaining-wall-structure.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/geogrid-reinforced-retaining-wall-structure.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/geogrid.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/geogrid.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/light-gauge-steel-house-structure.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/light-gauge-steel-house-structure.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/light-gauge-steel.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/light-gauge-steel.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/loh-kaat-timber-house-structure.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/loh-kaat-timber-house-structure.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/loh-kaat.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/loh-kaat.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/pre-fabricated-house-structure.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/pre-fabricated-house-structure.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/raised-plinth-flood-resilient-house.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/raised-plinth-flood-resilient-house.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/rat-trap-bond-masonry-structure.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/rat-trap-bond-masonry-structure.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/reinforced-adobe-brick-structure.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/reinforced-adobe-brick-structure.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/timber-frame-lath-plaster.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/timber-frame-lath-plaster.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/timber-frame-with-lath-and-plaster.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/timber-frame-with-lath-and-plaster.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/timber-frame-with-lath-plaster.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/timber-frame-with-lath-plaster.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/assets/pdfs/timber-frame.pdf | resilience360/migrated/android/app/src/main/assets/public/assets/pdfs/timber-frame.pdf | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/background-resilience.png | resilience360/migrated/android/app/src/main/assets/public/background-resilience.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Cold wave/Image.png | resilience360/migrated/android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Cold wave/Image.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Crop Fire/image.png | resilience360/migrated/android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Crop Fire/image.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Earthquake/image.png | resilience360/migrated/android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Earthquake/image.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Flood/image.png | resilience360/migrated/android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Flood/image.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Heatwave/image.png | resilience360/migrated/android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Heatwave/image.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Landslide/image.png | resilience360/migrated/android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Landslide/image.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Loadshedding/image.png | resilience360/migrated/android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Loadshedding/image.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Smog/image.png | resilience360/migrated/android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Smog/image.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Storm Cyclone/image.png | resilience360/migrated/android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Storm Cyclone/image.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Urban fire/image.png | resilience360/migrated/android/app/src/main/assets/public/disaster-dashboard/assets/for disaster dashboard/Urban fire/image.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/disaster-dashboard/assets/images/disaster_dashboard_bg.png | resilience360/migrated/android/app/src/main/assets/public/disaster-dashboard/assets/images/disaster_dashboard_bg.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/icons/app-brand-icon.png | resilience360/migrated/android/app/src/main/assets/public/icons/app-brand-icon.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/icons/icon-maskable.svg | resilience360/migrated/android/app/src/main/assets/public/icons/icon-maskable.svg | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/icons/icon.svg | resilience360/migrated/android/app/src/main/assets/public/icons/icon.svg | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/graphs/ndma-logo.png | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/graphs/ndma-logo.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/graphs/pakistan-map.png | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/graphs/pakistan-map.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/guidance/bamboo-installation-guide.png | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/guidance/bamboo-installation-guide.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/guidance/cgi-sheet-roofing.png | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/guidance/cgi-sheet-roofing.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/guidance/cotton-rope-tying-methods.png | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/guidance/cotton-rope-tying-methods.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/guidance/disaster-resilient-rope-tying-methods.png | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/guidance/disaster-resilient-rope-tying-methods.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/guidance/durable-wooden-plank-assembly-guide.png | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/guidance/durable-wooden-plank-assembly-guide.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/guidance/eps-panel-fitting-guide.png | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/guidance/eps-panel-fitting-guide.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/guidance/eps-panel-fitting.png | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/guidance/eps-panel-fitting.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/guidance/pallet-handling-and-storage.png | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/guidance/pallet-handling-and-storage.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/guidance/polythene-sheet-installation-guide.png | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/guidance/polythene-sheet-installation-guide.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/guidance/polythene-sheet-usage.png | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/guidance/polythene-sheet-usage.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/guidance/steel-girder-placement-guide.png | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/guidance/steel-girder-placement-guide.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/guidance/steel-girder-placement.png | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/guidance/steel-girder-placement.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/guidance/wooden-plank-assembly.png | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/guidance/wooden-plank-assembly.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/guidance/wooden-stick-chick-mat-application.png | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/guidance/wooden-stick-chick-mat-application.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/hubs/gilgit.jpg | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/hubs/gilgit.jpg | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/hubs/muzaffargarh.jpg | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/hubs/muzaffargarh.jpg | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/hubs/sukkur.jpg | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/hubs/sukkur.jpg | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/images/material_hub_bg.png | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/images/material_hub_bg.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/materials/bamboo.jpg | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/materials/bamboo.jpg | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/materials/cgi-sheet.jpg | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/materials/cgi-sheet.jpg | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/materials/cotton-rope.jpg | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/materials/cotton-rope.jpg | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/materials/eps-panel.jpg | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/materials/eps-panel.jpg | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/materials/pallet.jpg | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/materials/pallet.jpg | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/materials/polythene-sheet.jpg | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/materials/polythene-sheet.jpg | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/materials/steel-girder.jpg | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/materials/steel-girder.jpg | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/materials/wooden-plank.jpg | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/materials/wooden-plank.jpg | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/material-hubs/assets/materials/wooden-stick-chick-mat.jpg | resilience360/migrated/android/app/src/main/assets/public/material-hubs/assets/materials/wooden-stick-chick-mat.jpg | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/NDMA-logo.png | resilience360/migrated/android/app/src/main/assets/public/NDMA-logo.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/pgbc/background image.png | resilience360/migrated/android/app/src/main/assets/public/pgbc/background image.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/pgbc/gov of pakistan logo.jpg | resilience360/migrated/android/app/src/main/assets/public/pgbc/gov of pakistan logo.jpg | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/pgbc/NDMA Logo.png | resilience360/migrated/android/app/src/main/assets/public/pgbc/NDMA Logo.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/resilience-background.png | resilience360/migrated/android/app/src/main/assets/public/resilience-background.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/retrofit-calculator/background.png | resilience360/migrated/android/app/src/main/assets/public/retrofit-calculator/background.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/retrofit-calculator/retrofit-background.png | resilience360/migrated/android/app/src/main/assets/public/retrofit-calculator/retrofit-background.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/smart-construction/assets/images/smart_construction_bg.png | resilience360/migrated/android/app/src/main/assets/public/smart-construction/assets/images/smart_construction_bg.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/assets/public/vite.svg | resilience360/migrated/android/app/src/main/assets/public/vite.svg | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/drawable/splash.png | resilience360/migrated/android/app/src/main/res/drawable/splash.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/drawable-land-hdpi/splash.png | resilience360/migrated/android/app/src/main/res/drawable-land-hdpi/splash.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/drawable-land-mdpi/splash.png | resilience360/migrated/android/app/src/main/res/drawable-land-mdpi/splash.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/drawable-land-xhdpi/splash.png | resilience360/migrated/android/app/src/main/res/drawable-land-xhdpi/splash.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/drawable-land-xxhdpi/splash.png | resilience360/migrated/android/app/src/main/res/drawable-land-xxhdpi/splash.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/drawable-land-xxxhdpi/splash.png | resilience360/migrated/android/app/src/main/res/drawable-land-xxxhdpi/splash.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/drawable-port-hdpi/splash.png | resilience360/migrated/android/app/src/main/res/drawable-port-hdpi/splash.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/drawable-port-mdpi/splash.png | resilience360/migrated/android/app/src/main/res/drawable-port-mdpi/splash.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/drawable-port-xhdpi/splash.png | resilience360/migrated/android/app/src/main/res/drawable-port-xhdpi/splash.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/drawable-port-xxhdpi/splash.png | resilience360/migrated/android/app/src/main/res/drawable-port-xxhdpi/splash.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/drawable-port-xxxhdpi/splash.png | resilience360/migrated/android/app/src/main/res/drawable-port-xxxhdpi/splash.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/mipmap-hdpi/ic_launcher.png | resilience360/migrated/android/app/src/main/res/mipmap-hdpi/ic_launcher.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/mipmap-hdpi/ic_launcher_foreground.png | resilience360/migrated/android/app/src/main/res/mipmap-hdpi/ic_launcher_foreground.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png | resilience360/migrated/android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/mipmap-mdpi/ic_launcher.png | resilience360/migrated/android/app/src/main/res/mipmap-mdpi/ic_launcher.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/mipmap-mdpi/ic_launcher_foreground.png | resilience360/migrated/android/app/src/main/res/mipmap-mdpi/ic_launcher_foreground.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png | resilience360/migrated/android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/mipmap-xhdpi/ic_launcher.png | resilience360/migrated/android/app/src/main/res/mipmap-xhdpi/ic_launcher.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/mipmap-xhdpi/ic_launcher_foreground.png | resilience360/migrated/android/app/src/main/res/mipmap-xhdpi/ic_launcher_foreground.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png | resilience360/migrated/android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png | resilience360/migrated/android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/mipmap-xxhdpi/ic_launcher_foreground.png | resilience360/migrated/android/app/src/main/res/mipmap-xxhdpi/ic_launcher_foreground.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png | resilience360/migrated/android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png | resilience360/migrated/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png | resilience360/migrated/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png | No | sdk-missing-all-candidates | No |
| android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png | resilience360/migrated/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/Guidance images/Bamboo Installation Guide.png | resilience360/migrated/Material Hub Digital Portal/Guidance images/Bamboo Installation Guide.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/Guidance images/CGI Sheet Roofing.png | resilience360/migrated/Material Hub Digital Portal/Guidance images/CGI Sheet Roofing.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/Guidance images/Disaster-Resilient Rope Tying Methods.png | resilience360/migrated/Material Hub Digital Portal/Guidance images/Disaster-Resilient Rope Tying Methods.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/Guidance images/Durable Wooden Plank Assembly Guide.png | resilience360/migrated/Material Hub Digital Portal/Guidance images/Durable Wooden Plank Assembly Guide.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/Guidance images/EPS Panel Fitting Guide.png | resilience360/migrated/Material Hub Digital Portal/Guidance images/EPS Panel Fitting Guide.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/Guidance images/Pallet Handling and Storage.png | resilience360/migrated/Material Hub Digital Portal/Guidance images/Pallet Handling and Storage.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/Guidance images/Polythene Sheet Installation Guide.png | resilience360/migrated/Material Hub Digital Portal/Guidance images/Polythene Sheet Installation Guide.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/Guidance images/Steel Girder Placement Guide.png | resilience360/migrated/Material Hub Digital Portal/Guidance images/Steel Girder Placement Guide.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/Guidance images/Wooden Stick Chick Mat Application.png | resilience360/migrated/Material Hub Digital Portal/Guidance images/Wooden Stick Chick Mat Application.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/graphs/ndma-logo.png | resilience360/migrated/Material Hub Digital Portal/public/assets/graphs/ndma-logo.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/graphs/pakistan-map.png | resilience360/migrated/Material Hub Digital Portal/public/assets/graphs/pakistan-map.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/guidance/bamboo-installation-guide.png | resilience360/migrated/Material Hub Digital Portal/public/assets/guidance/bamboo-installation-guide.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/guidance/cgi-sheet-roofing.png | resilience360/migrated/Material Hub Digital Portal/public/assets/guidance/cgi-sheet-roofing.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/guidance/cotton-rope-tying-methods.png | resilience360/migrated/Material Hub Digital Portal/public/assets/guidance/cotton-rope-tying-methods.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/guidance/disaster-resilient-rope-tying-methods.png | resilience360/migrated/Material Hub Digital Portal/public/assets/guidance/disaster-resilient-rope-tying-methods.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/guidance/durable-wooden-plank-assembly-guide.png | resilience360/migrated/Material Hub Digital Portal/public/assets/guidance/durable-wooden-plank-assembly-guide.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/guidance/eps-panel-fitting-guide.png | resilience360/migrated/Material Hub Digital Portal/public/assets/guidance/eps-panel-fitting-guide.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/guidance/eps-panel-fitting.png | resilience360/migrated/Material Hub Digital Portal/public/assets/guidance/eps-panel-fitting.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/guidance/pallet-handling-and-storage.png | resilience360/migrated/Material Hub Digital Portal/public/assets/guidance/pallet-handling-and-storage.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/guidance/polythene-sheet-installation-guide.png | resilience360/migrated/Material Hub Digital Portal/public/assets/guidance/polythene-sheet-installation-guide.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/guidance/polythene-sheet-usage.png | resilience360/migrated/Material Hub Digital Portal/public/assets/guidance/polythene-sheet-usage.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/guidance/steel-girder-placement-guide.png | resilience360/migrated/Material Hub Digital Portal/public/assets/guidance/steel-girder-placement-guide.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/guidance/steel-girder-placement.png | resilience360/migrated/Material Hub Digital Portal/public/assets/guidance/steel-girder-placement.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/guidance/wooden-plank-assembly.png | resilience360/migrated/Material Hub Digital Portal/public/assets/guidance/wooden-plank-assembly.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/guidance/wooden-stick-chick-mat-application.png | resilience360/migrated/Material Hub Digital Portal/public/assets/guidance/wooden-stick-chick-mat-application.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/hubs/gilgit.jpg | resilience360/migrated/Material Hub Digital Portal/public/assets/hubs/gilgit.jpg | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/hubs/muzaffargarh.jpg | resilience360/migrated/Material Hub Digital Portal/public/assets/hubs/muzaffargarh.jpg | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/hubs/sukkur.jpg | resilience360/migrated/Material Hub Digital Portal/public/assets/hubs/sukkur.jpg | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/images/material_hub_bg.png | resilience360/migrated/Material Hub Digital Portal/public/assets/images/material_hub_bg.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/materials/bamboo.jpg | resilience360/migrated/Material Hub Digital Portal/public/assets/materials/bamboo.jpg | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/materials/cgi-sheet.jpg | resilience360/migrated/Material Hub Digital Portal/public/assets/materials/cgi-sheet.jpg | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/materials/cotton-rope.jpg | resilience360/migrated/Material Hub Digital Portal/public/assets/materials/cotton-rope.jpg | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/materials/eps-panel.jpg | resilience360/migrated/Material Hub Digital Portal/public/assets/materials/eps-panel.jpg | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/materials/pallet.jpg | resilience360/migrated/Material Hub Digital Portal/public/assets/materials/pallet.jpg | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/materials/polythene-sheet.jpg | resilience360/migrated/Material Hub Digital Portal/public/assets/materials/polythene-sheet.jpg | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/materials/steel-girder.jpg | resilience360/migrated/Material Hub Digital Portal/public/assets/materials/steel-girder.jpg | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/materials/wooden-plank.jpg | resilience360/migrated/Material Hub Digital Portal/public/assets/materials/wooden-plank.jpg | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/assets/materials/wooden-stick-chick-mat.jpg | resilience360/migrated/Material Hub Digital Portal/public/assets/materials/wooden-stick-chick-mat.jpg | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/Guidance images/Bamboo Installation Guide.png | resilience360/migrated/Material Hub Digital Portal/public/Guidance images/Bamboo Installation Guide.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/Guidance images/CGI Sheet Roofing.png | resilience360/migrated/Material Hub Digital Portal/public/Guidance images/CGI Sheet Roofing.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/Guidance images/Disaster-Resilient Rope Tying Methods.png | resilience360/migrated/Material Hub Digital Portal/public/Guidance images/Disaster-Resilient Rope Tying Methods.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/Guidance images/Durable Wooden Plank Assembly Guide.png | resilience360/migrated/Material Hub Digital Portal/public/Guidance images/Durable Wooden Plank Assembly Guide.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/Guidance images/EPS Panel Fitting Guide.png | resilience360/migrated/Material Hub Digital Portal/public/Guidance images/EPS Panel Fitting Guide.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/Guidance images/Pallet Handling and Storage.png | resilience360/migrated/Material Hub Digital Portal/public/Guidance images/Pallet Handling and Storage.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/Guidance images/Polythene Sheet Installation Guide.png | resilience360/migrated/Material Hub Digital Portal/public/Guidance images/Polythene Sheet Installation Guide.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/Guidance images/Steel Girder Placement Guide.png | resilience360/migrated/Material Hub Digital Portal/public/Guidance images/Steel Girder Placement Guide.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/Guidance images/Wooden Stick Chick Mat Application.png | resilience360/migrated/Material Hub Digital Portal/public/Guidance images/Wooden Stick Chick Mat Application.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/guidance-images/bamboo-installation-guide.png | resilience360/migrated/Material Hub Digital Portal/public/guidance-images/bamboo-installation-guide.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/guidance-images/cgi-sheet-roofing.png | resilience360/migrated/Material Hub Digital Portal/public/guidance-images/cgi-sheet-roofing.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/guidance-images/cotton-rope-tying-methods.png | resilience360/migrated/Material Hub Digital Portal/public/guidance-images/cotton-rope-tying-methods.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/guidance-images/eps-panel-fitting.png | resilience360/migrated/Material Hub Digital Portal/public/guidance-images/eps-panel-fitting.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/guidance-images/pallet-handling-and-storage.png | resilience360/migrated/Material Hub Digital Portal/public/guidance-images/pallet-handling-and-storage.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/guidance-images/polythene-sheet-usage.png | resilience360/migrated/Material Hub Digital Portal/public/guidance-images/polythene-sheet-usage.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/guidance-images/steel-girder-placement.png | resilience360/migrated/Material Hub Digital Portal/public/guidance-images/steel-girder-placement.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/guidance-images/wooden-plank-assembly.png | resilience360/migrated/Material Hub Digital Portal/public/guidance-images/wooden-plank-assembly.png | No | sdk-missing-all-candidates | No |
| Material Hub Digital Portal/public/guidance-images/wooden-stick-chick-mat-application.png | resilience360/migrated/Material Hub Digital Portal/public/guidance-images/wooden-stick-chick-mat-application.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Cold wave/Image.png | resilience360/migrated/Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Cold wave/Image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Crop Fire/image.png | resilience360/migrated/Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Crop Fire/image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Earthquake/image.png | resilience360/migrated/Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Earthquake/image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Flood/image.png | resilience360/migrated/Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Flood/image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Heatwave/image.png | resilience360/migrated/Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Heatwave/image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Landslide/image.png | resilience360/migrated/Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Landslide/image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Loadshedding/image.png | resilience360/migrated/Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Loadshedding/image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Smog/image.png | resilience360/migrated/Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Smog/image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Storm Cyclone/image.png | resilience360/migrated/Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Storm Cyclone/image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Urban fire/image.png | resilience360/migrated/Disaster Dashboard UX Flow/public/assets/for disaster dashboard/Urban fire/image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/public/assets/images/disaster_dashboard_bg.png | resilience360/migrated/Disaster Dashboard UX Flow/public/assets/images/disaster_dashboard_bg.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/src/assets/images/disaster_dashboard_bg.png | resilience360/migrated/Disaster Dashboard UX Flow/src/assets/images/disaster_dashboard_bg.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/view guidance/Cold wave/Image.png | resilience360/migrated/Disaster Dashboard UX Flow/view guidance/Cold wave/Image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/view guidance/Crop Fire/image.png | resilience360/migrated/Disaster Dashboard UX Flow/view guidance/Crop Fire/image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/view guidance/Earthquake/image.png | resilience360/migrated/Disaster Dashboard UX Flow/view guidance/Earthquake/image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/view guidance/Flood/image.png | resilience360/migrated/Disaster Dashboard UX Flow/view guidance/Flood/image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/view guidance/Heatwave/image.png | resilience360/migrated/Disaster Dashboard UX Flow/view guidance/Heatwave/image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/view guidance/Landslide/image.png | resilience360/migrated/Disaster Dashboard UX Flow/view guidance/Landslide/image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/view guidance/Loadshedding/image.png | resilience360/migrated/Disaster Dashboard UX Flow/view guidance/Loadshedding/image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/view guidance/Smog/image.png | resilience360/migrated/Disaster Dashboard UX Flow/view guidance/Smog/image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/view guidance/Storm Cyclone/image.png | resilience360/migrated/Disaster Dashboard UX Flow/view guidance/Storm Cyclone/image.png | No | sdk-missing-all-candidates | No |
| Disaster Dashboard UX Flow/view guidance/Urban fire/image.png | resilience360/migrated/Disaster Dashboard UX Flow/view guidance/Urban fire/image.png | No | sdk-missing-all-candidates | No |
