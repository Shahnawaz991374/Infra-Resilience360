# Android Runtime Report

**Status: FAIL — no physical device session completed**

Generated: 2026-06-02T00:00:00.000Z

## Blocker

`adb devices` returned **no connected devices** on the validation host. Per release policy, build success and media audits do **not** count as release approval.

## Required to proceed

1. Enable **USB debugging** on the Android test device.
2. Connect via USB (or wireless adb) and confirm:

```powershell
adb devices
```

3. Run:

```powershell
.\scripts\android-device-validate.ps1
```

4. Walk every module on hardware and paste `window.__R360_RUNTIME_LOGS__` JSON below (Chrome → `chrome://inspect`).

## Device

| Field | Value |
| --- | --- |
| Model | _pending_ |
| Android version | _pending_ |
| Serial | _pending_ |

## Summary

| Check | Status |
| --- | --- |
| Home | FAIL (untested) |
| Learn videos | FAIL (untested) |
| Infrastructure Models | FAIL (untested) |
| Best Practices | FAIL (untested) |
| Retrofit | FAIL (untested) |
| Material Hubs | FAIL (untested) |
| Smart Construction | FAIL (untested) |
| Disaster Dashboard | FAIL (untested) |
| Readiness | FAIL (untested) |
| PGBC PDFs | FAIL (untested) |
| Live Earthquake | FAIL (untested) |
| Runtime exceptions | FAIL (untested) |

## Counts

| Metric | Value |
| --- | --- |
| Runtime error count | _pending device_ |
| Media failure count | _pending device_ |

## Runtime log entries

```json
[]
```

## Release score

**0 / 100** — device validation not performed.

## Signed artifacts

| Artifact | Path | Status |
| --- | --- | --- |
| Signed APK | `android/app/build/outputs/apk/release/app-release.apk` | **Not produced** — configure `android/keystore.properties` from `keystore.properties.template` |
| Signed AAB | `android/app/build/outputs/bundle/release/app-release.aab` | **Unsigned bundle exists** if Gradle signing config is empty |
