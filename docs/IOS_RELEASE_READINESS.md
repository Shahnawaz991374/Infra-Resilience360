# iOS Release Readiness Report

**Project:** Infra Resilience360 (Capacitor 6 + Xcode)  
**Date:** 2026-06-05  
**Branch:** `main`

---

## Required Files — Verified

| Path | Status |
|------|--------|
| `ios/App/App.xcodeproj/` | OK |
| `ios/App/App.xcodeproj/project.xcworkspace/` | OK |
| `ios/App/App/Info.plist` | OK |
| `ios/App/App/App.entitlements` | OK |
| `ios/App/App/AppDelegate.swift` | OK |
| `ios/App/App/Base.lproj/LaunchScreen.storyboard` | OK |
| `ios/App/App/Base.lproj/Main.storyboard` | OK |
| `ios/App/CapApp-SPM/Package.swift` | OK (Capacitor SPM) |
| `ios/debug.xcconfig` | OK |
| `capacitor.config.ts` | OK |

**Not applicable (Flutter):** `Podfile`, `Runner.xcworkspace`, `ios/Flutter/`

Capacitor 6 iOS uses **Swift Package Manager** via `CapApp-SPM/` — no CocoaPods `Podfile` required.

---

## App Icons & Splash

| Asset set | Count | Status |
|-----------|-------|--------|
| `AppIcon.appiconset/*.png` | 19 | OK — all sizes referenced in `Contents.json` |
| `Splash.imageset/*.png` | 3 | OK |

---

## Bundle & Version

| Setting | Value |
|---------|-------|
| `PRODUCT_BUNDLE_IDENTIFIER` | `com.resilience360.app` |
| `MARKETING_VERSION` | 1.0 |
| `CURRENT_PROJECT_VERSION` | 1 |
| Display name (Info.plist) | Resilience360 |
| Capacitor `appId` | `com.resilience360.mobile` |

**Note:** Android uses `com.resilience360.mobile`; iOS Xcode project uses `com.resilience360.app`. Align in Apple Developer portal and Capacitor config if unified bundle ID is required.

---

## Entitlements & Universal Links

`App.entitlements` includes:

- `applinks:infraresilience.org`
- `applinks:www.infraresilience.org`

Associated domains must match Apple Developer portal configuration and hosted `apple-app-site-association` files.

---

## Signing

| Item | Status |
|------|--------|
| Xcode automatic signing | Configure in Xcode → Signing & Capabilities |
| Apple Developer certificate | **Required locally** — not in repo |
| Provisioning profile | **Required locally** — not in repo |
| `GoogleService-Info.plist` | **Not in repo** — add for Firebase push if needed |

---

## Release Commands

```bash
npm install
npm run mobile:prepare    # build:capacitor + prune + cap sync
npx cap open ios            # opens Xcode
```

In Xcode: **Product → Archive → Distribute App**

---

## Validation Results

| Step | Result |
|------|--------|
| `npm run build:capacitor` | PASS |
| Xcode archive | **Not run** — requires macOS + Xcode |

---

## Blockers

1. **macOS** — iOS builds cannot run on Windows/Linux
2. **Xcode 15+** — required for archive
3. **Apple Developer account** — certificates + provisioning profiles
4. **Bundle ID alignment** — verify `com.resilience360.app` vs Capacitor `appId` with your App Store listing
