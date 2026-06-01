# Settings Cleanup Report — Offline & Lightweight Mode Removal

**Date:** 2026-06-01  
**Scope:** UI cleanup only — remove Offline Mode and Lightweight Mode from Settings; preserve all other preferences and behavior.

---

## Summary

| Item | Result |
| --- | --- |
| Settings panel | Only **New interface** toggle remains (+ help text) |
| Offline Mode | Removed from UI and client state |
| Lightweight Mode | Removed from UI and client state |
| New Interface (`homeLayoutMode`) | Unchanged (`r360-home-layout` localStorage) |
| Theme / language / accessibility | Unchanged |
| `npm run build` | Pass (0 TypeScript errors) |

---

## Files modified

| File | Changes |
| --- | --- |
| `src/App.tsx` | Removed toggles, state, `savePreferences`, localStorage sync for offline/lightweight; app shell no longer applies `lightweight` class |
| `src/services/appStateSync.ts` | `SharedAppState` now only syncs `emergencyKitChecks` (server still accepts legacy fields) |
| `src/components/home/HomePageView.tsx` | Removed `isLightweight` prop and `lightweight` CSS class |
| `src/i18n/appLocale.ts` | Removed `offline` and `lightweight` locale strings (en + ur) |

**Not modified (intentional):**

- `server/index.mjs` — `/api/app/state` still sanitizes `offlineMode` / `lightweightMode` as `false` when absent (backward compatible with existing stored state files)
- `src/index.css` — `.lightweight` rules retained (unused; harmless)
- Android / Capacitor / S3 / static content — no changes

---

## Components modified

- **Settings section** (`App.tsx` → `section-settings` panel): two `switch-row` labels removed
- **HomePageView** (admin homepage editor shell): `isLightweight` prop removed
- **TopBarQuickControls**: unchanged (New Interface action already uses `homeLayoutCarouselToggle`)

---

## State removed

| Removed | Replacement |
| --- | --- |
| `isOfflineMode` / `setIsOfflineMode` | N/A (was never used for runtime logic beyond persistence) |
| `isLightweight` / `setIsLightweight` | Default: full UI (no `lightweight` class on `app-shell`) |
| `savePreferences(offline, lightweight)` | Deleted |

**Preserved:**

- `homeLayoutMode` (`grid` \| `carousel`) — **New interface** toggle
- `emergencyKitChecks` — readiness checklist sync via `appStateSync`
- Language, theme, role toolbar, navigation, media, static content

---

## LocalStorage keys removed

| Key | Action |
| --- | --- |
| `r360-offline` | No longer read/written; removed on app mount via `removeItem` |
| `r360-lightweight` | No longer read/written; removed on app mount via `removeItem` |

**Preserved keys:**

- `r360-home-layout` — New interface (carousel vs grid)
- `r360-emergency-kit-checks` — emergency kit checklist
- All other existing preference keys

---

## Behavior notes

- Users who previously enabled **Lightweight mode** will see the standard (non-lightweight) UI after refresh — animations and home card styling return to default.
- **Offline mode** had no separate runtime branch in the app; removal does not change media loading, S3 proxy, PWA caching, or service worker behavior.
- Shared app state API PUT from the client now sends only `{ emergencyKitChecks }`; server normalizes missing mode flags to `false`.

---

## Verification results

```bash
npm run build
# Exit code 0 — tsc + vite build successful
```

**Manual QA checklist:**

1. Open **Settings** — only **New interface** toggle and description visible
2. Toggle **New interface** — home layout switches grid ↔ carousel
3. Confirm theme, language, and top-bar controls still work
4. Spot-check homepage media (S3 proxy) and Learn video playback
5. No console errors related to missing `offline` / `lightweight` locale keys

---

## Success criteria

- [x] Offline Mode removed from Settings UI
- [x] Lightweight Mode removed from Settings UI
- [x] New Interface toggle preserved
- [x] No build errors
- [x] No Android / S3 / static content changes
