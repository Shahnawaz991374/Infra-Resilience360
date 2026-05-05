import { respondPublicDisasterMediaPresign } from '../controllers/cms.controller.mjs'

/** Public disaster video presign (early `app` binding; same handler also mounted on `/api` router). */
export function registerMediaRoutes(app) {
  app.get('/api/media/:disaster', respondPublicDisasterMediaPresign)
}
