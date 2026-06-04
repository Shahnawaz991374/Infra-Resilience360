# Branch Reconciliation Report

**Generated:** 2026-06-01  
**Repository:** Resilience360 (`D:\R360 final\Resilience360`)  
**Audited branches:** `main`, `android-production-release`, `static-platform-migration`

---

## Executive summary

| Branch | Tip commit | Role |
|--------|------------|------|
| `origin/main` | `e655ed2` | **Authoritative static platform** — CMS read-only removal, offline/lightweight removal, S3 media proxy, bundled static seeds |
| `origin/android-production-release` | `c7ff1af` | **Android runtime lane** — 6 commits on top of `10d5605` with media delivery, asset pruning, Capacitor, APK/AAB signing |
| `origin/static-platform-migration` | `623625c` | **Stale** — fully contained in `main`; missing 4 commits that landed on `main` after this branch stopped |

**Safest source branch for Android release:** `main` (or a branch based on `main`), with `android-production-release` merged or cherry-picked — **not** `android-production-release` alone.

**Recommended working branch:** `android-static-reconcile` (created locally: `main` @ `e655ed2` + merge of `android-production-release`).

---

## Divergence model

Common ancestor for `main` and `android-production-release`:

```
10d5605 — restore role selector in top bar toggle and admin home header
```

```
                    10d5605 (merge-base)
                   /                    \
    main (+13)    /                      \  android-production-release (+6)
                 v                        v
            e655ed2                   c7ff1af
```

`static-platform-migration` tip (`623625c`) is an ancestor of `main`. `main` is **4 commits ahead** of `static-platform-migration`.

---

## Commits unique to each branch

### Unique to `origin/main` (not in `android-production-release`)

| Commit | Subject | Category |
|--------|---------|----------|
| `e655ed2` | Fix production media proxy and S3 playback | S3, media delivery |
| `bc4c036` | Fix S3 media delivery and playback routing | S3, media delivery |
| `35a47b4` | Audit CMS sync services and finalize static platform cleanup | CMS removal, static platform |
| `3c48747` | Complete removal of offline and lightweight settings | Offline/lightweight removal |
| `623625c` | Remove offline and lightweight modes | Offline/lightweight removal |
| `ecf5aa8` | Finalize static platform staging validation and S3 media readiness | S3, static platform |
| `5237088` | Populate static Learn catalog and remove runtime media API fallback | S3, static platform |
| `400b5f1` | Finalize static platform validation tooling and bundled seeds | Static platform |
| `69a2f69` | Convert Resilience360 to static platform with S3 media | Static platform, S3 |
| `b0aa90d` | Convert CMS to read-only public platform | CMS removal |
| `84f67a2` | Fix TypeScript build errors after S3 media migration | Build fix, S3 |
| `5d77bc2` | fix(ui): keep home page app title readable on dark navbar | UI |
| `1d2395c` | fix(api): production CORS allowlist and restore missing auth routes module | **CORS** |

### Unique to `origin/android-production-release` (not in `main` before merge)

| Commit | Subject | Category |
|--------|---------|----------|
| `c7ff1af` | Fix Android media delivery, background video scope, and homepage contrast | **Android media**, homepage, video |
| `95a99db` | Externalize only PGBC heavy docs for balanced Android size | **Asset pruning**, PGBC |
| `d985686` | Rebalance Android asset pruning to preserve portal runtime | **Asset pruning**, portals |
| `17ba70b` | externalize heavy Android portal/media assets for ultra-lean package size | **Asset pruning**, media delivery |
| `4ed070d` | reduce Android artifact size with safe asset recompression pruning | **Asset pruning**, APK size |
| `11aa2f3` | optimize Android release packaging and signing flow | **APK/AAB**, signing, Capacitor |

### Unique to `origin/static-platform-migration`

**None** — branch is behind `main`.

### On `main` but not on `static-platform-migration`

| Commit | Subject |
|--------|---------|
| `e655ed2` | Fix production media proxy and S3 playback |
| `bc4c036` | Fix S3 media delivery and playback routing |
| `35a47b4` | Audit CMS sync services and finalize static platform cleanup |
| `3c48747` | Complete removal of offline and lightweight settings |

---

## Fix category inventory

### Android-specific fixes (`android-production-release`)

- `MainActivity.java` — WebView/media/Capacitor hardening
- `android/app/build.gradle` — release packaging, signing, shrinking rules
- `android/app/proguard-rules.pro` — R8 keep rules
- `AndroidManifest.xml` — permissions / cleartext policy adjustments
- `scripts/prune-android-assets.mjs` — post-sync asset pruning
- `src/utils/capacitorRuntime.ts` — native runtime detection
- `src/utils/mediaMime.ts` — MIME hints for WebView playback
- `src/components/BackgroundMedia.tsx` — scoped background video on Android
- `src/utils/staticShellBackground.ts` — shell background helpers
- `src/index.css` — homepage contrast tokens
- `package.json` — `android:prepare:release`, `mobile:prune:android-assets`

### Media delivery fixes

| Branch | Commits / files |
|--------|-----------------|
| `main` | `bc4c036`, `e655ed2` — `server/routes/media.routes.mjs`, proxy routing |
| `android-production-release` | `c7ff1af` — `sectionMediaUrl.ts`, `BackgroundMedia.tsx`, `portalDelivery.ts` |
| Both (after merge) | S3 URLs rewritten to `/static/media/s3/*` on native via `capacitorRuntime` + per-segment encoding |

### Capacitor fixes

- `8797187` (historical on `main`): Capacitor HTTPS API, Android network security
- `b0a718c`, `fc5e388` (historical): Capacitor asset output / externalized portal media
- `11aa2f3`, `c7ff1af` (`android-production-release`): release sync + runtime utilities

### APK / AAB fixes

- `11aa2f3` — signing flow, `build.gradle`, universal APK options
- `a920024`, `c66bf50` (on `main` history): R8/shrink rollbacks for release stability

### CORS fixes

- `1d2395c` — production CORS allowlist (`main` only; **not** on android branch)
- `edf3f11`, `b07d46b` (ancestors): WebView/APK CORS, NET360 API subdomain

### S3 fixes

- `main`: full static migration, Learn catalog, media proxy (`e655ed2`, `bc4c036`, `69a2f69`, …)
- `android-production-release`: client-side S3→proxy rewrite for Capacitor WebView (`sectionMediaUrl.ts`)

---

## Success criteria check (post-reconciliation target)

| Criterion | `main` | `android-production-release` | `android-static-reconcile` (merged) |
|-----------|--------|------------------------------|-------------------------------------|
| A. Latest static platform from `main` | Yes | No | **Yes** |
| B. Latest Android runtime fixes | Partial (older) | Yes | **Yes** |
| C. Latest S3 media delivery fixes | Yes | Partial | **Yes** |
| D. CMS removal | Yes | No | **Yes** |
| E. Offline mode removal | Yes | No | **Yes** |
| F. Lightweight mode removal | Yes | No | **Yes** |

---

## Recommended release strategy

1. **Base:** `origin/main` (`e655ed2`).
2. **Integrate:** all 6 commits from `android-production-release` (done via merge on `android-static-reconcile`).
3. **Do not use** `static-platform-migration` as a base — use `main` instead.
4. **Do not ship** `android-production-release` without merging `main` first — it lacks static platform, offline removal, and latest S3 proxy fixes.
5. **Local WIP:** prior uncommitted deletions were stashed as `pre-reconciliation WIP` on `android-production-release`; restore only if still needed.

---

## Next steps (migration phases 1–12)

Proceed on `android-static-reconcile` (or fast-forward `main` after review):

1. Phase 1 audit → `docs/MOBILE_STATIC_MIGRATION_AUDIT.md`
2. S3 verification → `docs/S3_MEDIA_VERIFICATION_REPORT.md`
3. Branding, cleanup, build validation, APK/AAB (phases 7–10)
4. Git push only after full validation (user requested commit message documented in task brief)

---

## References

- Merge commit: `52796cf` on branch `android-static-reconcile`
- Merge details: `docs/ANDROID_BRANCH_MERGE_REPORT.md`

