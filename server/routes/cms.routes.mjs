import { registerHomepageConfigRoutes } from '../homepageConfigRoutes.mjs'
import { registerPageConfigRoutes, respondPublicCmsRead } from '../controllers/cms.controller.mjs'

export function registerEarlyPublicCmsRoutes(app) {
  app.get(
    '/api/cms',
    (req, _res, next) => {
      console.log('✅ /api/cms HIT')
      next()
    },
    respondPublicCmsRead,
  )
  app.get('/api/cms/', respondPublicCmsRead)
  app.get('/api/page-config', respondPublicCmsRead)
  app.get('/api/page-config/', respondPublicCmsRead)
}

/** Homepage + `/api` router (after admin surface routes are registered). */
export function registerCmsRoutes(app, deps) {
  registerHomepageConfigRoutes(app, deps)
  console.log('✅ Homepage config routes registered')
  registerPageConfigRoutes(app, deps)
  console.log('✅ Page config / media library routes registered')
}
