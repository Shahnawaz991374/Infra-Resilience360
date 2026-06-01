# Android Branch Merge Report

**Generated:** 2026-06-01  
**Operation:** Merge `origin/android-production-release` into `origin/main`  
**Result branch:** `android-static-reconcile`  
**Merge commit:** `52796cf`

---

## Summary

Android production fixes were merged into the latest static platform codebase from `main` without discarding newer S3, CMS-removal, or offline/lightweight removal work.

| Item | Value |
|------|-------|
| Base | `origin/main` @ `e655ed2` |
| Incoming | `origin/android-production-release` @ `c7ff1af` |
| Strategy | `git merge origin/android-production-release` |
| Conflicts | 2 files, manually resolved |
| Auto-merged | 14 files |

---

## Commits merged (from `android-production-release`)

These commits are now included in the history of `android-static-reconcile` (via merge commit `52796cf`):

| Commit | Date | Description |
|--------|------|-------------|
| `11aa2f3` | 2026-05-15 | optimize Android release packaging and signing flow |
| `4ed070d` | 2026-05-15 | reduce Android artifact size with safe asset recompression pruning |
| `17ba70b` | 2026-05-15 | externalize heavy Android portal/media assets for ultra-lean package size |
| `d985686` | 2026-05-15 | Rebalance Android asset pruning to preserve portal runtime |
| `95a99db` | 2026-05-15 | Externalize only PGBC heavy docs for balanced Android size |
| `c7ff1af` | 2026-05-18 | Fix Android media delivery, background video scope, and homepage contrast |

**Preserved from `main` (not overwritten):**

- `e655ed2` — production media proxy and S3 playback
- `bc4c036` — S3 media delivery and playback routing
- `35a47b4` — CMS sync audit / static cleanup
- `3c48747`, `623625c` — offline and lightweight mode removal
- `69a2f69`, `b0aa90d` — static platform + read-only CMS conversion
- `1d2395c` — production CORS allowlist

---

## Conflicts resolved

### 1. `src/App.tsx` — `resolveLearnVideoUrl`

| Side | Behavior |
|------|----------|
| `main` (HEAD) | Always resolves via `resolveSectionMediaUrl(u)`; throws if unresolved (static catalog paths) |
| `android-production-release` | Branched logic for absolute URLs only |

**Resolution:** Kept **main** implementation. Static Learn catalog requires proxy resolution for all URL shapes; Android media fixes apply through `resolveSectionMediaUrl` and `sectionMediaUrl.ts`.

### 2. `src/utils/sectionMediaUrl.ts` — S3→proxy rewrite

| Side | Behavior |
|------|----------|
| `main` (HEAD) | Per-segment `encodeURIComponent` on S3 path |
| `android-production-release` | `s3ObjectKeyFromParsedUrl`, `isCapacitorNativeRuntime()`, broader prefix list, native `amazonaws.com` fallback |

**Resolution:** **Combined** both:

- Android native key extraction (`s3ObjectKeyFromParsedUrl`, `nativeProxy` blocks)
- Main per-segment encoding for proxy paths (safer for mixed-case keys)
- Retained expanded S3 prefix allowlist from Android branch

---

## Files changed (merge commit `52796cf`)

| File | Change |
|------|--------|
| `android/app/build.gradle` | Release packaging, signing, shrink config |
| `android/app/proguard-rules.pro` | R8 keep rules (new) |
| `android/app/src/main/AndroidManifest.xml` | Manifest tweaks |
| `android/.../MainActivity.java` | WebView / media / Capacitor hooks |
| `index.html` | Capacitor shell hints |
| `package.json` | `android:prepare:release`, `mobile:prune:android-assets` |
| `scripts/prune-android-assets.mjs` | **Added** — Android dist pruning |
| `src/App.tsx` | Portal/PGBC externalization hooks (merged with static platform) |
| `src/components/BackgroundMedia.tsx` | Android background video scoping |
| `src/index.css` | Homepage contrast |
| `src/services/portalDelivery.ts` | Remote portal media on native |
| `src/utils/capacitorRuntime.ts` | **Added** |
| `src/utils/mediaMime.ts` | **Added** |
| `src/utils/homepagePresentation.ts` | Presentation helpers |
| `src/utils/sectionMediaUrl.ts` | Native S3 proxy rewrite (conflict resolved) |
| `src/utils/staticShellBackground.ts` | **Added** |

**Diffstat:** 16 files, +523 / −134 lines

---

## Preserved Android capabilities

| Capability | Source commit(s) | Status after merge |
|------------|------------------|-------------------|
| Android media delivery fixes | `c7ff1af` | Preserved |
| Android asset pruning | `4ed070d`, `17ba70b`, `d985686`, `95a99db` | Preserved (`prune-android-assets.mjs`) |
| Android Capacitor fixes | `11aa2f3`, `c7ff1af` | Preserved |
| Android APK/AAB signing | `11aa2f3` | Preserved (`build.gradle`) |
| Homepage rendering / contrast | `c7ff1af` | Preserved |
| Android video playback | `c7ff1af`, `BackgroundMedia.tsx` | Preserved |

---

## Risks and mitigations

| Risk | Severity | Mitigation |
|------|----------|------------|
| Learn video URL resolution differs between web and APK | Medium | Kept main `resolveLearnVideoUrl`; verify Learn playback on device in Phase 9 |
| Dual pruning scripts (`prune-capacitor-dist` + `prune-android-assets`) | Low | Run `npm run android:prepare:release` before release; confirm portal routes load |
| `retrofitAdminEdit` state still in `App.tsx` | Low | CMS admin UI removed on `main`; dead code path — address in Phase 5 CMS cleanup |
| Stashed WIP on old branch | Medium | `git stash list` — review `pre-reconciliation WIP` before discarding |
| `static-platform-migration` branch confusion | Low | Deprecate; use `main` or `android-static-reconcile` only |
| Production CORS only on `main` | Low | Already on merged base; verify API host in Capacitor build env |
| No APK/AAB built yet in this step | Expected | Phase 9–10: `npm run android:prepare:release` + Gradle release |

---

## Verification checklist (before APK/AAB)

- [ ] `npm install`
- [ ] `npm run build`
- [ ] `npm run android:prepare:release` (or `mobile:prepare` + `mobile:prune:android-assets`)
- [ ] `npx cap sync android`
- [ ] Device smoke: homepage video, Learn, PGBC PDF, portal iframe, disaster dashboard media
- [ ] Confirm no `file:///android_asset/` for content media
- [ ] Confirm offline/lightweight toggles absent in Settings

---

## Git state

```text
Branch:     android-static-reconcile
HEAD:       52796cf
Parent 1:   e655ed2 (main)
Parent 2:   c7ff1af (android-production-release)
Stash:      pre-reconciliation WIP (from android-production-release checkout)
```

To publish after validation:

```bash
git checkout main
git merge android-static-reconcile
git push origin main
```

Or open a PR from `android-static-reconcile` → `main` for review.

---

## Related documents

- `docs/BRANCH_RECONCILIATION_REPORT.md` — full three-branch audit
- Upcoming: `docs/MOBILE_STATIC_MIGRATION_AUDIT.md` (Phase 1)
