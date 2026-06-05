# iOS build (Capacitor + Xcode)

Native iOS project: **`ios/`**  
Requires **macOS** with **Xcode** (latest stable).

## Prerequisites

- Node.js 20+ and npm
- Xcode + Command Line Tools
- Apple Developer account (for device/TestFlight/App Store)
- CocoaPods (if prompted by Capacitor/Xcode)

```bash
git clone https://github.com/shanu222/Resilience360.git
cd Resilience360
npm install
cp .env.example .env
```

## Prepare web assets

```bash
npm run mobile:prepare
```

This runs:

1. `npm run build:capacitor`
2. `npm run mobile:prune-dist`
3. `npx cap sync` (Android + iOS)

iOS-only sync:

```bash
npx cap sync ios
```

## Open in Xcode

```bash
npm run cap:open:ios
```

Open **`ios/App/App.xcworkspace`** (not `.xcodeproj` alone if workspace exists).

## Run on simulator / device

1. Select a simulator or connected device
2. Set **Signing & Capabilities** → Team
3. **Product → Run** (⌘R)

## Archive for TestFlight / App Store

1. **Product → Archive**
2. **Distribute App** → App Store Connect
3. Upload build; process in TestFlight

## Versioning

In Xcode target **App → General**:

- **Version** (marketing, e.g. 1.0.2)
- **Build** (must increase every upload)

## Bundle identifier

Align with Capacitor: `com.resilience360.mobile` (verify in Xcode matches `capacitor.config.ts` appId if you change either).

## Capacitor navigation / media

`capacitor.config.ts` lists `allowNavigation` hosts (S3, API, NDMA, tiles). Add new media domains here if you introduce additional HTTPS origins.

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Pod install errors | `cd ios/App && pod install` (path may vary by Capacitor version) |
| Signing failed | Select valid Team; enable Automatic Signing |
| White screen | Re-run `npm run mobile:prepare` before archive |
| CORS / media blocked | Check `allowNavigation` and ATS; prefer HTTPS S3 URLs |

## Related docs

- [MOBILE_RELEASE_GUIDE.md](./MOBILE_RELEASE_GUIDE.md)
- [ANDROID_BUILD.md](./ANDROID_BUILD.md) — shared Capacitor prep commands
