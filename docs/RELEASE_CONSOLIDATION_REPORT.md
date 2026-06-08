# Release Consolidation Report

**Date:** 2026-06-05  
**Branch:** `main` (authoritative)  
**Stack:** Capacitor 6 + React 19 + Vite 7 + Express — **not Flutter**

Related reports:

- [ANDROID_RELEASE_READINESS.md](ANDROID_RELEASE_READINESS.md)
- [IOS_RELEASE_READINESS.md](IOS_RELEASE_READINESS.md)
- [WEB_RELEASE_READINESS.md](WEB_RELEASE_READINESS.md)
- [SIGNING_SETUP_GUIDE.md](SIGNING_SETUP_GUIDE.md)

---

## 1. Branch Audit

| Branch | vs `main` | Status |
|--------|-----------|--------|
| `main` | — | **Source of truth** |
| `main-android` | 59 ahead / 4 behind | Obsolete — do not merge |
| `main-ios` | 59 ahead / 4 behind | Obsolete — do not merge |
| `main-web` | 59 ahead / 6 behind | Obsolete — do not merge |
| `android-production-release` | 9 ahead / 3 behind | Obsolete release cut |
| `android-static-release-final` | 42 ahead / 16 behind | Docs + media audits imported |
| `static-platform-migration` | Legacy S3 migration | Superseded |
| `backup-before-admin-removal` | Archive | Not merged |

**Branches containing obsolete code:** All platform branches listed above — they lack CORS fixes, retrofit API fixes, UI contrast updates, and current portal integrations on `main`.

---

## 2. Files Added (this consolidation)

| File | Source |
|------|--------|
| `build-release.ps1` | `android-static-release-final` (adapted) |
| `docs/SIGNING_SETUP_GUIDE.md` | `android-static-release-final` |
| `docs/ANDROID_*` (8 reports) | `android-static-release-final` |
| `docs/WEB_STABILIZATION_REPORT.md` | `main-web` |
| `docs/CONTENT_SOURCE_TRACE.md` | `android-static-release-final` |
| `docs/CRITICAL_MEDIA_PLAYBACK_REPORT.md` | `android-static-release-final` |
| `docs/DISASTER_MEDIA_VALIDATION.md` | `android-static-release-final` |
| `docs/DUPLICATE_ASSET_REPORT.md` | `android-static-release-final` |
| `docs/MEDIA_RENDER_VALIDATION.md` | `android-static-release-final` |
| `docs/PGBC_MEDIA_VALIDATION.md` | `android-static-release-final` |
| `docs/S3_CONTENT_INVENTORY.md` | `android-static-release-final` |
| `docs/S3_MEDIA_FINAL_AUDIT.md` | `android-static-release-final` |
| `docs/S3_RELEASE_PROXY_VALIDATION.md` | `android-static-release-final` |
| `docs/STATIC_CONTENT_FINAL_AUDIT.md` | `android-static-release-final` |
| `docs/VIDEO_PLAYBACK_VALIDATION.md` | `android-static-release-final` |
| `docs/.release-proxy-validation.json` | `android-static-release-final` |
| `docs/ANDROID_RELEASE_READINESS.md` | New |
| `docs/IOS_RELEASE_READINESS.md` | New |
| `docs/WEB_RELEASE_READINESS.md` | New |
| `public/disaster-dashboard/` (rebuilt) | `npm run disaster-dashboard:sync` |
| `public/material-hubs/` (rebuilt) | `npm run material-hubs:sync` |

---

## 3. Files Updated

| File | Change |
|------|--------|
| `Material Hub Digital Portal/src/app/pages/public/HomePage.tsx` | Fixed import path + `portalAsset()` references (embedded portal build) |
| `docs/SIGNING_SETUP_GUIDE.md` | Correct keystore path; removed incorrect in-repo keystore claim |
| `docs/RELEASE_CONSOLIDATION_REPORT.md` | This document |

---

## 4. Files Skipped

| Category | Reason |
|----------|--------|
| `admin.html`, `public/admin/*` | Admin permanently disabled on main |
| `public/assets/pdfs/*`, bundled heavy PDFs | Migrated to S3 / `src/assets/` |
| `deploy/nginx-api.sustainablesolution360.com.conf.example` | Old domain — use `deploy/nginx-api.infraresilience.org.conf.example` |
| Stale portal JS from older branches | Rebuilt from source instead |
| Entire platform branch merges | Would downgrade main by 59+ commits of fixes |

**Merge conflicts resolved:** None (selective checkout + targeted fixes only).

---

## 5. Imported Files List (from other branches)

All imports preserve `main` as newer for application code. Only missing release artifacts were pulled:

```
build-release.ps1
docs/SIGNING_SETUP_GUIDE.md
docs/ANDROID_BUILD_READY_REPORT.md
docs/ANDROID_DEVICE_FAILURES.md
docs/ANDROID_MEDIA_FINAL_AUDIT.md
docs/ANDROID_MEDIA_READY_REPORT.md
docs/ANDROID_PRODUCTION_MEDIA_REPORT.md
docs/ANDROID_RUNTIME_AUDIT.md
docs/ANDROID_RUNTIME_ERRORS.md
docs/ANDROID_RUNTIME_REPORT.md
docs/WEB_STABILIZATION_REPORT.md
docs/CONTENT_SOURCE_TRACE.md
docs/CRITICAL_MEDIA_PLAYBACK_REPORT.md
docs/DISASTER_MEDIA_VALIDATION.md
docs/DUPLICATE_ASSET_REPORT.md
docs/MEDIA_RENDER_VALIDATION.md
docs/PGBC_MEDIA_VALIDATION.md
docs/S3_CONTENT_INVENTORY.md
docs/S3_MEDIA_FINAL_AUDIT.md
docs/S3_RELEASE_PROXY_VALIDATION.md
docs/STATIC_CONTENT_FINAL_AUDIT.md
docs/VIDEO_PLAYBACK_VALIDATION.md
docs/.release-proxy-validation.json
```

---

## 6. Missing Files List (action required locally)

| Item | Required for | Resolution |
|------|--------------|------------|
| `android/keystore.properties` | Signed APK/AAB | Copy from template; fill passwords |
| `android/app/resilience360-release.keystore` | Signed APK/AAB | Use existing production keystore |
| `GoogleService-Info.plist` | iOS Firebase push | Add to `ios/App/App/` locally |
| Apple signing certs/profiles | iOS App Store | Xcode + Developer portal |
| JDK + Android SDK | Gradle builds | Install on build machine |

Nothing above should be committed to git.

---

## 7. Release Blockers

| Platform | Blocker |
|----------|---------|
| Android | `JAVA_HOME` / Android SDK; local keystore |
| iOS | macOS + Xcode + Apple Developer signing |
| Web | None for build — API host must be deployed for live features |
| All | Run portal sync scripts after portal source edits |

---

## 8. Build Validation Summary

| Command | Result |
|---------|--------|
| `npm install` | PASS |
| `npm run build` | PASS |
| `npm run build:capacitor` | PASS |
| `npx tsc --noEmit` | PASS |
| `npm run disaster-dashboard:sync` | PASS |
| `npm run material-hubs:sync` | PASS (after HomePage fix) |
| `gradlew assembleRelease` | Not run — no JDK on audit machine |

---

## 9. Final Folder Tree (top level)

```text
Resilience360/
├── android/              Capacitor Android (Gradle)
├── ios/                  Capacitor iOS (Xcode + SPM)
├── src/                  React application
├── public/               Static assets + embedded portals
├── server/               Express API
├── docs/                 Release + platform guides
├── deploy/               nginx / env templates
├── build-release.ps1     Android release script
├── capacitor.config.ts
├── index.html            Web entry
├── package.json
├── vite.config.ts
├── .env.example
├── README.md
└── [embedded portal sources]
    ├── Retrofit Calculator/
    ├── Material Hub Digital Portal/
    ├── Disaster Dashboard UX Flow/
    └── Smart construction/
```

---

## 10. New Developer Quick Start

```bash
git clone https://github.com/shanu222/Resilience360.git
cd Resilience360
npm install
cp .env.example .env

# Web
npm run build

# Android (after JDK + keystore)
.\build-release.ps1

# iOS (macOS)
npm run mobile:prepare && npx cap open ios

# Rebuild embedded portals when needed
npm run material-hubs:sync
npm run disaster-dashboard:sync
```

No additional branch checkout required.
