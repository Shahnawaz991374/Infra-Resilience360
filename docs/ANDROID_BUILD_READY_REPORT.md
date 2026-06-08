# Android Build Ready Report

**Product:** Infra Resilience360 (static mobile)  
**Branch:** `android-static-release-final`  
**Package:** `com.resilience360.mobile`  
**Generated:** 2026-06-01

## Validation checklist

| Requirement | Status |
| --- | --- |
| Infra Resilience360 branding | ✓ (`capacitor.config`, Android strings, static JSON) |
| Static platform (no CMS runtime) | ✓ |
| No admin editing | ✓ |
| No offline mode | ✓ |
| No lightweight mode | ✓ |
| S3 media via `/api/media/s3/*` | ✓ (see [ANDROID_MEDIA_READY_REPORT.md](./ANDROID_MEDIA_READY_REPORT.md)) |
| EC2 proxy architecture | ✓ (`VITE_API_BASE_URL` → production API) |
| Clone → build pipeline | ✓ |
| Signing support (credentials external) | ✓ ([SIGNING_SETUP_GUIDE.md](./SIGNING_SETUP_GUIDE.md)) |
| Debug + unsigned release APK built | ✓ (this machine) |

## Developer workflow

```bash
git clone <repo-url>
cd Resilience360
git checkout android-static-release-final
npm install
npm run sync:portals    # builds Material Hubs, Disaster Dashboard, Smart Construction, Retrofit Calculator into public/
npm run build
npm run mobile:prepare  # includes sync:portals, Capacitor build, prune, cap sync
npx cap sync android
```

Portal sections use **`PortalDistMount`** (script module in a `#root` div — not an iframe). Bundles must exist under `public/<portal>/assets/` before `mobile:prepare`.

**Android SDK:** set `sdk.dir` in `android/local.properties` (gitignored), e.g.:

```properties
sdk.dir=C\:\\Users\\YOUR_USER\\AppData\\Local\\Android\\Sdk
```

## Build commands

| Artifact | Command | Notes |
| --- | --- | --- |
| Debug APK | `cd android && ./gradlew assembleDebug` | No signing |
| Unsigned release APK | `cd android && ./gradlew assembleRelease` | No `keystore.properties` passwords |
| Signed release APK | `cd android && ./gradlew assembleRelease` | Requires [signing setup](./SIGNING_SETUP_GUIDE.md) |
| Signed AAB | `cd android && ./gradlew bundleRelease` | Play Store upload |

**Recommended before release Gradle builds:**

```bash
npm run android:prepare:release
```

## APK / AAB output paths

| Artifact | Path |
| --- | --- |
| Debug (universal) | `android/app/build/outputs/apk/debug/app-universal-debug.apk` |
| Debug (per-ABI) | `android/app/build/outputs/apk/debug/app-arm64-v8a-debug.apk` |
| Release unsigned (universal) | `android/app/build/outputs/apk/release/app-universal-release-unsigned.apk` |
| Release unsigned (per-ABI) | `android/app/build/outputs/apk/release/app-arm64-v8a-release-unsigned.apk` |
| Signed release (universal) | `android/app/build/outputs/apk/release/app-universal-release.apk` |
| Signed AAB | `android/app/build/outputs/bundle/release/app-release.aab` |

Install debug build (device/emulator connected):

```bash
adb install -r android/app/build/outputs/apk/debug/app-universal-debug.apk
```

## Media architecture

```
Android WebView
    → https://api.sustainablesolution360.com/api/media/s3/<key>
    → EC2 (Express media routes)
    → Private S3 bucket (pak-population-data)
```

- Static catalog JSON uses `/api/media/s3/...` URLs for Learn, Homepage, Infra Models, etc.
- PGBC portal resolves PDFs through `contentMediaResolver.js` → same proxy prefix.
- No bundled PDF/MP4 content under `public/` for release media.

## Signing requirements

- Keystore in repo: `android/app/keystore.jks` (passwords **not** in git).
- Template: `android/keystore.properties.template` → copy to `android/keystore.properties`.
- Do **not** create or replace the keystore in the repo.

## Remaining requirements (not in repo)

1. **Signing passwords** — required for signed APK/AAB (see signing guide).
2. **Android SDK + JDK 17** — for local Gradle builds.
3. **Production EC2 deploy** — deploy `server/routes/media.routes.mjs` (and related) so all large S3 objects stream reliably from production API (local validation may pass before production is updated).

## Related docs

- [ANDROID_MEDIA_READY_REPORT.md](./ANDROID_MEDIA_READY_REPORT.md) — section-by-section media scan
- [SIGNING_SETUP_GUIDE.md](./SIGNING_SETUP_GUIDE.md) — keystore.properties and env vars
- [MOBILE_RELEASE_GUIDE.md](./MOBILE_RELEASE_GUIDE.md) — broader release notes (if present)
