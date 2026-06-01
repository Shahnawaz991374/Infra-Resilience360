# Disaster Media Remediation Plan (Phase A)

Generated: 2026-06-01T16:10:28.546Z

Production UI resolves hazard media via `resilience360/disaster-dashboard/{slug}/image.png` and `audio.m4a` (see `guidanceVideoUrls.ts`).
Legacy S3 objects used **Pascal-case** folders (`Earthquake/`) while the app expects **lowercase kebab** slugs (`earthquake/`).

| Local path | Expected S3 key | Proxy status | Required action | Referenced by | Audio S3 |
| --- | --- | --- | --- | --- | --- |
| public/assets/for-disaster-dashboard/Cold wave/Image.png | resilience360/disaster-dashboard/cold-wave/image.png | 504 | fix-proxy-or-duplicate-key | DisasterGuidanceMedia / templateUrls (cold-wave) | audio-ok |
| public/assets/for-disaster-dashboard/Crop Fire/Image.png | resilience360/disaster-dashboard/crop-fire/image.png | 504 | fix-proxy-or-duplicate-key | DisasterGuidanceMedia / templateUrls (crop-fire) | audio-ok |
| public/assets/for-disaster-dashboard/Earthquake/Image.png | resilience360/disaster-dashboard/earthquake/image.png | missing-s3 | upload-or-s3-copy-to-canonical-key | DisasterGuidanceMedia / templateUrls (earthquake) | audio-missing |
| public/assets/for-disaster-dashboard/Flood/Image.png | resilience360/disaster-dashboard/flood/image.png | missing-s3 | upload-or-s3-copy-to-canonical-key | DisasterGuidanceMedia / templateUrls (flood) | audio-missing |
| public/assets/for-disaster-dashboard/Heatwave/Image.png | resilience360/disaster-dashboard/heatwave/image.png | missing-s3 | upload-or-s3-copy-to-canonical-key | DisasterGuidanceMedia / templateUrls (heatwave) | audio-missing |
| public/assets/for-disaster-dashboard/Landslide/Image.png | resilience360/disaster-dashboard/landslide/image.png | missing-s3 | upload-or-s3-copy-to-canonical-key | DisasterGuidanceMedia / templateUrls (landslide) | audio-missing |
| public/assets/for-disaster-dashboard/Loadshedding/Image.png | resilience360/disaster-dashboard/load-shedding/image.png | missing-s3 | upload-or-s3-copy-to-canonical-key | DisasterGuidanceMedia / templateUrls (load-shedding) | audio-missing |
| public/assets/for-disaster-dashboard/Smog/Image.png | resilience360/disaster-dashboard/smog/image.png | missing-s3 | upload-or-s3-copy-to-canonical-key | DisasterGuidanceMedia / templateUrls (smog) | audio-missing |
| public/assets/for-disaster-dashboard/Storm Cyclone/Image.png | resilience360/disaster-dashboard/storm-cyclone/image.png | 504 | fix-proxy-or-duplicate-key | DisasterGuidanceMedia / templateUrls (storm-cyclone) | audio-ok |
| public/assets/for-disaster-dashboard/Urban fire/Image.png | resilience360/disaster-dashboard/urban-fire/image.png | 504 | fix-proxy-or-duplicate-key | DisasterGuidanceMedia / templateUrls (urban-fire) | audio-ok |