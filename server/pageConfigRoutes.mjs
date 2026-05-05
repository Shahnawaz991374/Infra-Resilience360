/**
 * Canonical CMS public handlers for `server/index.mjs`.
 * Single re-export surface — implementation lives in `./controllers/cms.controller.mjs` (no duplicate logic).
 */
export {
  registerPageConfigRoutes,
  respondPublicCmsRead,
  respondPublicDisasterMediaPresign,
} from './controllers/cms.controller.mjs'
