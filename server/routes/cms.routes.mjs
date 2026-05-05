import { registerHomepageConfigRoutes } from '../homepageConfigRoutes.mjs'
import { registerPageConfigRoutes } from '../controllers/cms.controller.mjs'

/**
 * Legacy hook: public GET `/api/cms`, `/api/page-config`, `/api/media/:disaster` are bound on `app`
 * in `server/index.mjs` immediately after `express.json()` (before `/api` router).
 */
export function registerEarlyPublicCmsRoutes(_app) {}

/** Homepage + `/api` router (after admin surface routes are registered). */
export function registerCmsRoutes(app, deps) {
  registerHomepageConfigRoutes(app, deps)
  console.log('✅ Homepage config routes registered')
  registerPageConfigRoutes(app, deps)
  console.log('✅ Page config / media library routes registered')
}
