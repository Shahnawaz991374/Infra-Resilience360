/**
 * Legacy hook: `GET /api/media/:disaster` is bound on `app` in `server/index.mjs`
 * immediately after `express.json()` (before `/api` router).
 */
export function registerMediaRoutes(_app) {}
