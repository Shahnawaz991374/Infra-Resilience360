import { registerCmsMongoRoutes } from '../cmsMongoRoutes.mjs'
import { registerRetrofitCmsRoutes } from '../retrofitCmsRoutes.mjs'
import { registerSectionContentRoutes } from '../sectionContentRoutes.mjs'
import { registerCmsMappingRoutes } from '../cmsMappingRoutes.mjs'

/**
 * Page-config Mongo writes (`upsertPageConfig`, legacy `mergeAndUpsertPageConfig`, `resolvePageKeyForCmsWrite`) live in
 * `admin.service.mjs` and are invoked from `registerPageConfigRoutes` in `cms.controller.mjs`
 * (same `/api/...` paths as before).
 */
export {
  mergeAndUpsertPageConfig,
  resolvePageKeyForCmsWrite,
  upsertPageConfig,
} from '../services/admin.service.mjs'

/**
 * Admin / structured CMS APIs (Mongo + S3 mutations) excluding homepage + page-config router
 * (those are registered via `registerCmsRoutes`).
 */
export function registerAdminRoutes(app, { requireAdminSession, repoRootDir }) {
  registerCmsMongoRoutes(app, { requireAdminSession })
  console.log('✅ CMS Mongo routes registered')
  registerRetrofitCmsRoutes(app, { requireAdminSession })
  console.log('✅ Retrofit CMS routes registered')
  registerSectionContentRoutes(app, {
    repoRootDir,
    requireAdminSession,
    skipManifestGet: true,
    skipLegacyContentAdmin: true,
  })
  console.log('✅ Section content routes registered')
  registerCmsMappingRoutes(app, { requireAdminSession })
  console.log('✅ CMS mapping routes registered')
}
