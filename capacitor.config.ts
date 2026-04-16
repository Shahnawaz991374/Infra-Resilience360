import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.resilience360.mobile',
  appName: 'Resilience360',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    cleartext: true,
    /** Allow in-app browser / video loads for HTTPS media (S3, APIs) inside WebView */
    allowNavigation: [
      'https://*.amazonaws.com',
      'https://*.s3.amazonaws.com',
      'https://pak-population-data.s3.amazonaws.com',
      'https://*.railway.app',
      'https://*.up.railway.app',
      'https://ndma.gov.pk',
      'https://earthquake.usgs.gov',
      'https://tile.openstreetmap.org',
    ],
  },
}

export default config
