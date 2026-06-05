# Android build (APK, AAB, Capacitor)

Native Android project: **`android/`**  
Capacitor app ID: **`com.resilience360.mobile`** (see `capacitor.config.ts`)

## Prerequisites

- Node.js 20+ and npm
- JDK 17+ (`JAVA_HOME` set)
- Android Studio (latest stable) with Android SDK
- Repository cloned; run from repo root

```bash
git clone https://github.com/shanu222/Resilience360.git
cd Resilience360
npm install
cp .env.example .env   # fill secrets for API-backed features
```

## Prepare web assets (every build)

```bash
npm run android:prepare:release
```

Equivalent steps:

1. `npm run build:capacitor` — production web build with `VITE_CAPACITOR=1` and production API URLs
2. `npx cap sync android`
3. `npm run mobile:prune:android-assets` — reduces packaged asset size

For debug iteration:

```bash
npm run mobile:prepare
```

## Capacitor sync only

```bash
npx cap sync android
```

## Open in Android Studio

```bash
npm run cap:open:android
```

## Debug APK (unsigned / debug keystore)

From repo root:

```bash
node scripts/build-android-apk.mjs debug
```

Or in Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)** (debug variant).

Output (typical): `android/app/build/outputs/apk/debug/app-debug.apk`

## Release APK

### 1. Create release keystore (one-time, not committed)

```bash
keytool -genkey -v -keystore android/app/resilience360-release.keystore -alias resilience360 -keyalg RSA -keysize 2048 -validity 10000
```

### 2. Configure signing (local only)

```bash
cp android/keystore.properties.template android/keystore.properties
```

Edit `android/keystore.properties` with your passwords. **Never commit** `keystore.properties` or `*.keystore` (already in `android/.gitignore`).

### 3. Build release APK

```bash
node scripts/build-android-apk.mjs release
```

Or Android Studio: **Build → Generate Signed Bundle / APK → APK → release**.

Output: `android/app/build/outputs/apk/release/app-release.apk`

## Release AAB (Google Play)

Android Studio:

1. **Build → Generate Signed Bundle / APK**
2. Choose **Android App Bundle**
3. Select release keystore
4. Variant: **release**

Output: `android/app/build/outputs/bundle/release/app-release.aab`

Upload to Play Console (Internal testing first).

## Versioning

In `android/app/build.gradle`:

- Increment `versionCode` every release
- Update `versionName` (e.g. `1.0.2`)

## Firebase / push

`android/app/google-services.json` is committed for FCM. Replace with your Firebase project file if you fork the app.

## Troubleshooting

| Issue | Fix |
|-------|-----|
| `JAVA_HOME` not set | Install JDK 17+, set `JAVA_HOME`, re-run build script |
| Gradle sync failed | Open Android Studio, sync project, accept SDK licenses |
| Blank WebView | Run `npm run build:capacitor` before `cap sync` |
| API calls fail on device | Use HTTPS production API; `build:capacitor` bakes `https://api.infraresilience.org` |
| Oversized APK | Run `npm run mobile:prune:android-assets` after sync |

## Related docs

- [MOBILE_RELEASE_GUIDE.md](./MOBILE_RELEASE_GUIDE.md) — store checklist
- [PLAY_STORE_PUBLISHING_GUIDE.md](./PLAY_STORE_PUBLISHING_GUIDE.md) — Play Console steps
- [ANDROID_BUILD_GUIDE.md](../ANDROID_BUILD_GUIDE.md) — extended legacy guide at repo root
