import { respondPublicDisasterMediaPresign } from '../controllers/cms.controller.mjs'

export function registerMediaRoutes(app) {
  app.get('/api/media/:disaster', respondPublicDisasterMediaPresign)
}
