# Android Release Readiness Report

**Project:** Infra Resilience360 (Capacitor 6 + Gradle)  
**Date:** 2026-06-05  
**Branch:** `main`

---

## Required Files — Verified

| Path | Status |
|------|--------|
| `android/build.gradle` | OK |
| `android/settings.gradle` | OK |
| `android/gradle.properties` | OK |
| `android/gradlew` / `gradlew.bat` | OK |
| `android/gradle/wrapper/gradle-wrapper.properties` | OK |
| `android/app/build.gradle` | OK |
| `android/app/src/main/AndroidManifest.xml` | OK |
| `android/app/proguard-rules.pro` | OK |
| `android/app/google-services.json` | OK (Firebase) |
| `android/capacitor.settings.gradle` | OK |
| `android/keystore.properties.template` | OK |
| `capacitor.config.ts` | OK (`appId: com.resilience360.mobile`) |
| `build-release.ps1` | OK |

**Android resources:** 38 tracked files under `android/app/src/main/res/` (launcher icons, splash PNGs, styles, network security config).

---

## Signing Configuration

Release signing is wired in `android/app/build.gradle`:

```gradle
signingConfigs {
    release {
        if (keystorePropertiesFile.exists()) {
            storeFile file(keystoreProperties['storeFile'])
            storePassword keystoreProperties['storePassword']
            keyAlias keystoreProperties['keyAlias']
            keyPassword keystoreProperties['keyPassword']
        }
    }
}
```

| Item | Status |
|------|--------|
| `keystore.properties.template` | Present — copy to `android/keystore.properties` |
| Default keystore path | `app/resilience360-release.keystore` |
| Default key alias | `resilience360` |
| `*.jks` / `*.keystore` in git | **Gitignored** (correct) |
| Local keystore on CI/dev machine | **Not in repo** — must be supplied |

See [`SIGNING_SETUP_GUIDE.md`](SIGNING_SETUP_GUIDE.md).

---

## Build Configuration Summary

| Setting | Value |
|---------|-------|
| `applicationId` | `com.resilience360.mobile` |
| `versionCode` | 1 |
| `versionName` | 1.0.0 |
| `minSdk` / `targetSdk` | From `android/variables.gradle` |
| Release minify | Enabled + ProGuard |
| ABI splits | `arm64-v8a`, `armeabi-v7a` + universal APK |
| Capacitor web dir | `dist/` (via `capacitor.config.ts`) |

---

## Release Commands

```bash
npm install
npm run build
npm run build:capacitor          # or: npm run android:prepare:release
cd android
./gradlew assembleRelease        # APK
./gradlew bundleRelease          # AAB
```

**Windows one-liner:** `.\build-release.ps1`

**Outputs:**

- APK: `android/app/build/outputs/apk/release/`
- AAB: `android/app/build/outputs/bundle/release/`

---

## Validation Results

| Step | Result |
|------|--------|
| `npm run build` | PASS |
| `npm run build:capacitor` | PASS |
| `gradlew assembleRelease` | **Not run** — `JAVA_HOME` not configured on audit machine |

---

## Blockers

1. **JDK 17+** — install and set `JAVA_HOME`
2. **Android SDK** — install via Android Studio; set `ANDROID_HOME`
3. **Release keystore** — place keystore + `keystore.properties` locally (never commit)
4. **Capacitor sync** — run `npm run android:prepare:release` before Gradle so `dist/` is copied to native project

---

## Notes

- Push notifications require valid `google-services.json` (present) + Firebase project configuration.
- Embedded portals (`public/material-hubs`, `public/disaster-dashboard`, `public/retrofit-calculator`) are pruned for APK size via `scripts/prune-android-assets.mjs` during `android:prepare:release`.
