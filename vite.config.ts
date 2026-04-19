import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const configuredBase = process.env.VITE_BASE_PATH ?? '/'
const base = configuredBase.endsWith('/') ? configuredBase : `${configuredBase}/`

// https://vite.dev/config/
export default defineConfig({
  base,
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        admin: path.resolve(__dirname, 'admin.html'),
        adminHomepage: path.resolve(__dirname, 'admin-homepage.html'),
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg', 'icons/icon-maskable.svg', 'apple-touch-icon.svg'],
      manifest: {
        name: 'Resilience360',
        short_name: 'Resilience360',
        description: 'Infrastructure Safety & Disaster Engineering Toolkit',
        theme_color: '#1c6ea4',
        background_color: '#f4f7fb',
        display: 'standalone',
        orientation: 'portrait',
        scope: base,
        start_url: base,
        icons: [
          {
            src: `${base}icons/icon.svg`,
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: `${base}icons/icon-maskable.svg`,
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,json,woff2}'],
        maximumFileSizeToCacheInBytes: 60 * 1024 * 1024,
        navigateFallbackDenylist: [
          // Match with or without Vite base (e.g. /pgbc/ and /Resilience360/pgbc/)
          /\/material-hubs(?:\/|$)/,
          /\/retrofit-calculator(?:\/|$)/,
          /\/smart-construction(?:\/|$)/,
          /\/pgbc(?:\/|$)/,
          // Standalone portal bundle (iframe); do not serve main SPA fallback here
          /\/disaster-dashboard(?:\/|$)/,
          /\/content(?:\/|$)/,
          /\/api\/content(?:\/|$)/,
        ],
        runtimeCaching: [
          {
            urlPattern: /\/api\/(homepage-config|page-config|media)(?:\?|$)/i,
            handler: 'NetworkOnly',
          },
          {
            urlPattern: /\/api\/content\//i,
            handler: 'NetworkOnly',
          },
          {
            urlPattern: /^https:\/\/tile\.openstreetmap\.org\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'osm-tiles',
              expiration: {
                maxEntries: 220,
                maxAgeSeconds: 60 * 60 * 24 * 14,
              },
            },
          },
          {
            urlPattern: /\/api\/media\/s3\//i,
            handler: 'NetworkOnly',
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  server: {
    proxy: {
      '/api/ndma/advisories': {
        target: 'https://ndma.gov.pk',
        changeOrigin: true,
        secure: true,
        rewrite: () => '/advisories',
      },
      '/api/ndma/sitreps': {
        target: 'https://ndma.gov.pk',
        changeOrigin: true,
        secure: true,
        rewrite: () => '/sitreps',
      },
      '/api/ndma/projections': {
        target: 'https://ndma.gov.pk',
        changeOrigin: true,
        secure: true,
        rewrite: () => '/projection-impact-list_new',
      },
      '/api/pmd/rss': {
        target: 'https://cap-sources.s3.amazonaws.com',
        changeOrigin: true,
        secure: true,
        rewrite: () => '/pk-pmd-en/rss.xml',
      },
      '/content': {
        target: 'http://localhost:8787',
        changeOrigin: true,
        secure: false,
      },
      '/api': {
        target: 'http://localhost:8787',
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
