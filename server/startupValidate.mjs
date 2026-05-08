import { isS3CmsConfigured } from './s3CmsHelpers.mjs'

export function assertCriticalCmsHandlers(handlers) {
  const { registerPageConfigRoutes, respondPublicCmsRead, respondPublicDisasterMediaPresign } = handlers
  if (typeof registerPageConfigRoutes !== 'function') {
    throw new Error('[boot] registerPageConfigRoutes missing')
  }
  if (typeof respondPublicCmsRead !== 'function') {
    throw new Error('[boot] respondPublicCmsRead missing')
  }
  if (typeof respondPublicDisasterMediaPresign !== 'function') {
    throw new Error('[boot] respondPublicDisasterMediaPresign missing')
  }
}

export function logBootEnvironmentSummary() {
  const mongoUri = Boolean(String(process.env.MONGODB_URI ?? '').trim())
  const jwt = Boolean(String(process.env.JWT_SECRET ?? process.env.ACCESS_TOKEN_SECRET ?? '').trim())
  console.info('[boot] environment summary:', {
    MONGODB_URI: mongoUri ? 'set' : 'unset',
    JWT_SECRET: jwt ? 'set' : 'unset',
    S3_MEDIA_BUCKET: Boolean(String(process.env.S3_MEDIA_BUCKET ?? '').trim()) ? 'set' : 'unset',
    S3_PUBLIC_BASE_URL: Boolean(String(process.env.S3_PUBLIC_BASE_URL ?? '').trim()) ? 'set' : 'unset',
    s3ClientConfigured: isS3CmsConfigured(),
    PORT: process.env.PORT || '(default from NODE_ENV)',
    NODE_ENV: process.env.NODE_ENV || '(unset)',
  })
}
