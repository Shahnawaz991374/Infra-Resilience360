import { loadHomepageStaticDefaults } from './homepageStaticDefaults.mjs'
import { loadRetrofitCmsStaticDefaults } from './retrofitCmsStaticDefaults.mjs'

function nowIso() {
  return new Date().toISOString()
}

function createElement({ section, matchedId, type, content = {}, style = {}, media = {}, visibility = true, sourceRef = '' }) {
  return {
    meta: {
      section,
      matchedId,
      type,
      sourceRef,
      mappedAt: nowIso(),
    },
    content,
    style,
    media,
    visibility: {
      visible: visibility !== false,
    },
  }
}

export function getUnifiedCmsSchemaDefinition() {
  return {
    version: 'phase2-v1',
    description: 'Unified CMS mapping schema (read-only preparation).',
    elementShape: {
      content: {
        title: 'string | bilingual',
        subtitle: 'string | bilingual',
        text: 'string | bilingual',
        labels: 'record<string, string | bilingual>',
      },
      style: {
        colors: 'record<string, string>',
        typography: 'record<string, string | number>',
        spacing: 'record<string, string | number>',
        layout: 'record<string, string | number | boolean>',
      },
      media: {
        image: 'string',
        video: 'string',
        icon: 'string',
        gallery: 'array<string>',
      },
      visibility: {
        visible: 'boolean',
        roleMatrix: 'record<string, boolean>',
      },
      meta: {
        section: 'string',
        matchedId: 'string',
        type: 'content | style | media | dataset | portal',
        sourceRef: 'string',
      },
    },
  }
}

export function getCmsMappingDocuments() {
  const homepageDefaults = loadHomepageStaticDefaults()
  const retrofitDefaults = loadRetrofitCmsStaticDefaults()

  const roleOptions = ['Engineer / Planner', 'Contractor / Builder', 'Homeowner / Resident', 'Admin (Full Access)']
  const roleMatrix = {
    'Engineer / Planner': true,
    'Contractor / Builder': true,
    'Homeowner / Resident': true,
    'Admin (Full Access)': true,
  }

  return {
    globalShell: {
      section: 'globalShell',
      docKey: 'phase2-map-global-shell',
      elements: [
        createElement({
          section: 'globalShell',
          matchedId: 'brand-logo',
          type: 'media',
          sourceRef: 'src/App.tsx::/NDMA-logo.png',
          media: { image: '/NDMA-logo.png' },
        }),
        createElement({
          section: 'globalShell',
          matchedId: 'navbar-language-label',
          type: 'content',
          sourceRef: 'src/i18n/appLocale.ts::sections.language',
          content: { labels: { key: 'language' } },
        }),
        createElement({
          section: 'globalShell',
          matchedId: 'admin-shell-labels',
          type: 'content',
          sourceRef: 'src/admin/AdminAppShell.tsx',
          content: {
            labels: {
              title: 'Resilience360 Admin',
              navigationMode: 'Navigation mode',
              editMode: 'Edit mode',
              sync: 'Sync',
            },
          },
        }),
      ],
    },
    homepage: {
      section: 'homepage',
      docKey: 'phase2-map-homepage',
      defaults: homepageDefaults,
      elements: [
        createElement({
          section: 'homepage',
          matchedId: 'home-hero',
          type: 'content',
          sourceRef: 'src/data/homepageStaticDefaults.json::text',
          content: {
            title: homepageDefaults.text?.title ?? '',
            subtitle: homepageDefaults.text?.subtitle ?? '',
          },
        }),
        createElement({
          section: 'homepage',
          matchedId: 'home-cards',
          type: 'dataset',
          sourceRef: 'src/data/homepageStaticDefaults.json::cards',
          content: {
            cards: homepageDefaults.cards ?? [],
          },
          visibility: {
            visible: true,
            roleMatrix,
          },
        }),
        createElement({
          section: 'homepage',
          matchedId: 'home-role-grid',
          type: 'visibility',
          sourceRef: 'src/constants/homepageGrid.ts::homeSectionKeysByRole',
          content: {
            roleOptions,
            roleRouting: {
              sourceRef: 'src/constants/homepageGrid.ts::homeSectionKeysByRole',
            },
          },
        }),
      ],
    },
    learnTrain: {
      section: 'learn',
      docKey: 'phase2-map-learn',
      elements: [
        createElement({
          section: 'learn',
          matchedId: 'learn-video-catalog',
          type: 'dataset',
          sourceRef: 'Mongo learnTrain mapping (videos with title, summary, matchedId, url)',
          content: {
            seedFromSource: 'Mongo learnTrain mapping',
          },
          media: {
            gallery: [],
          },
        }),
        createElement({
          section: 'learn',
          matchedId: 'learn-card-icons',
          type: 'media',
          sourceRef: 'Mongo learnTrain mapping (iconMap)',
          media: {
            seedFromSource: 'Mongo learnTrain mapping',
          },
        }),
      ],
    },
    infraModels: {
      section: 'infraModels',
      docKey: 'phase2-map-infra-models',
      elements: [
        createElement({
          section: 'infraModels',
          matchedId: 'infra-model-dataset',
          type: 'dataset',
          sourceRef: 'src/App.tsx::preloadedInfraModelSpecs',
          content: {
            seedFromSource: 'src/App.tsx::preloadedInfraModelSpecs',
          },
        }),
        createElement({
          section: 'infraModels',
          matchedId: 'infra-model-pdf-map',
          type: 'media',
          sourceRef: 'src/App.tsx::modelPDFMap',
          media: {
            seedFromSource: 'src/App.tsx::modelPDFMap',
          },
        }),
      ],
    },
    riskMapsReadiness: {
      section: 'riskMaps-readiness',
      docKey: 'phase2-map-risk-readiness',
      elements: [
        createElement({
          section: 'riskMaps',
          matchedId: 'province-risk-table',
          type: 'dataset',
          sourceRef: 'src/App.tsx::provinceRisk',
          content: {
            seedFromSource: 'src/App.tsx::provinceRisk',
          },
        }),
        createElement({
          section: 'riskMaps',
          matchedId: 'district-centers',
          type: 'dataset',
          sourceRef: 'src/App.tsx::districtCenters',
          content: {
            seedFromSource: 'src/App.tsx::districtCenters',
          },
        }),
        createElement({
          section: 'riskMaps',
          matchedId: 'ndma-risk-atlas',
          type: 'dataset',
          sourceRef: 'src/data/ndmaRiskAtlas.ts::ndmaDistrictRiskProfiles',
          content: {
            seedFromSource: 'src/data/ndmaRiskAtlas.ts::ndmaDistrictRiskProfiles',
          },
        }),
        createElement({
          section: 'readiness',
          matchedId: 'default-readiness-recommendations',
          type: 'content',
          sourceRef: 'src/App.tsx::readiness default recommendation branches',
          content: {
            seedFromSource: 'src/App.tsx readiness recommendation defaults',
          },
        }),
      ],
    },
    retrofit: {
      section: 'retrofit',
      docKey: 'phase2-map-retrofit',
      defaults: retrofitDefaults,
      elements: [
        createElement({
          section: 'retrofit',
          matchedId: 'retrofit-pages',
          type: 'dataset',
          sourceRef: 'src/data/retrofitCmsStaticDefaults.json::pages',
          content: {
            pages: retrofitDefaults.pages ?? [],
          },
        }),
        createElement({
          section: 'retrofit',
          matchedId: 'retrofit-text-keys',
          type: 'content',
          sourceRef: 'public/admin/retrofitCmsTextKeys.json',
          content: {
            seedFromSource: 'public/admin/retrofitCmsTextKeys.json',
          },
        }),
      ],
    },
    portals: {
      section: 'portals',
      docKey: 'phase2-map-portals',
      elements: [
        createElement({
          section: 'portals',
          matchedId: 'pgbc-portal',
          type: 'portal',
          sourceRef: 'src/App.tsx::pgbcPortalSrc',
          content: {
            titleKey: 'portals.pgbcFrameTitle',
            sourceTemplate: '/pgbc/index.html',
          },
          visibility: { visible: true },
        }),
        createElement({
          section: 'portals',
          matchedId: 'material-hubs-portal',
          type: 'portal',
          sourceRef: 'src/App.tsx::materialHubsPortalSrc',
          content: {
            titleKey: 'portals.materialHubsFrameTitle',
            sourceTemplate: '/material-hubs/index.html',
          },
          visibility: { visible: true },
        }),
        createElement({
          section: 'portals',
          matchedId: 'retrofit-calculator-portal',
          type: 'portal',
          sourceRef: 'src/App.tsx::retrofitCalculatorPortalSrc',
          content: {
            titleKey: 'portals.retrofitCalculatorFrameTitle',
            sourceTemplate: '/retrofit-calculator/index.html',
          },
          visibility: { visible: true },
        }),
        createElement({
          section: 'portals',
          matchedId: 'smart-construction-portal',
          type: 'portal',
          sourceRef: 'src/App.tsx::smartConstructionPortalSrc',
          content: {
            titleKey: 'portals.smartConstructionFrameTitle',
            sourceTemplate: '/smart-construction/index.html',
          },
          visibility: { visible: true },
        }),
        createElement({
          section: 'portals',
          matchedId: 'disaster-dashboard-portal',
          type: 'portal',
          sourceRef: 'src/utils/portalNavigation.ts::buildDisasterDashboardPortalCandidates',
          content: {
            titleKey: 'portals.disasterDashboardFrameTitle',
            sourceTemplate: '/disaster-dashboard/index.html',
            sourceCandidates: ['/disaster-dashboard/index.html'],
          },
          visibility: { visible: true },
        }),
      ],
    },
  }
}

