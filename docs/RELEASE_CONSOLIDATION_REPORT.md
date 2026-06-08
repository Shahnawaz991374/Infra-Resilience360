# Release Consolidation Report

**Date:** 2026-06-05  
**Base branch:** `main` (authoritative — ahead of all platform branches)  
**Repository:** [shanu222/Resilience360](https://github.com/shanu222/Resilience360)

---

## Important: Technology Stack

This project is **not Flutter**. It uses:

| Platform | Stack | Build entry |
|----------|-------|-------------|
| Web | Vite 7 + React 19 + TypeScript | `npm run build` |
| Android | Capacitor 6 + Gradle | `android/gradlew assembleRelease` / `bundleRelease` |
| iOS | Capacitor 6 + Xcode (SPM) | Open `ios/App/App.xcodeproj` in Xcode |
| API | Express (`server/index.mjs`) | `npm run server` |

There is **no** `pubspec.yaml`, `lib/`, or `flutter build` — those commands do not apply.  
Web assets live in `index.html`, `public/`, and `src/` (not a top-level `web/` folder).

---

## 1. Branch Audit Summary

| Remote branch | Role | vs `main` |
|---------------|------|-----------|
| `main` | Production source of truth | Current |
| `main-android` | Android dev snapshot | **Behind** main (missing CORS, retrofit fixes, UI updates) |
| `main-ios` | iOS dev snapshot | **Behind** main |
| `main-web` | Web dev snapshot | **Behind** main (+ `WEB_STABILIZATION_REPORT.md` only) |
| `android-production-release` | Older release cut | **Behind** main |
| `android-static-release-final` | Static APK media audit | Has release docs + `build-release.ps1` (now merged) |
| `static-platform-migration` | S3 migration work | Legacy bundled media paths (superseded by S3 on main) |
| `backup-before-admin-removal` | Archive | Not merged (intentionally) |

**Conclusion:** `main` already contains the latest application code. Consolidation = import missing **release tooling/docs**, not revert platform branches over main.

---

## 2. Files Added (imported from other branches)

| File | Source branch | Purpose |
|------|---------------|---------|
| `build-release.ps1` | `android-static-release-final` (adapted) | One-command APK + AAB pipeline |
| `docs/SIGNING_SETUP_GUIDE.md` | `android-static-release-final` (updated) | Keystore setup |
| `docs/ANDROID_BUILD_READY_REPORT.md` | `android-static-release-final` | Android readiness audit |
| `docs/ANDROID_DEVICE_FAILURES.md` | `android-static-release-final` | Device test notes |
| `docs/ANDROID_MEDIA_FINAL_AUDIT.md` | `android-static-release-final` | Media audit |
| `docs/ANDROID_MEDIA_READY_REPORT.md` | `android-static-release-final` | Media readiness |
| `docs/ANDROID_PRODUCTION_MEDIA_REPORT.md` | `android-static-release-final` | Production media |
| `docs/ANDROID_RUNTIME_AUDIT.md` | `android-static-release-final` | Runtime audit |
| `docs/ANDROID_RUNTIME_ERRORS.md` | `android-static-release-final` | Runtime errors |
| `docs/ANDROID_RUNTIME_REPORT.md` | `android-static-release-final` | Runtime report |
| `docs/WEB_STABILIZATION_REPORT.md` | `main-web` | Web stabilization notes |

---

## 3. Files Updated

| File | Change |
|------|--------|
| `docs/SIGNING_SETUP_GUIDE.md` | Corrected keystore path to `app/resilience360-release.keystore`; removed incorrect “keystore in repo” claim |
| `build-release.ps1` | Uses `npm run android:prepare:release` (current `package.json` scripts) |

---

## 4. Files Skipped (not merged — intentional)

| Category | Examples | Reason |
|----------|----------|--------|
| Legacy admin UI | `admin.html`, `public/admin/*` | Admin permanently disabled on main |
| Bundled heavy PDFs | `public/assets/pdfs/*`, `public/assets/models/*` | Migrated to S3; reduces repo/APK size |
| Old domain nginx | `deploy/nginx-api.sustainablesolution360.com.conf.example` | Superseded by `deploy/nginx-api.infraresilience.org.conf.example` |
| Stale portal bundles | Old `public/retrofit-calculator/assets/index-DqAdKrb4.js` | main has newer rebuilt bundles |
| Duplicate disaster assets | Branch-only copies under `public/disaster-dashboard/assets/for disaster dashboard/` | Portals use S3 + `src/config/disasterDashboardMedia.ts` |
| `backup-before-admin-removal` | Entire branch | Archive only |

**Merge conflicts resolved:** None — selective file checkout only; no branch merges performed.

---

## 5. Android Build Readiness

### Required files — verified present on `main`

```text
android/build.gradle
android/settings.gradle
android/gradle.properties
android/gradlew
android/gradlew.bat
android/app/build.gradle
android/app/src/main/AndroidManifest.xml
android/app/google-services.json
android/keystore.properties.template
android/app/proguard-rules.pro
android/app/src/main/res/          (38 tracked assets — icons, splash, styles)
capacitor.config.ts
```

### Signing verification

| Item | Status |
|------|--------|
| `keystore.properties.template` | Present — documents `storeFile`, `storePassword`, `keyAlias`, `keyPassword` |
| `android/app/build.gradle` signingConfig | Wired to `keystore.properties` when file exists |
| `*.jks` / `*.keystore` in git | **Not committed** (correct — gitignored) |
| Local keystore on this machine | **Not present** — developer must supply |

**Release build steps:**

```powershell
# 1. Configure signing (once)
Copy-Item android/keystore.properties.template android/keystore.properties
# Edit keystore.properties + place keystore at android/app/resilience360-release.keystore

# 2. Full release pipeline
.\build-release.ps1
```

Or manually:

```bash
npm run android:prepare:release
cd android && ./gradlew assembleRelease bundleRelease
```

**Outputs:**

- APK: `android/app/build/outputs/apk/release/`
- AAB: `android/app/build/outputs/bundle/release/`

---

## 6. iOS Build Readiness

### Present on `main`

```text
ios/App/App.xcodeproj/
ios/App/App.xcodeproj/project.xcworkspace/
ios/App/App/Info.plist
ios/App/App/App.entitlements          (Universal Links: infraresilience.org)
ios/App/App/AppDelegate.swift
ios/App/App/Base.lproj/LaunchScreen.storyboard
ios/App/App/Assets.xcassets/AppIcon.appiconset/   (all PNG sizes)
ios/App/App/Assets.xcassets/Splash.imageset/
ios/App/CapApp-SPM/                   (Swift Package Manager — Capacitor 6)
ios/debug.xcconfig
capacitor.config.ts
```

### Notes

| Item | Status |
|------|--------|
| `Podfile` | **Not used** — Capacitor 6 iOS uses SPM (`CapApp-SPM/Package.swift`) |
| `Runner.xcworkspace` | **Not applicable** — project is `App.xcodeproj`, not Flutter Runner |
| `GoogleService-Info.plist` | **Not in repo** — add locally for Firebase push if needed |
| Bundle ID | `com.resilience360.mobile` (via Xcode project + Capacitor) |

**Build steps (macOS + Xcode required):**

```bash
npm run mobile:prepare
npx cap open ios
# In Xcode: Product → Archive → Distribute
```

---

## 7. Web Build Readiness

### Present on `main`

```text
index.html                    (SPA entry)
vite.config.ts                (Vite + PWA plugin)
public/manifest.json
public/favicon.ico
public/favicon.png
public/apple-touch-icon.png
public/icons/icon.svg
public/icons/icon-maskable.svg
dist/                         (generated by npm run build)
```

PWA service worker generated at build time (`dist/sw.js`, `dist/manifest.webmanifest`).

**Build:**

```bash
npm install
npm run build          # Production web → dist/
npm run preview        # Local preview on :4173
```

Deploy `dist/` to Vercel or static host. API at `https://api.infraresilience.org`.

---

## 8. Dependency & Build Validation

| Check | Command | Result |
|-------|---------|--------|
| Install | `npm install` | PASS |
| Web build | `npm run build` | PASS |
| Capacitor web build | `npm run build:capacitor` | PASS |
| TypeScript | `npx tsc --noEmit` | PASS |
| Android APK/AAB | `gradlew assembleRelease` | **BLOCKED** — `JAVA_HOME` not set on this machine |
| iOS archive | `flutter build ios` | **N/A** — not Flutter; requires macOS + Xcode |
| Flutter analyze | `flutter pub get` | **N/A** — not a Flutter project |

---

## 9. Final Repository Structure (release-relevant)

```text
Resilience360/
├── android/                 # Capacitor Android (58 files)
├── ios/                     # Capacitor iOS (38 files)
├── src/                     # React application source (329 files)
├── public/                  # Static assets + embedded portals (83 files)
├── server/                  # Express API (73 files)
├── docs/                    # Guides + this report (54 files)
├── deploy/                  # nginx templates, env templates
├── capacitor.config.ts
├── build-release.ps1        # Android release script
├── index.html               # Web entry (replaces Flutter web/)
├── package.json
├── vite.config.ts
├── .env.example
├── ANDROID_BUILD_GUIDE.md
├── README.md
└── [embedded portals]
    ├── Retrofit Calculator/
    ├── Material Hub Digital Portal/
    ├── Disaster Dashboard UX Flow/
    └── Smart construction/
```

---

## 10. Quick Start for New Developer

```bash
git clone https://github.com/shanu222/Resilience360.git
cd Resilience360
npm install
cp .env.example .env

# Web
npm run dev:full

# Android (after JDK + Android SDK + keystore.properties)
.\build-release.ps1

# iOS (macOS only)
npm run mobile:prepare && npx cap open ios
```

---

## 11. Blockers Checklist

| Blocker | Resolution |
|---------|------------|
| No JDK on build machine | Install JDK 17+, set `JAVA_HOME` |
| No Android keystore | Generate per `ANDROID_BUILD_GUIDE.md` or copy existing production keystore |
| iOS build on Windows | Use macOS CI or Mac with Xcode 15+ |
| Firebase iOS push | Add `GoogleService-Info.plist` to `ios/App/App/` locally |
| API CORS in production | Deploy latest `server/index.mjs` + fix nginx (see prior CORS fix commit) |

---

*Generated during release consolidation audit on branch `main`.*
