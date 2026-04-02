import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { jsPDF } from 'jspdf'
import {
  AlignmentType,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  TextRun,
} from 'docx'
import RiskMap from './components/RiskMap'
import ResponsiveQa from './components/ResponsiveQa'
import UserLocationMiniMap from './components/UserLocationMiniMap'
import { fetchLiveAlerts, type LiveAlert } from './services/alerts'
import { fetchPmdLiveSnapshot, type PmdLiveSnapshot } from './services/pmdLive'
import { buildApiTargets } from './services/apiBase'
import { analyzeBuildingWithVision, type VisionAnalysisResult } from './services/vision'
import { getMlRetrofitEstimate, type MlRetrofitEstimate } from './services/mlRetrofit'
import {
  fetchCommunityIssues,
  updateCommunityIssueStatus,
  type CommunityIssueRecord,
  type CommunityIssueStatus,
} from './services/communityIssues'
import {
  generateConstructionGuidance,
  generateGuidanceStepImages,
  type ConstructionGuidanceResult,
  type GuidanceStepImage,
} from './services/constructionGuidance'
import { fetchResilienceInfraModels, type InfraModel } from './services/infraModels'
import {
  fetchSharedGeneratedInfraModels,
  saveSharedGeneratedInfraModels,
  syncSharedInfraModelsToGitHub,
} from './services/infraModelsShared'
import {
  generateInfraModelResearchImages,
  generateStructuralDesignReport,
  researchInfraModel,
  type InfraResearchImage,
  type InfraResearchResult,
  type StructuralDesignReport,
} from './services/infraResearch'
import { askLocalAdvisory } from './services/advisory'
import {
  districtRiskLookupByName,
  findDistrictRiskProfile,
  listDistrictsByProvince,
  type DistrictRiskProfile,
} from './data/ndmaRiskAtlas'

const FireSafetyCalculator = lazy(() => import('./components/fire-safety/FireSafetyCalculator'))

const modelPDFMap: Record<string, string> = {
  'Bamboo Frame with Wattle and Daub': '/assets/models/bamboo-frame-wattle-daub.pdf',
  'Cement Bamboo Frame Structure': '/assets/models/cement-bamboo.pdf',
  'Confined Concrete Block Masonry Structure': '/assets/models/confined-concrete.pdf',
  'Earthbag Masonry Structure': '/assets/models/earthbag.pdf',
  'Elevated Flood Resilient House Structure': '/assets/models/elevated-flood.pdf',
  'Elevated Flood-Resilient Housing Cluster': '/assets/models/Elevated Flood Resilient House Structure Updated.pdf',
  'Floating Amphibious Structure': '/assets/models/floating-amphibious.pdf',
  'Fly Ash Masonry Structure': '/assets/models/fly-ash.pdf',
  'Geogrid Reinforced Retaining Wall Structure': '/assets/models/geogrid.pdf',
  'Light Gauge Steel House Structure': '/assets/models/light-gauge-steel.pdf',
  'Loh-Kaat Timber House Structure': '/assets/models/loh-kaat-timber.pdf',
  'Pre-Fabricated House Structure': '/assets/models/prefabricated.pdf',
  'Raised Plinth Flood Resilient House': '/assets/models/raised-plinth.pdf',
  'Rat Trap Bond Masonry Structure': '/assets/models/rat-trap.pdf',
  'Reinforced Adobe Brick Structure': '/assets/models/adobe-brick.pdf',
  'Timber Frame with Lath and Plaster': '/assets/models/timber-frame-lath-plaster.pdf',
}

const ModelBoardPdfViewer = memo(function ModelBoardPdfViewer({ selectedModelName }: { selectedModelName: string }) {
  const pdfPath = selectedModelName ? modelPDFMap[selectedModelName] : undefined

  useEffect(() => {
    console.log(selectedModelName, pdfPath)
  }, [selectedModelName, pdfPath])

  if (!pdfPath) return null

  return (
    <embed
      key={pdfPath}
      src={pdfPath}
      type="application/pdf"
      width="100%"
      height="500px"
      className="infra-model-board-pdf"
    />
  )
})

type Language = 'en' | 'ur'
type SectionKey =
  | 'bestPractices'
  | 'riskMaps'
  | 'designToolkit'
  | 'infraModels'
  | 'coePortal'
  | 'materialHubs'
  | 'pgbc'
  | 'retrofitCalculator'
  | 'costEstimator'
  | 'applyRegion'
  | 'readiness'
  | 'retrofit'
  | 'warning'
  | 'learn'
  | 'settings'

type RetrofitImageSeriesResult = {
  id: string
  fileName: string
  previewUrl: string
  summary: string
  defectCount: number
  inferredAreaSqft: number
  severityScore: number
  affectedAreaPercent: number
  estimatedCost: number
  recommendedScope: 'Basic' | 'Standard' | 'Comprehensive'
  damageLevel: 'Low' | 'Medium' | 'High'
  urgencyLevel: 'routine' | 'priority' | 'critical'
  visibility: 'excellent' | 'good' | 'fair' | 'poor'
}

type RetrofitGuidanceResult = {
  id: string
  fileName: string
  summary: string
  safetyNote: string
  visibility: 'excellent' | 'good' | 'fair' | 'poor'
  damageClassification: string[]
  severityLevel: 'Low' | 'Moderate' | 'High' | 'Critical'
  probableCauses: string[]
  riskAssessment: string[]
  retrofitMeasures: Array<{
    title: string
    applicability: string
    steps: string[]
    materials: string[]
    tools: string[]
    estimatedQuantities: string[]
  }>
  safetyPrecautions: string[]
  locationCostEstimate: {
    province: string
    city: string
    laborDailyPkr: number
    materialIndex: number
    logisticsIndex: number
    totalLowPkr: number
    totalHighPkr: number
    lineItems: string[]
  }
}

type RetrofitFinalEstimate = {
  estimateSource: 'ML Model' | 'Image-driven'
  province: string
  city: string
  imageCount: number
  totalAreaSqft: number
  durationWeeks: number
  totalCost: number
  minTotalCost: number
  maxTotalCost: number
  sqftRate: number
  locationFactor: number
  laborDaily: number
  materialIndex: number
  logisticsIndex: number
  equipmentIndex: number
  scope: 'Basic' | 'Standard' | 'Comprehensive'
  damageLevel: 'Low' | 'Medium' | 'High'
  urgencyLevel: 'routine' | 'priority' | 'critical'
  affectedAreaPercent: number
  severityScore: number
  mlModel?: string
  mlConfidence?: number
  guidance: string[]
}

type AlertFilterWindow = '24h' | '7d' | 'ongoing'

type HazardAlertOverlay = {
  id: string
  title: string
  type: 'Flood Warning' | 'Heavy Rain' | 'Earthquake' | 'Relief Point'
  severity: 'Low' | 'Medium' | 'High'
  advisory: string
  icon: string
  publishedAt: string
  isOngoing: boolean
  lat: number
  lng: number
}

type GlobalEarthquake = {
  id: string
  magnitude: number
  place: string
  time: string
  depthKm: number
  lat: number
  lng: number
  url: string
}

type HistoricalDisasterEvent = {
  id: string
  hazard: 'Flood' | 'Earthquake'
  title: string
  year: number
  lat: number
  lng: number
  extentKm: number
  livesLost: number
  economicCostUsdBn?: number
  affectedPeopleMillions?: number
  source: string
}

type CommunityIssueReport = CommunityIssueRecord

const emergencyKitChecklistItems = [
  'Drinking water (3-day supply)',
  'First aid kit and basic medicines',
  'Battery torch + power bank',
  'Important documents in waterproof pouch',
  'Emergency contacts list',
]

const communityIssueStatusOptions: CommunityIssueStatus[] = [
  'Submitted',
  'In Review',
  'In Progress',
  'Resolved',
  'Rejected',
]

const pakistanHistoricalDisasterEvents: HistoricalDisasterEvent[] = [
  {
    id: 'pk-eq-2005-kashmir',
    hazard: 'Earthquake',
    title: 'Kashmir Earthquake',
    year: 2005,
    lat: 34.49,
    lng: 73.63,
    extentKm: 130,
    livesLost: 87350,
    economicCostUsdBn: 5.2,
    affectedPeopleMillions: 3.5,
    source: 'Government of Pakistan / UN reports',
  },
  {
    id: 'pk-eq-2013-awaran',
    hazard: 'Earthquake',
    title: 'Awaran Earthquake',
    year: 2013,
    lat: 26.97,
    lng: 65.5,
    extentKm: 95,
    livesLost: 825,
    economicCostUsdBn: 0.25,
    source: 'USGS + provincial situation reports',
  },
  {
    id: 'pk-eq-2019-mirpur',
    hazard: 'Earthquake',
    title: 'Mirpur Earthquake',
    year: 2019,
    lat: 33.13,
    lng: 73.79,
    extentKm: 70,
    livesLost: 40,
    economicCostUsdBn: 0.09,
    source: 'NDMA / media-verified summaries',
  },
  {
    id: 'pk-flood-2010-super',
    hazard: 'Flood',
    title: 'Pakistan Super Floods',
    year: 2010,
    lat: 30.5,
    lng: 71.0,
    extentKm: 500,
    livesLost: 1985,
    economicCostUsdBn: 9.7,
    affectedPeopleMillions: 20,
    source: 'NDMA / World Bank / UN OCHA',
  },
  {
    id: 'pk-flood-2011-sindh',
    hazard: 'Flood',
    title: 'Sindh Floods',
    year: 2011,
    lat: 25.83,
    lng: 68.74,
    extentKm: 220,
    livesLost: 520,
    economicCostUsdBn: 2.0,
    affectedPeopleMillions: 9,
    source: 'Government of Sindh / UN humanitarian briefs',
  },
  {
    id: 'pk-flood-2014-chenab-jhelum',
    hazard: 'Flood',
    title: 'Jhelum-Chenab Basin Floods',
    year: 2014,
    lat: 32.5,
    lng: 74.2,
    extentKm: 170,
    livesLost: 367,
    economicCostUsdBn: 1.0,
    affectedPeopleMillions: 2.5,
    source: 'NDMA / PDMA Punjab / relief assessments',
  },
  {
    id: 'pk-flood-2022-monsoon',
    hazard: 'Flood',
    title: '2022 Monsoon Floods',
    year: 2022,
    lat: 26.2,
    lng: 68.5,
    extentKm: 380,
    livesLost: 1739,
    economicCostUsdBn: 30,
    affectedPeopleMillions: 33,
    source: 'NDMA + World Bank rapid damage assessment',
  },
]

const GLOBAL_EARTHQUAKE_FEED_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson'
const GLOBAL_EARTHQUAKE_FEED_URL_BACKUP = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson'
const GLOBAL_EARTHQUAKE_PROXY_PREFIX = 'https://api.allorigins.win/raw?url='

type LearnTrainingVideo = {
  id: string
  title: string
  summary: string
  fileName: string
}

const learnVideoIconById: Record<string, string> = {
  'flood-barriers': '🌊',
  'monsoon-damages': '☔',
  'global-best-practice': '🌍',
  'building-resilience-audit': '🏗️',
  'floodplain-recovery': '🏞️',
  'infra-damages': '🧱',
  'innovative-tech': '💡',
  'innovative-tech-sound': '🔊',
  'modular-bridge': '🛤️',
  'resilient-structures': '🌐',
  'stormwater-management': '💧',
  'arc-overview': '➕',
  'video-3': '🪖',
}

const learnTrainingVideos: LearnTrainingVideo[] = [
  {
    id: 'flood-barriers',
    title: 'Flood Protection & Barriers',
    summary: 'Practical barrier strategies and mitigation planning for flood-prone localities.',
    fileName: '1-FLOOD PROTECTION & BARRIERS LONG (9 Min).mp4',
  },
  {
    id: 'monsoon-damages',
    title: 'Monsoon 2025 Damages in Pakistan',
    summary: 'Damage patterns from monsoon events and key infrastructure lessons.',
    fileName: '2. Monson 2025 Damages In Pakistan fullforms.mp4',
  },
  {
    id: 'global-best-practice',
    title: 'Global Best Practice',
    summary: 'Short global resilience examples relevant for local adaptation in Pakistan.',
    fileName: '3-Global BEST Practice (3 min).mp4',
  },
  {
    id: 'building-resilience-audit',
    title: 'Building Resilience through Infra Audit',
    summary: 'How to assess critical assets and prioritize safety upgrades.',
    fileName: 'Building resilience through infra audit.mp4',
  },
  {
    id: 'floodplain-recovery',
    title: 'Floodplains Resilient Recovery',
    summary: 'Recovery and rebuilding approaches for floodplain communities.',
    fileName: 'Floodplains resilient recovery.mp4',
  },
  {
    id: 'infra-damages',
    title: 'Infrastructure Damages Overview',
    summary: 'Visual overview of common damage mechanisms and risk hotspots.',
    fileName: 'Infra damages.mp4',
  },
  {
    id: 'innovative-tech',
    title: 'Innovative Construction Technologies',
    summary: 'Construction technology options for safer and more durable infrastructure.',
    fileName: 'Innovative Construction Technologies - Final.mp4',
  },
  {
    id: 'innovative-tech-sound',
    title: 'Innovative Construction Technologies (Sound Added)',
    summary: 'Audio-enhanced version for training sessions and classroom delivery.',
    fileName: 'Innovative Construction Technologies - sound added .mp4',
  },
  {
    id: 'modular-bridge',
    title: 'Modular Bridge Video Animation',
    summary: 'Modular bridge concept animation for rapid deployment and resilience.',
    fileName: 'Modular Bridge Video Animation Final.mp4',
  },
  {
    id: 'resilient-structures',
    title: 'Resilient Structures against EQ & Floods',
    summary: 'Integrated design principles for earthquake and flood resilience.',
    fileName: 'Resilient Structures against EQ & Floods 23-08-24.mp4',
  },
  {
    id: 'stormwater-management',
    title: 'Stormwater Management & Permeable Pavement',
    summary: 'Drainage and permeable pavement techniques to reduce flooding impacts.',
    fileName: 'Stormwater mgt through improved drainage and permeable pavement tech.mp4',
  },
  {
    id: 'arc-overview',
    title: 'ARC Overview',
    summary: 'Supplementary resilience planning video for field awareness sessions.',
    fileName: 'arc.mp4',
  },
  {
    id: 'video-3',
    title: 'Field Training Video 3',
    summary: 'Additional field-focused training module for local teams.',
    fileName: 'video 3.mp4',
  },
]

const buildLearnVideoFileNameVariants = (fileName: string): string[] => {
  const extensionMatch = /\.([a-z0-9]+)$/i.exec(fileName)
  const extension = extensionMatch ? `.${extensionMatch[1].toLowerCase()}` : ''
  const stem = extension ? fileName.slice(0, -extension.length) : fileName
  const slugStem = stem
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()

  const slugFileName = slugStem ? `${slugStem}${extension || '.mp4'}` : fileName
  return [...new Set([fileName, slugFileName])]
}

const translations = {
  en: {
    appTitle: 'Resilience360 – Infrastructure Safety & Disaster Engineering Toolkit',
    logoText: 'R360',
    language: 'Language',
    navbarRole: 'Role',
    offline: 'Offline mode',
    lightweight: 'Lightweight mode',
    home: 'Home',
    sections: {
      bestPractices: '📘 Best Practices',
      riskMaps: '🗺️ Risk Zone Maps',
      designToolkit: '🏗️ Design Toolkit',
      infraModels: '🧱 Resilience Infra Models',
      coePortal: '🎓 COE Training Portal',
      materialHubs: '🏗️ Material Hubs',
      pgbc: '🏛️ PGBC Portal',
      retrofitCalculator: '🧮 Retrofit Calculator',
      costEstimator: '💰 Cost Estimator',
      applyRegion: '📍 Construct in my Region',
      readiness: '📊 Readiness Calculator',
      retrofit: '🧰 Retrofit Guide',
      warning: '📢 Early Warning System',
      learn: '📚 Learn & Train',
      settings: '⚙️ Settings',
    },
  },
  ur: {
    appTitle: 'ریزیلینس360 – بنیادی ڈھانچے کی حفاظت اور ڈیزاسٹر انجینئرنگ ٹول کٹ',
    logoText: 'آر360',
    language: 'زبان',
    navbarRole: 'کردار',
    offline: 'آف لائن موڈ',
    lightweight: 'لائٹ ویٹ موڈ',
    home: 'ہوم',
    sections: {
      bestPractices: '📘 بہترین طریقہ کار',
      riskMaps: '🗺️ رسک زون میپس',
      designToolkit: '🏗️ ڈیزائن ٹول کٹ',
      infraModels: '🧱 ریزیلینس انفرا ماڈلز',
      coePortal: '🎓 سی او ای ٹریننگ پورٹل',
      materialHubs: '🏗️ میٹریل ہبز',
      pgbc: '🏛️ پی جی بی سی پورٹل',
      retrofitCalculator: '🧮 ریٹروفٹ کیلکولیٹر',
      costEstimator: '💰 لاگت کا تخمینہ',
      applyRegion: '📍 اپنے علاقے میں تعمیر',
      readiness: '📊 تیاری کیلکولیٹر',
      retrofit: '🧰 ریٹروفٹ گائیڈ',
      warning: '📢 ابتدائی وارننگ سسٹم',
      learn: '📚 سیکھیں اور تربیت',
      settings: '⚙️ سیٹنگز',
    },
  },
} as const

const provinceRisk: Record<string, { earthquake: string; flood: string; infraRisk: string; landslide: string }> = {
  Punjab: { earthquake: 'Medium', flood: 'High', infraRisk: 'High', landslide: 'Low' },
  Sindh: { earthquake: 'Low', flood: 'Very High', infraRisk: 'Very High', landslide: 'Low' },
  Balochistan: { earthquake: 'High', flood: 'Medium', infraRisk: 'High', landslide: 'Medium' },
  KP: { earthquake: 'High', flood: 'High', infraRisk: 'High', landslide: 'High' },
  GB: { earthquake: 'Very High', flood: 'Medium', infraRisk: 'High', landslide: 'High' },
  AJK: { earthquake: 'Very High', flood: 'Medium', infraRisk: 'High', landslide: 'High' },
  ICT: { earthquake: 'Medium', flood: 'Medium', infraRisk: 'Medium', landslide: 'Low' },
}

const pakistanCitiesByProvince: Record<string, string[]> = {
  Punjab: [
    'Lahore',
    'Rawalpindi',
    'Faisalabad',
    'Multan',
    'Gujranwala',
    'Sialkot',
    'Sargodha',
    'Bahawalpur',
    'Rahim Yar Khan',
    'Dera Ghazi Khan',
    'Sahiwal',
    'Kasur',
  ],
  Sindh: ['Karachi', 'Hyderabad', 'Sukkur', 'Larkana', 'Mirpur Khas', 'Nawabshah', 'Khairpur', 'Thatta', 'Badin'],
  Balochistan: ['Quetta', 'Gwadar', 'Turbat', 'Khuzdar', 'Chaman', 'Sibi', 'Zhob'],
  KP: ['Peshawar', 'Mardan', 'Swat', 'Abbottabad', 'Kohat', 'Bannu', 'Dera Ismail Khan', 'Chitral', 'Mansehra'],
  GB: ['Gilgit', 'Skardu', 'Hunza', 'Ghizer', 'Diamer', 'Ghanche', 'Astore'],
}

type CityRateProfile = {
  laborDaily: number
  materialIndex: number
  logisticsIndex: number
  equipmentIndex?: number
}

const cityRateByProvince: Record<string, Record<string, CityRateProfile>> = {
  Punjab: {
    Lahore: { laborDaily: 3200, materialIndex: 1.1, logisticsIndex: 1.02 },
    Rawalpindi: { laborDaily: 3050, materialIndex: 1.08, logisticsIndex: 1.03 },
    Faisalabad: { laborDaily: 2800, materialIndex: 1.03, logisticsIndex: 1.01 },
    Multan: { laborDaily: 2750, materialIndex: 1.02, logisticsIndex: 1.01 },
    Gujranwala: { laborDaily: 2850, materialIndex: 1.04, logisticsIndex: 1.01 },
    Sialkot: { laborDaily: 2900, materialIndex: 1.05, logisticsIndex: 1.02 },
    Sargodha: { laborDaily: 2650, materialIndex: 1.01, logisticsIndex: 1 },
    Bahawalpur: { laborDaily: 2600, materialIndex: 1, logisticsIndex: 1.02 },
    'Rahim Yar Khan': { laborDaily: 2550, materialIndex: 0.99, logisticsIndex: 1.03 },
    'Dera Ghazi Khan': { laborDaily: 2520, materialIndex: 0.98, logisticsIndex: 1.04 },
    Sahiwal: { laborDaily: 2580, materialIndex: 0.99, logisticsIndex: 1.01 },
    Kasur: { laborDaily: 2620, materialIndex: 1, logisticsIndex: 1.01 },
  },
  Sindh: {
    Karachi: { laborDaily: 3500, materialIndex: 1.16, logisticsIndex: 1.04 },
    Hyderabad: { laborDaily: 2900, materialIndex: 1.07, logisticsIndex: 1.03 },
    Sukkur: { laborDaily: 2850, materialIndex: 1.05, logisticsIndex: 1.04 },
    Larkana: { laborDaily: 2750, materialIndex: 1.03, logisticsIndex: 1.05 },
    'Mirpur Khas': { laborDaily: 2680, materialIndex: 1.01, logisticsIndex: 1.05 },
    Nawabshah: { laborDaily: 2700, materialIndex: 1.02, logisticsIndex: 1.04 },
    Khairpur: { laborDaily: 2660, materialIndex: 1.01, logisticsIndex: 1.04 },
    Thatta: { laborDaily: 2720, materialIndex: 1.03, logisticsIndex: 1.06 },
    Badin: { laborDaily: 2700, materialIndex: 1.02, logisticsIndex: 1.06 },
  },
  Balochistan: {
    Quetta: { laborDaily: 3150, materialIndex: 1.12, logisticsIndex: 1.12 },
    Gwadar: { laborDaily: 3300, materialIndex: 1.17, logisticsIndex: 1.18 },
    Turbat: { laborDaily: 3000, materialIndex: 1.1, logisticsIndex: 1.15 },
    Khuzdar: { laborDaily: 2920, materialIndex: 1.08, logisticsIndex: 1.14 },
    Chaman: { laborDaily: 2880, materialIndex: 1.09, logisticsIndex: 1.16 },
    Sibi: { laborDaily: 2850, materialIndex: 1.07, logisticsIndex: 1.15 },
    Zhob: { laborDaily: 2820, materialIndex: 1.06, logisticsIndex: 1.16 },
  },
  KP: {
    Peshawar: { laborDaily: 3050, materialIndex: 1.09, logisticsIndex: 1.08 },
    Mardan: { laborDaily: 2850, materialIndex: 1.04, logisticsIndex: 1.06 },
    Swat: { laborDaily: 2950, materialIndex: 1.07, logisticsIndex: 1.11 },
    Abbottabad: { laborDaily: 3000, materialIndex: 1.08, logisticsIndex: 1.1 },
    Kohat: { laborDaily: 2800, materialIndex: 1.03, logisticsIndex: 1.08 },
    Bannu: { laborDaily: 2750, materialIndex: 1.02, logisticsIndex: 1.09 },
    'Dera Ismail Khan': { laborDaily: 2780, materialIndex: 1.03, logisticsIndex: 1.08 },
    Chitral: { laborDaily: 2980, materialIndex: 1.09, logisticsIndex: 1.14 },
    Mansehra: { laborDaily: 2900, materialIndex: 1.06, logisticsIndex: 1.11 },
  },
  GB: {
    Gilgit: { laborDaily: 3250, materialIndex: 1.15, logisticsIndex: 1.2 },
    Skardu: { laborDaily: 3350, materialIndex: 1.18, logisticsIndex: 1.23 },
    Hunza: { laborDaily: 3320, materialIndex: 1.17, logisticsIndex: 1.24 },
    Ghizer: { laborDaily: 3200, materialIndex: 1.14, logisticsIndex: 1.22 },
    Diamer: { laborDaily: 3180, materialIndex: 1.13, logisticsIndex: 1.23 },
    Ghanche: { laborDaily: 3300, materialIndex: 1.17, logisticsIndex: 1.24 },
    Astore: { laborDaily: 3220, materialIndex: 1.14, logisticsIndex: 1.22 },
  },
}

const deriveEquipmentIndex = (cityRate: CityRateProfile): number => {
  if (typeof cityRate.equipmentIndex === 'number') {
    return cityRate.equipmentIndex
  }
  const derived = cityRate.materialIndex * 0.4 + cityRate.logisticsIndex * 0.6
  return Math.max(0.95, Math.min(1.35, Number(derived.toFixed(2))))
}

const coastalCities = new Set(['Karachi', 'Thatta', 'Badin', 'Gwadar'])

const cityHazardOverrides: Record<
  string,
  {
    seismicZone: number
    floodDepth100y: number
    liquefaction: 'Low' | 'Medium' | 'High'
  }
> = {
  Lahore: { seismicZone: 2, floodDepth100y: 0.7, liquefaction: 'Low' },
  Karachi: { seismicZone: 2, floodDepth100y: 1.9, liquefaction: 'Medium' },
  Peshawar: { seismicZone: 4, floodDepth100y: 1.2, liquefaction: 'Medium' },
  Quetta: { seismicZone: 5, floodDepth100y: 0.8, liquefaction: 'Medium' },
  Gilgit: { seismicZone: 5, floodDepth100y: 0.6, liquefaction: 'Low' },
  Skardu: { seismicZone: 5, floodDepth100y: 0.7, liquefaction: 'Low' },
  Thatta: { seismicZone: 2, floodDepth100y: 2.2, liquefaction: 'High' },
  Gwadar: { seismicZone: 3, floodDepth100y: 1.4, liquefaction: 'Medium' },
  Swat: { seismicZone: 4, floodDepth100y: 1.1, liquefaction: 'Low' },
  Hyderabad: { seismicZone: 2, floodDepth100y: 1.5, liquefaction: 'Medium' },
}

const getHazardOverlay = (province: string, city: string) => {
  const fallbackByProvince: Record<string, { seismicZone: number; floodDepth100y: number; liquefaction: 'Low' | 'Medium' | 'High' }> = {
    Punjab: { seismicZone: 2, floodDepth100y: 0.9, liquefaction: 'Low' },
    Sindh: { seismicZone: 2, floodDepth100y: 1.7, liquefaction: 'Medium' },
    Balochistan: { seismicZone: 4, floodDepth100y: 1.1, liquefaction: 'Medium' },
    KP: { seismicZone: 4, floodDepth100y: 1.2, liquefaction: 'Medium' },
    GB: { seismicZone: 5, floodDepth100y: 0.7, liquefaction: 'Low' },
  }

  return cityHazardOverrides[city] ?? fallbackByProvince[province] ?? fallbackByProvince.Punjab
}

const BUILD_VERSION_LABEL = String(import.meta.env.VITE_BUILD_VERSION ?? 'local').slice(0, 7)

const homeSectionKeys: SectionKey[] = [
  'retrofit',
  'costEstimator',
  'infraModels',
  'designToolkit',
  'materialHubs',
  'readiness',
  'pgbc',
  'bestPractices',
  'riskMaps',
  'learn',
]

const homeCardMeta: Record<
  SectionKey,
  {
    icon: string
    title: string
    subtitle: string
    tone: string
  }
> = {
  bestPractices: {
    icon: '📘',
    title: 'Best Practices',
    subtitle: 'Global Infrastructure Solutions',
    tone: 'tone-a',
  },
  riskMaps: {
    icon: '🌍',
    title: 'Live Earthquake Alerts',
    subtitle: 'View Live Earthquake Alerts',
    tone: 'tone-b',
  },
  designToolkit: {
    icon: '🏗️',
    title: 'Design Toolkit',
    subtitle: 'Tools for Engineers',
    tone: 'tone-c',
  },
  infraModels: {
    icon: '🧱',
    title: 'Resilience Infra Models',
    subtitle: 'AI Visual Catalog',
    tone: 'tone-d',
  },
  coePortal: {
    icon: '🎓',
    title: 'COE Training Portal',
    subtitle: 'Enroll in COE Lectures',
    tone: 'tone-h',
  },
  materialHubs: {
    icon: '🏗️',
    title: 'Material Hubs',
    subtitle: 'Digital Material Hub Portal',
    tone: 'tone-b',
  },
  pgbc: {
    icon: '🏛️',
    title: 'Building Codes',
    subtitle: 'Sustainable Building Standards',
    tone: 'tone-c',
  },
  retrofitCalculator: {
    icon: '🧮',
    title: 'Retrofit Calculator',
    subtitle: 'AI Defect Cost Workflow',
    tone: 'tone-f',
  },
  costEstimator: {
    icon: '💰',
    title: 'Cost Estimator',
    subtitle: 'Project Cost Analysis Tool',
    tone: 'tone-f',
  },
  applyRegion: {
    icon: '📍',
    title: 'Construct in my Region',
    subtitle: 'District-Specific Guidance',
    tone: 'tone-d',
  },
  readiness: {
    icon: '📊',
    title: 'Readiness Calculator',
    subtitle: 'Assess Your Preparedness',
    tone: 'tone-e',
  },
  retrofit: {
    icon: '🧰',
    title: 'Retrofit Guide',
    subtitle: 'Upgrade Existing Structures',
    tone: 'tone-f',
  },
  warning: {
    icon: '📢',
    title: 'Early Warning System',
    subtitle: 'Get Real-Time Alerts',
    tone: 'tone-g',
  },
  learn: {
    icon: '📚',
    title: 'Learn & Train',
    subtitle: 'Guides, Courses, Videos',
    tone: 'tone-h',
  },
  settings: {
    icon: '⚙️',
    title: 'Settings',
    subtitle: 'Manage Preferences',
    tone: 'tone-e',
  },
}

const globalPracticeLibrary: Record<
  'flood' | 'earthquake',
  Array<{
    title: string
    region: string
    summary: string
    bcr: string
    steps: string[]
  }>
> = {
  flood: [
    {
      title: 'Raised Plinth and Flood-Resistant Envelope',
      region: 'Bangladesh Delta Housing',
      summary: 'Raised habitable floor with water-resistant lower envelope and rapid-drain edge channels.',
      bcr: '2.8',
      steps: ['Set flood design level', 'Raise plinth with compacted fill', 'Apply water-resistant coatings and drainage apron'],
    },
    {
      title: 'Backflow Prevention + Pump Sump',
      region: 'Netherlands Urban Blocks',
      summary: 'Stops sewer backflow and keeps critical rooms dry during surge and intense rainfall.',
      bcr: '2.2',
      steps: ['Install backflow valves', 'Create sump pit at low point', 'Provide dual power for pump operation'],
    },
    {
      title: 'Flood-Compatible Ground Storey Strategy',
      region: 'Thailand Riverside Communities',
      summary: 'Sacrificial/use-flexible ground floor with protected utilities and vertical evacuation route.',
      bcr: '2.5',
      steps: ['Relocate electrical panels upward', 'Use flood-compatible finishes', 'Mark vertical evacuation path'],
    },
    {
      title: 'Embankment Toe Protection + Drainage',
      region: 'Pakistan Indus Belt Pilots',
      summary: 'Combines slope protection and toe drainage to reduce erosion and approach failures.',
      bcr: '3.0',
      steps: ['Stabilize slope toe', 'Install sub-drain lines', 'Add vegetative cover for erosion control'],
    },
    {
      title: 'Critical Utility Elevation Protocol',
      region: 'US Gulf Coast Schools',
      summary: 'Elevates transformers, control panels, and backup systems above flood design level.',
      bcr: '3.3',
      steps: ['Audit utility points', 'Raise and anchor systems', 'Test post-flood quick-restart protocol'],
    },
    {
      title: 'Perimeter Detention and Controlled Outflow',
      region: 'Singapore Urban Resilience Sites',
      summary: 'Short-term detention with controlled release lowers local flood peak around buildings.',
      bcr: '2.6',
      steps: ['Create detention pockets', 'Install controlled outflow points', 'Maintain desilting schedule'],
    },
    {
      title: 'Amphibious Foundation Retrofit',
      region: 'Netherlands Maas Communities',
      summary: 'Buoyant foundation guidance allows controlled vertical movement during flood surge while anchored in place.',
      bcr: '3.1',
      steps: ['Assess flood rise envelope', 'Install buoyant platform and vertical guideposts', 'Protect flexible utility connections'],
    },
    {
      title: 'Deployable Flood Barrier Gate System',
      region: 'Germany Rhine Industrial Blocks',
      summary: 'Rapid-install panel barriers shield critical entry points and utility corridors during flash flood warnings.',
      bcr: '2.7',
      steps: ['Map vulnerable openings', 'Pre-stage modular barriers', 'Run deployment drills before monsoon peaks'],
    },
    {
      title: 'Green-Blue Sponge Streets',
      region: 'China Sponge City Program',
      summary: 'Permeable paving, bioswales, and pocket retention reduce street flooding and improve infiltration.',
      bcr: '2.9',
      steps: ['Replace impermeable lanes in phases', 'Add bioswale strips with native species', 'Schedule debris and sediment maintenance'],
    },
    {
      title: 'Floating Emergency Utility Pods',
      region: 'Japan Coastal Municipalities',
      summary: 'Floating/raised utility pods preserve emergency power, water treatment, and communication during inundation.',
      bcr: '3.0',
      steps: ['Identify critical utility loads', 'Raise or float pod modules', 'Validate emergency transfer and restart protocol'],
    },
    {
      title: 'Smart Pump Station with IoT Gate Control',
      region: 'South Korea Smart Flood Control',
      summary: 'Sensor-driven pump and sluice coordination cuts local backflow and urban flood duration.',
      bcr: '2.8',
      steps: ['Install water-level sensors', 'Automate pump/gate trigger thresholds', 'Maintain manual override for outages'],
    },
    {
      title: 'Flood-Resilient School Compound Layout',
      region: 'Philippines Typhoon Adaptation Schools',
      summary: 'Campus zoning places refuge, WASH, and lifeline systems at safer elevations for continuity.',
      bcr: '3.2',
      steps: ['Zone high-priority functions by elevation', 'Raise WASH and power controls', 'Mark protected evacuation circulation'],
    },
  ],
  earthquake: [
    {
      title: 'Masonry Confinement Bands Upgrade',
      region: 'Nepal Seismic Reconstruction',
      summary: 'Lintel/plinth/roof bands plus corner reinforcement to prevent brittle wall failures.',
      bcr: '3.4',
      steps: ['Install ring bands', 'Anchor corners and junctions', 'Retrofit openings with lintel confinement'],
    },
    {
      title: 'Soft-Storey RC Frame Strengthening',
      region: 'Turkey School Retrofit Program',
      summary: 'Column jacketing and infill/shear elements for drift control at weak storeys.',
      bcr: '3.6',
      steps: ['Identify weak bays', 'Apply jacketing with confinement ties', 'Add targeted shear walls'],
    },
    {
      title: 'Roof-to-Wall Anchorage and Diaphragm Ties',
      region: 'Chile Mid-Rise Housing',
      summary: 'Improves load path continuity and reduces out-of-plane wall collapse.',
      bcr: '3.1',
      steps: ['Check anchorage continuity', 'Install tie rods/connectors', 'Verify diaphragm action'],
    },
    {
      title: 'Bridge Approach Seismic Joint Retrofit',
      region: 'Japan Transport Corridors',
      summary: 'Joint restrainers and bearing upgrades reduce displacement and impact damage.',
      bcr: '3.8',
      steps: ['Retrofit restrainers', 'Upgrade bearings', 'Validate expansion and movement limits'],
    },
    {
      title: 'Non-Structural Hazard Mitigation Package',
      region: 'California Hospital Programs',
      summary: 'Secures parapets, equipment, and overhead services to cut injury/disruption risk.',
      bcr: '2.9',
      steps: ['Inventory non-structural hazards', 'Anchor equipment/services', 'Run shake scenario checks'],
    },
    {
      title: 'Performance-Based Retrofit Prioritization',
      region: 'New Zealand Public Assets',
      summary: 'Prioritizes interventions by life-safety and downtime impact with phased budgets.',
      bcr: '3.2',
      steps: ['Score life-safety hotspots', 'Assign phased retrofit packages', 'Track compliance after each phase'],
    },
    {
      title: 'Base Isolation for Critical Buildings',
      region: 'Japan Essential Facilities Program',
      summary: 'Isolation bearings reduce transfer of seismic forces to superstructure and equipment.',
      bcr: '4.0',
      steps: ['Screen candidate critical buildings', 'Design bearing system and moat gaps', 'Commission monitoring and maintenance plan'],
    },
    {
      title: 'Buckling-Restrained Braced Frame Retrofit',
      region: 'United States Hospital Seismic Upgrades',
      summary: 'BRB systems provide stable energy dissipation and improved drift control under strong shaking.',
      bcr: '3.7',
      steps: ['Identify weak lateral bays', 'Install BRB braces with collector continuity', 'Verify story-drift and connection performance'],
    },
    {
      title: 'Steel Damper Wall Retrofit',
      region: 'Taiwan High-Rise Seismic Program',
      summary: 'Supplemental damping walls absorb seismic energy and limit non-structural damage.',
      bcr: '3.5',
      steps: ['Place dampers at high-response floors', 'Anchor to primary frame', 'Inspect damper condition after events'],
    },
    {
      title: 'Rocking Wall + Post-Tensioned Core System',
      region: 'New Zealand Low-Damage Design',
      summary: 'Self-centering systems reduce residual drift and post-earthquake downtime.',
      bcr: '3.9',
      steps: ['Model self-centering demand', 'Install post-tensioned rocking elements', 'Validate recentering in design checks'],
    },
    {
      title: 'Lifeline Utility Seismic Restraint Package',
      region: 'Chile Critical Infrastructure Standards',
      summary: 'Seismic restraints for MEP pipelines, tanks, and cable trays protect essential operations.',
      bcr: '3.3',
      steps: ['Inventory critical utility runs', 'Add braces and flexible joints', 'Perform shake-ready inspection checklist'],
    },
    {
      title: 'Masonry Infill Decoupling Retrofit',
      region: 'Italy School Safety Retrofit',
      summary: 'Controlled infill-frame interaction reduces brittle failures and falling hazards.',
      bcr: '3.4',
      steps: ['Map vulnerable infill panels', 'Introduce decoupling gaps/connectors', 'Strengthen panel anchorage and edge details'],
    },
  ],
}

const bestPracticeImageModules = import.meta.glob('./assets/best-practices/*.{jpg,png}', {
  eager: true,
  import: 'default',
}) as Record<string, string>

const toBestPracticeSlug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

const getBestPracticeImage = (title: string) =>
  bestPracticeImageModules[`./assets/best-practices/${toBestPracticeSlug(title)}.jpg`] ??
  bestPracticeImageModules[`./assets/best-practices/${toBestPracticeSlug(title)}.png`] ??
  ''

const infraModelImageModules = import.meta.glob('./assets/infra-models/*.{jpg,png}', {
  eager: true,
  import: 'default',
}) as Record<string, string>

const toInfraModelSlug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

const resolveInfraModelAssetWithExtensions = (
  modules: Record<string, string>,
  directory: string,
  candidates: string[],
  extensions: string[],
) => {
  const uniqueCandidates = [...new Set(candidates.filter((candidate) => candidate.trim().length > 0))]

  for (const candidate of uniqueCandidates) {
    for (const extension of extensions) {
      const asset = modules[`./assets/${directory}/${candidate}.${extension}`]
      if (asset) return asset
    }
  }

  return ''
}

const resolveInfraModelAsset = (modules: Record<string, string>, directory: string, candidates: string[]) =>
  resolveInfraModelAssetWithExtensions(modules, directory, candidates, ['png', 'jpg'])

const getInfraModelImage = (id: string, title?: string) =>
  resolveInfraModelAsset(infraModelImageModules, 'infra-models', [id, toInfraModelSlug(id), toInfraModelSlug(title ?? '')])

const getInfraModelCardIcon = (model: Pick<InfraModel, 'id' | 'title'>) => {
  const signature = `${model.id} ${model.title}`.toLowerCase()
  if (signature.includes('flood')) return '🏠'
  if (signature.includes('school')) return '🏫'
  if (signature.includes('bridge')) return '🌉'
  if (signature.includes('shelter')) return '🛟'
  if (signature.includes('health')) return '🏥'
  if (signature.includes('water')) return '💧'
  if (signature.includes('utility')) return '⚡'
  if (signature.includes('drainage') || signature.includes('sponge')) return '🛣️'
  if (signature.includes('market')) return '🏬'
  if (signature.includes('eoc') || signature.includes('operations')) return '📡'
  return '🏗️'
}

const preloadedInfraModelSpecs: Omit<InfraModel, 'imageDataUrl'>[] = [
  {
    id: 'flood-housing-cluster-pk',
    title: 'Elevated Flood-Resilient Housing Cluster',
    description: 'Neighborhood housing cluster with raised plinths, safe egress lanes, and flood-compatible lower levels.',
    features: ['Raised plinth blocks and dry refuge deck', 'Flood-compatible ground floor detailing', 'Protected lifeline utility shafts'],
    advantagesPakistan: ['Suitable for riverine settlements in Sindh/South Punjab', 'Cuts repetitive household flood losses', 'Faster re-occupancy after inundation'],
  },
  {
    id: 'seismic-school-block-pk',
    title: 'Ductile Seismic School Block Retrofit',
    description: 'Public school strengthening package with confined elements and safe evacuation circulation.',
    features: ['Column/beam confinement strengthening', 'Masonry infill anchorage strategy', 'Non-structural seismic hazard restraint'],
    advantagesPakistan: ['Improves school safety in KP and GB', 'Supports phased district retrofit programs', 'Reduces disruption after seismic events'],
  },
  {
    id: 'bridge-approach-resilience-pk',
    title: 'Bridge Approach and Embankment Resilience Model',
    description: 'Approach slab, toe protection, and drainage model for bridge connectivity during floods and quakes.',
    features: ['Scour-resistant toe protection', 'Controlled drainage and erosion barriers', 'Seismic joint movement safety detailing'],
    advantagesPakistan: ['Protects evacuation and trade routes', 'Reduces emergency access failures', 'Lower lifecycle maintenance burden'],
  },
  {
    id: 'community-shelter-hub-pk',
    title: 'Community Multi-Hazard Shelter Hub',
    description: 'Dual-use community shelter with resilient core, emergency power/water, and warning support systems.',
    features: ['Hardened shelter core with safe capacity layout', 'Backup power-water-communications room', 'Accessible evacuation ramp/circulation'],
    advantagesPakistan: ['Supports UC-level emergency planning', 'Useful for daily community services', 'Improves last-mile response readiness'],
  },
  {
    id: 'flood-health-post-pk',
    title: 'Flood-Safe Primary Health Post Model',
    description: 'Health post with raised clinical areas and protected medicine/cold-chain services.',
    features: ['Raised treatment and storage areas', 'Backflow-safe sanitation routing', 'Protected emergency access path'],
    advantagesPakistan: ['Keeps basic care running during floods', 'Reduces medicine spoilage losses', 'Improves continuity in vulnerable districts'],
  },
  {
    id: 'resilient-waterpoint-pk',
    title: 'Resilient Community Water Point Model',
    description: 'Flood- and quake-aware public water point with protected pump controls and anchored system layout.',
    features: ['Raised/anchored pump and control units', 'Drainage apron and contamination barrier', 'Quick-repair modular component access'],
    advantagesPakistan: ['Improves safe water availability post-disaster', 'Lower contamination risk after floods', 'Easier local maintenance by municipal teams'],
  },
  {
    id: 'lifeline-utility-corridor-pk',
    title: 'Seismic-Resilient Lifeline Utility Corridor',
    description: 'Utility corridor package for water, power, and telecom with seismic restraints and flexible joints.',
    features: ['Seismic braces for utility runs', 'Flexible joint transition sections', 'Critical valve and panel anchorage'],
    advantagesPakistan: ['Reduces service interruption during earthquakes', 'Protects critical urban systems', 'Supports rapid post-event restoration'],
  },
  {
    id: 'sponge-street-drainage-pk',
    title: 'Urban Sponge Street and Drainage Retrofit',
    description: 'Permeable paving + bioswale + retention pocket model for dense flood-prone neighborhoods.',
    features: ['Permeable roadside surface sections', 'Bioswale and sediment trap chain', 'Controlled outflow retention chambers'],
    advantagesPakistan: ['Reduces urban waterlogging duration', 'Improves monsoon drainage performance', 'Adaptable to phased municipal upgrading'],
  },
  {
    id: 'resilient-market-block-pk',
    title: 'Resilient Market and Commercial Block Model',
    description: 'Small-business cluster design with flood-safe services and improved seismic load paths.',
    features: ['Elevated critical service zone', 'Confinement/tie detailing for shop rows', 'Emergency exit and utility isolation plan'],
    advantagesPakistan: ['Protects livelihoods in district bazaars', 'Reduces downtime after hazard events', 'Supports safer rebuilding standards'],
  },
  {
    id: 'district-eoc-building-pk',
    title: 'District Emergency Operations Center (EOC) Model',
    description: 'Multi-hazard command facility model for district response coordination and continuity operations.',
    features: ['Resilient command floor and communication core', 'Backup control power/water system', 'Integrated dispatch and shelter coordination room'],
    advantagesPakistan: ['Improves district incident coordination', 'Supports faster field deployment', 'Strengthens institutional resilience capacity'],
  },
  {
    id: 'bamboo-frame-wattle-daub',
    title: 'Bamboo Frame with Wattle and Daub',
    description: 'Low-carbon bamboo framing and wattle-daub walling adapted for resilient and affordable housing.',
    features: ['Locally sourced bamboo structural frame', 'Lightweight walling system', 'Repair-friendly material workflow'],
    advantagesPakistan: ['Suitable for low-cost rural housing', 'Lower embodied carbon than conventional masonry', 'Supports local construction skills'],
  },
  {
    id: 'cement-bamboo-frame-structure',
    title: 'Cement Bamboo Frame Structure',
    description: 'Hybrid system combining bamboo framing with cement-stabilized components for added durability.',
    features: ['Bamboo primary skeleton with stabilized finishes', 'Improved weather resistance', 'Lightweight lateral load behavior'],
    advantagesPakistan: ['Useful for mixed climate zones', 'Faster construction than heavy systems', 'Balances durability and affordability'],
  },
  {
    id: 'confined-concrete-block-masonry-structure',
    title: 'Confined Concrete Block Masonry Structure',
    description: 'Concrete block masonry strengthened by confinement elements to improve seismic and structural safety.',
    features: ['Confined masonry detailing', 'Integrated tie and confinement members', 'Improved crack control under lateral loads'],
    advantagesPakistan: ['Aligned with practical seismic safety upgrades', 'Scalable for peri-urban construction', 'Better life-safety performance'],
  },
  {
    id: 'earthbag-masonry-structure',
    title: 'Earthbag Masonry Structure',
    description: 'Compacted earthbag walling approach for resilient, low-cost, and thermally efficient structures.',
    features: ['Compacted soil bag wall units', 'Layered construction with confinement logic', 'Low-cost material strategy'],
    advantagesPakistan: ['Cost-efficient for resource-constrained settings', 'Thermal comfort in hot regions', 'Community-build friendly approach'],
  },
  {
    id: 'floating-amphibious-structure',
    title: 'Floating Amphibious Structure',
    description: 'Amphibious building concept designed to adapt to variable flood levels while maintaining habitability.',
    features: ['Flood-responsive buoyant platform concept', 'Anchored guidance and stability system', 'Flexible utility routing for variable water levels'],
    advantagesPakistan: ['Applicable in recurrent flood basins', 'Reduces prolonged displacement risk', 'Improves adaptive flood resilience'],
  },
  {
    id: 'fly-ash-masonry-structure',
    title: 'Fly Ash Masonry Structure',
    description: 'Masonry system using fly-ash based units for improved material efficiency and lower environmental impact.',
    features: ['Fly-ash masonry blocks', 'Consistent block geometry for quality control', 'Compatible with standard masonry workflows'],
    advantagesPakistan: ['Promotes resource-efficient construction', 'Potentially lower material cost variability', 'Supports cleaner building practices'],
  },
  {
    id: 'geogrid-reinforced-retaining-wall-structure',
    title: 'Geogrid Reinforced Retaining Wall Structure',
    description: 'Retaining wall system with geogrid reinforcement to improve slope and embankment stability.',
    features: ['Geogrid soil reinforcement layers', 'Retained earth stability detailing', 'Drainage-integrated retaining strategy'],
    advantagesPakistan: ['Useful for hilly and road corridor regions', 'Improves slope failure resistance', 'Supports transport network resilience'],
  },
  {
    id: 'light-gauge-steel-house-structure',
    title: 'Light Gauge Steel House Structure',
    description: 'Prefabricated light-gauge steel framing approach for rapid and resilient housing delivery.',
    features: ['Factory-friendly light steel sections', 'Fast dry construction sequence', 'Repeatable quality-controlled detailing'],
    advantagesPakistan: ['Suitable for rapid reconstruction programs', 'Shorter on-site construction time', 'High consistency in structural components'],
  },
  {
    id: 'loh-kaat-timber-house-structure',
    title: 'Loh-Kaat Timber House Structure',
    description: 'Traditional timber-focused house concept modernized for improved resilience and serviceability.',
    features: ['Timber frame with resilient joints', 'Reduced mass structural approach', 'Context-adapted vernacular compatibility'],
    advantagesPakistan: ['Leverages local building traditions', 'Potentially improved seismic response', 'Supports culturally compatible housing upgrades'],
  },
  {
    id: 'pre-fabricated-house-structure',
    title: 'Pre-Fabricated House Structure',
    description: 'Modular prefabricated housing concept for quicker deployment and better construction consistency.',
    features: ['Modular prefabricated components', 'Reduced on-site assembly complexity', 'Scalable repeatable layout system'],
    advantagesPakistan: ['Ideal for post-disaster rapid housing', 'Improves construction speed and quality', 'Supports phased settlement rebuilding'],
  },
  {
    id: 'raised-plinth-flood-resilient-house',
    title: 'Raised Plinth Flood Resilient House',
    description: 'Raised plinth residential model focused on flood-safe occupancy and protected service routing.',
    features: ['Elevated plinth foundation strategy', 'Flood-adapted ingress and circulation', 'Protected service and utility layout'],
    advantagesPakistan: ['Highly relevant for flood-prone settlements', 'Reduces routine inundation damage', 'Improves household recovery speed'],
  },
  {
    id: 'rat-trap-bond-masonry-structure',
    title: 'Rat Trap Bond Masonry Structure',
    description: 'Rat-trap bond masonry model for material-efficient walling with improved thermal behavior.',
    features: ['Rat-trap bond wall configuration', 'Reduced brick consumption', 'Lightweight cavity-based wall performance'],
    advantagesPakistan: ['Cost-efficient wall construction option', 'Lower material intensity', 'Useful for climate-responsive housing'],
  },
  {
    id: 'reinforced-adobe-brick-structure',
    title: 'Reinforced Adobe Brick Structure',
    description: 'Adobe brick structural concept upgraded with reinforcement details for enhanced resilience.',
    features: ['Reinforced adobe wall strategy', 'Improved confinement and tie detailing', 'Locally available earth-based materials'],
    advantagesPakistan: ['Supports safer traditional construction', 'Affordable for rural communities', 'Improves durability of earthen systems'],
  },
  {
    id: 'timber-frame-lath-plaster',
    title: 'Timber Frame with Lath and Plaster',
    description: 'Lightweight timber frame system with lath and plaster infill adapted for resilient housing applications.',
    features: ['Timber framing with light infill', 'Lath-plaster wall assembly', 'Maintainable and upgradable envelope'],
    advantagesPakistan: ['Can reduce seismic inertial demands', 'Uses locally familiar methods', 'Supports incremental resilient upgrades'],
  },
]

const preloadedInfraModels: InfraModel[] = preloadedInfraModelSpecs.map((item) => ({
  ...item,
  imageDataUrl: getInfraModelImage(item.id, item.title),
}))

const INFRA_MODELS_CACHE_KEY = 'r360-infra-models-cache-v1'
const INFRA_MODELS_CACHE_LIMIT = 80

const normalizeInfraText = (value: string) => value.toLowerCase().replace(/\s+/g, ' ').trim()

const getInfraModelSignature = (model: Pick<InfraModel, 'title' | 'description' | 'features' | 'advantagesPakistan'>) =>
  [
    normalizeInfraText(model.title),
    normalizeInfraText(model.description),
    model.features.map((item) => normalizeInfraText(item)).sort().join('|'),
    model.advantagesPakistan.map((item) => normalizeInfraText(item)).sort().join('|'),
  ].join('::')

const preloadedInfraModelSignatureSet = new Set(preloadedInfraModels.map((model) => getInfraModelSignature(model)))

const asTextArray = (value: unknown): string[] => {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
}

const sanitizeCachedInfraModel = (value: unknown): InfraModel | null => {
  if (!value || typeof value !== 'object') return null

  const candidate = value as Partial<InfraModel>
  if (
    typeof candidate.id !== 'string' ||
    typeof candidate.title !== 'string' ||
    typeof candidate.description !== 'string' ||
    typeof candidate.imageDataUrl !== 'string'
  ) {
    return null
  }

  const features = asTextArray(candidate.features)
  const advantagesPakistan = asTextArray(candidate.advantagesPakistan)

  if (features.length === 0 || advantagesPakistan.length === 0) {
    return null
  }

  return {
    id: candidate.id,
    title: candidate.title,
    description: candidate.description,
    imageDataUrl: candidate.imageDataUrl,
    features,
    advantagesPakistan,
  }
}

const loadCachedInfraModels = (): InfraModel[] => {
  try {
    const cached = localStorage.getItem(INFRA_MODELS_CACHE_KEY)
    if (!cached) return []
    const parsed = JSON.parse(cached) as unknown
    if (!Array.isArray(parsed)) return []

    const uniqueBySignature = new Map<string, InfraModel>()
    for (const entry of parsed) {
      const model = sanitizeCachedInfraModel(entry)
      if (!model) continue
      const signature = getInfraModelSignature(model)
      if (preloadedInfraModelSignatureSet.has(signature) || uniqueBySignature.has(signature)) continue
      uniqueBySignature.set(signature, model)
    }

    return Array.from(uniqueBySignature.values())
  } catch {
    return []
  }
}

const buildInitialInfraModels = (): InfraModel[] => {
  const cached = loadCachedInfraModels()
  if (cached.length === 0) return preloadedInfraModels
  return [...preloadedInfraModels, ...cached]
}

const mergeInfraModelsBySignature = (existing: InfraModel[], incoming: InfraModel[]) => {
  const deduped = new Map<string, InfraModel>()
  const usedIds = new Set<string>()

  const pushModel = (model: InfraModel, preferredId?: string) => {
    const signature = getInfraModelSignature(model)
    if (!signature || deduped.has(signature)) return

    const baseId = preferredId || model.id || `infra-model-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    let id = baseId
    while (usedIds.has(id)) {
      id = `${baseId}-${Math.random().toString(36).slice(2, 8)}`
    }
    usedIds.add(id)

    deduped.set(signature, {
      ...model,
      id,
    })
  }

  for (const model of existing) {
    pushModel(model, model.id)
  }

  for (const model of incoming) {
    pushModel(model, model.id)
  }

  return Array.from(deduped.values())
}

const provinceCenters: Record<string, { lat: number; lng: number }> = {
  Punjab: { lat: 31.17, lng: 72.71 },
  Sindh: { lat: 26.87, lng: 68.37 },
  Balochistan: { lat: 28.49, lng: 65.1 },
  KP: { lat: 34.95, lng: 72.33 },
  GB: { lat: 35.8, lng: 74.5 },
}

const districtCenters: Record<string, { lat: number; lng: number }> = {
  Bahawalpur: { lat: 29.4, lng: 71.68 },
  Rajanpur: { lat: 29.1, lng: 70.33 },
  Lahore: { lat: 31.52, lng: 74.36 },
  Multan: { lat: 30.18, lng: 71.49 },
  Rawalpindi: { lat: 33.62, lng: 73.07 },
  Karachi: { lat: 24.86, lng: 67.01 },
  Larkana: { lat: 27.56, lng: 68.21 },
  Thatta: { lat: 24.75, lng: 67.92 },
  Sukkur: { lat: 27.71, lng: 68.84 },
  Peshawar: { lat: 34.01, lng: 71.58 },
  Swat: { lat: 34.8, lng: 72.35 },
  Chitral: { lat: 35.85, lng: 71.79 },
  Quetta: { lat: 30.18, lng: 66.97 },
  Gwadar: { lat: 25.12, lng: 62.33 },
  Khuzdar: { lat: 27.8, lng: 66.6 },
  Gilgit: { lat: 35.92, lng: 74.31 },
  Skardu: { lat: 35.3, lng: 75.63 },
}

const districtProvinceLookup = Object.entries(pakistanCitiesByProvince).reduce<Record<string, string>>((acc, [province, cities]) => {
  for (const city of cities) {
    acc[city] = province
  }
  return acc
}, {})

const toRadians = (value: number) => (value * Math.PI) / 180

const haversineDistanceKm = (from: { lat: number; lng: number }, to: { lat: number; lng: number }) => {
  const earthRadiusKm = 6371
  const deltaLat = toRadians(to.lat - from.lat)
  const deltaLng = toRadians(to.lng - from.lng)
  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2)

  return 2 * earthRadiusKm * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

const findNearestCenterName = (
  source: { lat: number; lng: number },
  centers: Record<string, { lat: number; lng: number }>,
) => {
  let nearestName = ''
  let nearestDistance = Number.POSITIVE_INFINITY

  for (const [name, point] of Object.entries(centers)) {
    const distance = haversineDistanceKm(source, point)
    if (distance < nearestDistance) {
      nearestDistance = distance
      nearestName = name
    }
  }

  return nearestName
}

const getProvinceForDistrict = (district: string) => {
  const directProvince = districtProvinceLookup[district]
  if (directProvince) return directProvince
  const districtPoint = districtCenters[district]
  if (!districtPoint) return ''
  return findNearestCenterName(districtPoint, provinceCenters)
}



const nearestHospitalsByProvince: Record<string, string[]> = {
  Punjab: ['Mayo Hospital Lahore', 'DHQ Hospital Rawalpindi', 'Nishtar Hospital Multan'],
  Sindh: ['Jinnah Postgraduate Medical Centre Karachi', 'Civil Hospital Karachi', 'Liaquat University Hospital Hyderabad'],
  Balochistan: ['Civil Hospital Quetta', 'Bolan Medical Complex', 'DHQ Hospital Khuzdar'],
  KP: ['Lady Reading Hospital Peshawar', 'Hayatabad Medical Complex', 'Saidu Teaching Hospital Swat'],
  GB: ['DHQ Hospital Gilgit', 'DHQ Hospital Skardu', 'RHC Astore'],
}

function App() {
  const [isQaRoute, setIsQaRoute] = useState<boolean>(() => window.location.hash === '#qa-responsive')
  const [language, setLanguage] = useState<Language>('en')
  const [activeSection, setActiveSection] = useState<SectionKey | null>(null)
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(
    () => localStorage.getItem('r360-offline') === 'true',
  )
  const [isLightweight, setIsLightweight] = useState<boolean>(
    () => localStorage.getItem('r360-lightweight') === 'true',
  )
  const [selectedProvince, setSelectedProvince] = useState('Punjab')
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null)
  const [mapLayer, setMapLayer] = useState<'earthquake' | 'flood' | 'infraRisk'>('earthquake')
  const [districtReportLanguage, setDistrictReportLanguage] = useState<'English' | 'Urdu'>('English')
  const [districtUiLanguage, _setDistrictUiLanguage] = useState<'English' | 'Urdu'>('English')
  const [alertFilterWindow, setAlertFilterWindow] = useState<AlertFilterWindow>('24h')
  const [communityIssueReports, setCommunityIssueReports] = useState<CommunityIssueReport[]>([])
  const [communityIssueStatusDrafts, setCommunityIssueStatusDrafts] = useState<Record<string, CommunityIssueStatus>>({})
  const [communityAdminToken, setCommunityAdminToken] = useState(() => localStorage.getItem('r360-community-admin-token') ?? '')
  const [isLoadingCommunityIssues, setIsLoadingCommunityIssues] = useState(false)
  const [isUpdatingCommunityIssueId, setIsUpdatingCommunityIssueId] = useState<string | null>(null)
  const [selfAssessmentYearBuilt, setSelfAssessmentYearBuilt] = useState(2000)
  const [selfAssessmentConstruction, setSelfAssessmentConstruction] = useState('Reinforced Concrete')
  const [selfAssessmentDrainage, setSelfAssessmentDrainage] = useState<'Good' | 'Average' | 'Poor'>('Average')
  const [selfAssessmentSeismicZone, setSelfAssessmentSeismicZone] = useState<'Low' | 'Medium' | 'High'>('Medium')
  const [selfAssessmentFoundation, setSelfAssessmentFoundation] = useState<'Isolated Footing' | 'Raft' | 'Stone Masonry' | 'Unknown'>('Isolated Footing')
  const [emergencyKitChecks, setEmergencyKitChecks] = useState<Record<string, boolean>>(() => {
    const cached = localStorage.getItem('r360-emergency-kit-checks')
    return cached ? (JSON.parse(cached) as Record<string, boolean>) : {}
  })
  const [smartDrainageStatus, setSmartDrainageStatus] = useState<string | null>(null)
  const [colorblindFriendlyMap, _setColorblindFriendlyMap] = useState(false)
  const [districtProfileSavedMsg, setDistrictProfileSavedMsg] = useState<string | null>(null)
  const [locationAccessMsg, setLocationAccessMsg] = useState<string | null>(null)
  const [isDetectingLocation, setIsDetectingLocation] = useState(false)
  const [detectedUserLocation, setDetectedUserLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [hasTriedApplyAutoLocation, setHasTriedApplyAutoLocation] = useState(false)
  const [riskActionProgress, setRiskActionProgress] = useState(0)
  const [advisoryQuestion, setAdvisoryQuestion] = useState('')
  const [advisoryMessages, setAdvisoryMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([])
  const [isAskingAdvisory, setIsAskingAdvisory] = useState(false)
  const [advisoryError, setAdvisoryError] = useState<string | null>(null)
  const [advisoryCopyMsg, setAdvisoryCopyMsg] = useState<string | null>(null)
  const [structureReviewType, setStructureReviewType] = useState<'Home' | 'School' | 'Clinic' | 'Bridge' | 'Commercial' | 'Industrial'>('Home')
  const [cadNumFloors, setCadNumFloors] = useState(1)
  const [cadYearBuilt, setCadYearBuilt] = useState(2000)
  const [structureReviewGps, setStructureReviewGps] = useState('')
  const [structureReviewFile, setStructureReviewFile] = useState<File | null>(null)
  const [isSubmittingStructureReview, setIsSubmittingStructureReview] = useState(false)
  const [structureReviewResult, setStructureReviewResult] = useState<VisionAnalysisResult | null>(null)
  const [structureReviewError, setStructureReviewError] = useState<string | null>(null)
  const [isStructureReviewExpanded, setIsStructureReviewExpanded] = useState(false)
  const [buildingType, setBuildingType] = useState('Residential')
  const [locationText, setLocationText] = useState('Lahore, Punjab')
  const [lifeline, setLifeline] = useState('No')
  const [structureType, setStructureType] = useState('Masonry House')
  const [retrofitCity, setRetrofitCity] = useState('Lahore')
  const [retrofitLocationMode, setRetrofitLocationMode] = useState<'auto' | 'manual'>('auto')
  const [retrofitManualProvince, setRetrofitManualProvince] = useState('Punjab')
  const [retrofitManualCity, setRetrofitManualCity] = useState('Lahore')
  const [retrofitImageSeriesFiles, setRetrofitImageSeriesFiles] = useState<File[]>([])
  const [retrofitImageSeriesPreviewUrls, setRetrofitImageSeriesPreviewUrls] = useState<string[]>([])
  const [retrofitImageSeriesResults, setRetrofitImageSeriesResults] = useState<RetrofitImageSeriesResult[]>([])
  const [retrofitGuidanceResults, setRetrofitGuidanceResults] = useState<RetrofitGuidanceResult[]>([])
  const [retrofitFinalEstimate, setRetrofitFinalEstimate] = useState<RetrofitFinalEstimate | null>(null)
  const [visionAnalysis, setVisionAnalysis] = useState<VisionAnalysisResult | null>(null)
  const [mlEstimate, setMlEstimate] = useState<MlRetrofitEstimate | null>(null)
  const [isGeneratingRetrofitGuidance, setIsGeneratingRetrofitGuidance] = useState(false)
  const [isCalculatingRetrofitEstimate, setIsCalculatingRetrofitEstimate] = useState(false)
  const [retrofitError, setRetrofitError] = useState<string | null>(null)
  const [alertLog, setAlertLog] = useState<LiveAlert[]>(() => {
    const cached = localStorage.getItem('r360-live-alerts')
    return cached ? JSON.parse(cached) : []
  })
  const [isLoadingAlerts, setIsLoadingAlerts] = useState(false)
  const [alertError, setAlertError] = useState<string | null>(null)
  const [pmdLiveSnapshot, setPmdLiveSnapshot] = useState<PmdLiveSnapshot | null>(() => {
    const cached = localStorage.getItem('r360-pmd-live')
    return cached ? (JSON.parse(cached) as PmdLiveSnapshot) : null
  })
  const [isLoadingPmdLive, setIsLoadingPmdLive] = useState(false)
  const [pmdLiveError, setPmdLiveError] = useState<string | null>(null)
  const [globalEarthquakes, setGlobalEarthquakes] = useState<GlobalEarthquake[]>(() => {
    const cached = localStorage.getItem('r360-global-earthquakes')
    return cached ? (JSON.parse(cached) as GlobalEarthquake[]) : []
  })
  const [, setIsLoadingGlobalEarthquakes] = useState(false)
  const [, setGlobalEarthquakeError] = useState<string | null>(null)
  const [, setGlobalEarthquakesSyncedAt] = useState<string | null>(() =>
    localStorage.getItem('r360-global-earthquakes-synced-at'),
  )
  const [showGlobalEarthquakesOnMap, setShowGlobalEarthquakesOnMap] = useState(false)
  const [globalEarthquakeMapFocusToken, setGlobalEarthquakeMapFocusToken] = useState(0)
  const [selectedGlobalEarthquakeId, setSelectedGlobalEarthquakeId] = useState<string | null>(null)
  const [bestPracticeHazard, setBestPracticeHazard] = useState<'flood' | 'earthquake'>('flood')
  const [bestPracticeVisibleCount, setBestPracticeVisibleCount] = useState(2)
  const [applyProvince, setApplyProvince] = useState('Punjab')
  const [applyCity, setApplyCity] = useState('Lahore')
  const [applyHazard, setApplyHazard] = useState<'flood' | 'earthquake'>('flood')
  const [applyBestPracticeTitle, setApplyBestPracticeTitle] = useState(globalPracticeLibrary.flood[0]?.title ?? '')
  const [constructionGuidance, setConstructionGuidance] = useState<ConstructionGuidanceResult | null>(null)
  const [guidanceStepImages, setGuidanceStepImages] = useState<GuidanceStepImage[]>([])
  const [isGeneratingGuidance, setIsGeneratingGuidance] = useState(false)
  const [isGeneratingStepImages, setIsGeneratingStepImages] = useState(false)
  const [guidanceError, setGuidanceError] = useState<string | null>(null)
  const [guidanceGenerationLanguage, setGuidanceGenerationLanguage] = useState<'english' | 'urdu'>('english')
  const [isPreparingWordReport, setIsPreparingWordReport] = useState(false)
  const [wordReportLanguage, setWordReportLanguage] = useState<'english' | 'urdu'>('english')
  const retrofitUploadInputRef = useRef<HTMLInputElement | null>(null)
  const [infraModels, setInfraModels] = useState<InfraModel[]>(() => buildInitialInfraModels())
  const [isLoadingInfraModels, setIsLoadingInfraModels] = useState(false)
  const [isLoadingSharedInfraModels, setIsLoadingSharedInfraModels] = useState(false)
  const [isSyncingInfraModels, setIsSyncingInfraModels] = useState(false)
  const [infraModelsSyncMessage, setInfraModelsSyncMessage] = useState<string | null>(null)
  const [infraModelsError, setInfraModelsError] = useState<string | null>(null)
  const [selectedInfraModelId, setSelectedInfraModelId] = useState<string | null>(null)
  const [infraResearchName, setInfraResearchName] = useState('')
  const [isResearchingInfra, setIsResearchingInfra] = useState(false)
  const [infraResearchError, setInfraResearchError] = useState<string | null>(null)
  const [infraResearchResult, setInfraResearchResult] = useState<InfraResearchResult | null>(null)
  const [infraResearchImages, setInfraResearchImages] = useState<InfraResearchImage[]>([])
  const [isGeneratingInfraViews, setIsGeneratingInfraViews] = useState(false)
  const [showStructuralDesignForm, setShowStructuralDesignForm] = useState(false)
  const [designReportLocation, setDesignReportLocation] = useState('')
  const [designReportGeoTech, setDesignReportGeoTech] = useState('')
  const [designReportStories, setDesignReportStories] = useState(1)
  const [designReportUseType, setDesignReportUseType] = useState('house')
  const [isGeneratingStructuralDesign, setIsGeneratingStructuralDesign] = useState(false)
  const [structuralDesignError, setStructuralDesignError] = useState<string | null>(null)
  const [structuralDesignReport, setStructuralDesignReport] = useState<StructuralDesignReport | null>(null)
  const [showInfraLayoutVideo, setShowInfraLayoutVideo] = useState(false)
  const [showReadinessLogicModal, setShowReadinessLogicModal] = useState(false)
  const [sectionHistory, setSectionHistory] = useState<Array<SectionKey | null>>([])
  const [designProvince, setDesignProvince] = useState('Punjab')
  const [designCity, setDesignCity] = useState('Lahore')
  const [designSoilType, setDesignSoilType] = useState<'Rocky' | 'Sandy' | 'Clayey' | 'Silty' | 'Saline'>('Clayey')
  const [designHumidity, setDesignHumidity] = useState<'Low' | 'Medium' | 'High'>('Medium')
  const [slopeAngleDeg, setSlopeAngleDeg] = useState(18)
  const [slopeHeightM, setSlopeHeightM] = useState(4)
  const [shelterAreaSqm, setShelterAreaSqm] = useState(120)
  const [shelterOccupancyType, setShelterOccupancyType] = useState<'School' | 'Mosque' | 'House'>('School')
  const [houseTypeForCost, setHouseTypeForCost] = useState<'Single-Storey' | 'Double-Storey' | 'School Block' | 'Clinic Unit'>('Single-Storey')
  const [floorAreaSqftCost, setFloorAreaSqftCost] = useState(1200)
  const [estimatorFloors, setEstimatorFloors] = useState(1)
  const [estimatorConstructionType, setEstimatorConstructionType] = useState<'Grey Structure' | 'Turnkey' | 'Premium'>('Turnkey')
  const [estimatorStructuralSystem, setEstimatorStructuralSystem] = useState<'RC Frame' | 'Confined Masonry' | 'Load Bearing' | 'Steel Structure'>('Confined Masonry')
  const [estimatorSoilType, setEstimatorSoilType] = useState<'Soft Soil' | 'Medium Soil' | 'Rock'>('Medium Soil')
  const [estimatorSeismicToggle, setEstimatorSeismicToggle] = useState(true)
  const [estimatorFloodToggle, setEstimatorFloodToggle] = useState(true)
  const [estimatorWindToggle, setEstimatorWindToggle] = useState(true)
  const [designSummaryText, _setDesignSummaryText] = useState<string | null>(null)
  const [showTrainingPrograms] = useState(false)
  const [activeLearnVideoFile, setActiveLearnVideoFile] = useState<string | null>(null)
  const [isLearnVideoVisible, setIsLearnVideoVisible] = useState(false)
  const [expandedPanels, setExpandedPanels] = useState<Record<string, boolean>>({
    windStormGuide: false,
    fieldImplementationChecklist: false,
    overallStructuralResilience: false,
    slopeStabilityEstimator: false,
    designKitCostEstimator: false,
    selfAssessment: false,
    fireSafetyCalculator: false,
    riskLocalAdvisoryChatbot: false,
    designSafeShelterCapacityPlanner: false,
    designRecommendedFoundation: false,
    warningWhatToDoNow: false,
    warningEmergencyToolkit: false,
    pmdLiveWeather: false,
  })
  const [learnVideoPlaybackSrc, setLearnVideoPlaybackSrc] = useState('')
  const [infraLayoutPlaybackSrc, setInfraLayoutPlaybackSrc] = useState('')
  const [learnVideoSourceIndex, setLearnVideoSourceIndex] = useState(0)
  const [infraLayoutVideoSourceIndex, setInfraLayoutVideoSourceIndex] = useState(0)
  const learnVideoRef = useRef<HTMLVideoElement | null>(null)

  const t = translations[language]
  const isUrdu = language === 'ur'
  const isHomeView = !activeSection
  const isApplyRegionView = activeSection === 'applyRegion'
  const isLearnView = activeSection === 'learn'
  const isBestPracticesView = activeSection === 'bestPractices' || isApplyRegionView
  const isRiskMapsView = activeSection === 'riskMaps'
  const isReadinessView = activeSection === 'readiness'
  const isWarningView = activeSection === 'warning'
  const isEmbeddedPortalSection =
    activeSection === 'pgbc' ||
    activeSection === 'coePortal' ||
    activeSection === 'materialHubs' ||
    activeSection === 'retrofitCalculator'
  const hasPreviousSection = sectionHistory.length > 0
  const infraLayoutVideoSrc = `${import.meta.env.BASE_URL}videos/layout.mp4`
  const activeLearnVideo = useMemo(
    () => learnTrainingVideos.find((video) => video.fileName === activeLearnVideoFile) ?? null,
    [activeLearnVideoFile],
  )
  const filteredInfraModels = useMemo(
    () => infraModels.filter((model) => Boolean(modelPDFMap[model.title])),
    [infraModels],
  )
  const selectedInfraModel = useMemo(
    () => filteredInfraModels.find((model) => model.id === selectedInfraModelId) ?? null,
    [filteredInfraModels, selectedInfraModelId],
  )
  const openLearnVideoPlayer = useCallback((fileName: string) => {
    setActiveLearnVideoFile(fileName)
    setLearnVideoSourceIndex(0)
    setIsLearnVideoVisible(true)
  }, [])

  const activeLearnVideoSourceCandidates = useMemo(() => {
    if (!activeLearnVideo) return []

    const basePath = import.meta.env.BASE_URL
    const normalizedBasePath = basePath.endsWith('/') ? basePath : `${basePath}/`
    const cacheBypassQuery = '?play=1'
    const relativePaths = buildLearnVideoFileNameVariants(activeLearnVideo.fileName).map(
      (candidateFileName) => `videos/iapd-web/${encodeURIComponent(candidateFileName)}`,
    )

    const candidates = relativePaths.flatMap((relativePath) => [
      `${normalizedBasePath}${relativePath}${cacheBypassQuery}`,
      `/${relativePath}${cacheBypassQuery}`,
      `${relativePath}${cacheBypassQuery}`,
      `${normalizedBasePath}${relativePath}`,
      `/${relativePath}`,
      relativePath,
    ])

    return [...new Set(candidates)]
  }, [activeLearnVideo])

  const activeLearnVideoSrc = activeLearnVideoSourceCandidates[learnVideoSourceIndex] ?? ''

  const infraLayoutVideoSourceCandidates = useMemo(() => {
    const basePath = import.meta.env.BASE_URL
    const normalizedBasePath = basePath.endsWith('/') ? basePath : `${basePath}/`
    const relativePaths = ['videos/layout.mp4', 'videos/iapd-web/video-3.mp4']
    const cacheBypassQuery = '?play=1'

    const candidates = relativePaths.flatMap((relativePath) => [
      `${normalizedBasePath}${relativePath}${cacheBypassQuery}`,
      `/${relativePath}${cacheBypassQuery}`,
      `${relativePath}${cacheBypassQuery}`,
      `${normalizedBasePath}${relativePath}`,
      `/${relativePath}`,
      relativePath,
    ])

    return [...new Set(candidates)]
  }, [])

  const activeInfraLayoutVideoSrc = infraLayoutVideoSourceCandidates[infraLayoutVideoSourceIndex] ?? ''

  const handleLearnVideoLoadError = useCallback(() => {
    setLearnVideoSourceIndex((previous) => {
      if (previous >= activeLearnVideoSourceCandidates.length - 1) {
        return previous
      }
      return previous + 1
    })
  }, [activeLearnVideoSourceCandidates])

  const handleInfraLayoutVideoLoadError = useCallback(() => {
    setInfraLayoutVideoSourceIndex((previous) => {
      if (previous >= infraLayoutVideoSourceCandidates.length - 1) {
        return previous
      }
      return previous + 1
    })
  }, [infraLayoutVideoSourceCandidates])

  useEffect(() => {
    if (!isLearnVideoVisible || activeLearnVideoSourceCandidates.length === 0) {
      setLearnVideoPlaybackSrc('')
      setLearnVideoSourceIndex(0)
      return
    }

    setLearnVideoSourceIndex(0)
    setLearnVideoPlaybackSrc(activeLearnVideoSourceCandidates[0] ?? '')
  }, [activeLearnVideoSourceCandidates, isLearnVideoVisible])

  useEffect(() => {
    if (!showInfraLayoutVideo) {
      setInfraLayoutPlaybackSrc('')
      setInfraLayoutVideoSourceIndex(0)
      return
    }

    setInfraLayoutVideoSourceIndex(0)
    setInfraLayoutPlaybackSrc(infraLayoutVideoSourceCandidates[0] ?? '')
  }, [infraLayoutVideoSourceCandidates, showInfraLayoutVideo])

  const openLearnVideoFullscreen = useCallback(() => {
    const videoElement = learnVideoRef.current as
      | (HTMLVideoElement & { webkitEnterFullscreen?: () => void; webkitRequestFullscreen?: () => Promise<void> })
      | null

    if (!videoElement) return

    if (videoElement.requestFullscreen) {
      void videoElement.requestFullscreen()
      return
    }

    if (videoElement.webkitRequestFullscreen) {
      void videoElement.webkitRequestFullscreen()
      return
    }

    if (videoElement.webkitEnterFullscreen) {
      videoElement.webkitEnterFullscreen()
    }
  }, [])

  const togglePanel = useCallback((panelKey: string) => {
    setExpandedPanels((previous) => ({
      ...previous,
      [panelKey]: !previous[panelKey],
    }))
  }, [])

  const navigateToSection = useCallback(
    (nextSection: SectionKey | null) => {
      if (nextSection === activeSection) return
      setSectionHistory((previous) => [...previous, activeSection])
      setActiveSection(nextSection)
    },
    [activeSection],
  )

  const navigateBack = useCallback(() => {
    setSectionHistory((previous) => {
      if (previous.length === 0) {
        setActiveSection(null)
        return previous
      }

      const target = previous[previous.length - 1]
      setActiveSection(target)
      return previous.slice(0, -1)
    })
  }, [])

  useEffect(() => {
    if (activeSection === 'learn' && !activeLearnVideoFile && learnTrainingVideos.length > 0) {
      setActiveLearnVideoFile(learnTrainingVideos[0]?.fileName ?? null)
      setIsLearnVideoVisible(false)
    }
  }, [activeSection, activeLearnVideoFile])

  useEffect(() => {
    localStorage.setItem('r360-emergency-kit-checks', JSON.stringify(emergencyKitChecks))
  }, [emergencyKitChecks])

  useEffect(() => {
    localStorage.setItem('r360-community-admin-token', communityAdminToken)
  }, [communityAdminToken])

  // Initialize push notifications for earthquake alerts
  useEffect(() => {
    const initPushNotifications = async () => {
      try {
        const { earthquakePushNotificationService } = await import('./services/earthquakePushNotifications')
        await earthquakePushNotificationService.initialize()

        // Subscribe to app-level earthquake alert events
        const handleEarthquakeAlert = (event: CustomEvent) => {
          console.log('🌍 Received earthquake alert event:', event.detail)
          // Could trigger app-level UI notification or state update here
        }

        window.addEventListener('earthquake-alert', handleEarthquakeAlert as EventListener)

        return () => {
          window.removeEventListener('earthquake-alert', handleEarthquakeAlert as EventListener)
        }
      } catch (error) {
        console.log('ℹ️ Push notifications not available on this platform')
      }
    }

    initPushNotifications()
  }, [])

  useEffect(() => {
    setCommunityIssueStatusDrafts((previous) => {
      const next = { ...previous }
      communityIssueReports.forEach((issue) => {
        if (!next[issue.id]) {
          next[issue.id] = (issue.status as CommunityIssueStatus) ?? 'Submitted'
        }
      })
      return next
    })
  }, [communityIssueReports])
  const districtRiskLookup = useMemo(() => districtRiskLookupByName(), [])
  const availableMapDistricts = useMemo(() => listDistrictsByProvince(selectedProvince), [selectedProvince])
  const selectedDistrictProfile = useMemo<DistrictRiskProfile | null>(
    () => findDistrictRiskProfile(selectedProvince, selectedDistrict),
    [selectedDistrict, selectedProvince],
  )
  const riskValue = selectedDistrictProfile?.[mapLayer] ?? provinceRisk[selectedProvince][mapLayer]
  const hazardAlertOverlay = useMemo<HazardAlertOverlay[]>(() => {
    const basePoint = selectedDistrict ? districtCenters[selectedDistrict] : provinceCenters[selectedProvince]
    const fallbackLat = basePoint?.lat ?? 30.2
    const fallbackLng = basePoint?.lng ?? 69.3

    const mapped = alertLog.slice(0, 8).map((alert, index) => {
      const lower = alert.title.toLowerCase()
      const inferredType: HazardAlertOverlay['type'] = lower.includes('rain') || lower.includes('flood')
        ? lower.includes('rain')
          ? 'Heavy Rain'
          : 'Flood Warning'
        : lower.includes('earthquake') || lower.includes('quake')
          ? 'Earthquake'
          : 'Relief Point'
      const severity: HazardAlertOverlay['severity'] = lower.includes('severe') || lower.includes('high')
        ? 'High'
        : lower.includes('moderate')
          ? 'Medium'
          : 'Low'
      const icon = inferredType === 'Flood Warning' ? '⚠️' : inferredType === 'Heavy Rain' ? '🌧️' : inferredType === 'Earthquake' ? '🧯' : '🛰️'
      const publishedAt = alert.publishedAt ?? new Date(Date.now() - index * 6 * 60 * 60 * 1000).toISOString()

      return {
        id: `overlay-${alert.id}`,
        title: alert.title,
        type: inferredType,
        severity,
        advisory: alert.summary ?? 'Follow district advisories and verify nearest shelter route.',
        icon,
        publishedAt,
        isOngoing: index % 3 === 0,
        lat: fallbackLat + ((index % 3) - 1) * 0.16,
        lng: fallbackLng + ((index % 2) - 0.5) * 0.22,
      }
    })

    return mapped
  }, [alertLog, selectedDistrict, selectedProvince])
  const filteredHazardAlerts = useMemo(() => {
    const now = Date.now()
    return hazardAlertOverlay.filter((item) => {
      if (alertFilterWindow === 'ongoing') return item.isOngoing
      const ageHours = (now - Date.parse(item.publishedAt)) / (1000 * 60 * 60)
      return alertFilterWindow === '24h' ? ageHours <= 24 : ageHours <= 24 * 7
    })
  }, [alertFilterWindow, hazardAlertOverlay])
  const availableRetrofitCities = useMemo(() => pakistanCitiesByProvince[selectedProvince] ?? [], [selectedProvince])
  const availableRetrofitManualCities = useMemo(
    () => pakistanCitiesByProvince[retrofitManualProvince] ?? [],
    [retrofitManualProvince],
  )
  const availableApplyCities = useMemo(() => pakistanCitiesByProvince[applyProvince] ?? [], [applyProvince])
  const availableApplyBestPractices = useMemo(() => globalPracticeLibrary[applyHazard], [applyHazard])
  const availableDesignCities = useMemo(() => pakistanCitiesByProvince[designProvince] ?? [], [designProvince])
  const visibleGlobalPractices = useMemo(
    () => globalPracticeLibrary[bestPracticeHazard].slice(0, bestPracticeVisibleCount),
    [bestPracticeHazard, bestPracticeVisibleCount],
  )

  useEffect(() => {
    if (!availableRetrofitCities.includes(retrofitCity)) {
      setRetrofitCity(availableRetrofitCities[0] ?? '')
    }
  }, [availableRetrofitCities, retrofitCity])

  useEffect(() => {
    if (!availableRetrofitManualCities.includes(retrofitManualCity)) {
      setRetrofitManualCity(availableRetrofitManualCities[0] ?? '')
    }
  }, [availableRetrofitManualCities, retrofitManualCity])

  useEffect(() => {
    return () => {
      retrofitImageSeriesPreviewUrls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [retrofitImageSeriesPreviewUrls])

  useEffect(() => {
    if (!availableApplyCities.includes(applyCity)) {
      setApplyCity(availableApplyCities[0] ?? '')
    }
  }, [availableApplyCities, applyCity])

  useEffect(() => {
    if (!availableApplyBestPractices.some((item) => item.title === applyBestPracticeTitle)) {
      setApplyBestPracticeTitle(availableApplyBestPractices[0]?.title ?? '')
    }
  }, [availableApplyBestPractices, applyBestPracticeTitle])

  useEffect(() => {
    if (!availableDesignCities.includes(designCity)) {
      setDesignCity(availableDesignCities[0] ?? '')
    }
  }, [availableDesignCities, designCity])

  useEffect(() => {
    let isMounted = true

    const loadSharedInfraModels = async () => {
      setIsLoadingSharedInfraModels(true)
      try {
        const sharedModels = await fetchSharedGeneratedInfraModels()
        if (!isMounted || sharedModels.length === 0) return

        setInfraModels((existing) => mergeInfraModelsBySignature(existing, sharedModels))
      } catch {
        if (isMounted) {
          setInfraModelsError((previous) => previous ?? 'Shared infra models could not be loaded from server.')
        }
      } finally {
        if (isMounted) {
          setIsLoadingSharedInfraModels(false)
        }
      }
    }

    void loadSharedInfraModels()

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    const generatedModels = infraModels.filter((model) => !preloadedInfraModelSignatureSet.has(getInfraModelSignature(model)))
    const payload = generatedModels.slice(-INFRA_MODELS_CACHE_LIMIT)

    try {
      localStorage.setItem(INFRA_MODELS_CACHE_KEY, JSON.stringify(payload))
    } catch {
      localStorage.removeItem(INFRA_MODELS_CACHE_KEY)
    }
  }, [infraModels])

  useEffect(() => {
    if (!selectedInfraModelId) return
    if (!filteredInfraModels.some((model) => model.id === selectedInfraModelId)) {
      setSelectedInfraModelId(null)
    }
  }, [filteredInfraModels, selectedInfraModelId])

  useEffect(() => {
    if (selectedInfraModelId || filteredInfraModels.length === 0) return
    setSelectedInfraModelId(filteredInfraModels[0].id)
  }, [filteredInfraModels, selectedInfraModelId])

  useEffect(() => {
    if (!selectedDistrict) return
    if (!availableMapDistricts.includes(selectedDistrict)) {
      setSelectedDistrict(null)
    }
  }, [availableMapDistricts, selectedDistrict])

  useEffect(() => {
    setRiskActionProgress(12)
    const timer = window.setTimeout(() => setRiskActionProgress(selectedDistrict ? 100 : 54), 260)
    return () => window.clearTimeout(timer)
  }, [selectedDistrict, mapLayer])

  useEffect(() => {
    setBestPracticeVisibleCount(2)
  }, [bestPracticeHazard])

  const generateApplyAreaGuidance = async (guidanceLanguage: 'english' | 'urdu', bestPracticeNameOverride?: string) => {
    setGuidanceGenerationLanguage(guidanceLanguage)
    setGuidanceError(null)
    setConstructionGuidance(null)
    setGuidanceStepImages([])
    setIsGeneratingGuidance(true)

    try {
      const selectedBestPracticeName = bestPracticeNameOverride ?? applyBestPracticeTitle

      const guidance = await generateConstructionGuidance({
        province: applyProvince,
        city: applyCity,
        hazard: applyHazard,
        structureType,
        bestPracticeName: selectedBestPracticeName,
      })

      setConstructionGuidance(guidance)

      setIsGeneratingStepImages(true)

      try {
        const imageResult = await generateGuidanceStepImages({
          province: applyProvince,
          city: applyCity,
          hazard: applyHazard,
          structureType,
          bestPracticeName: selectedBestPracticeName,
          steps: guidance.steps,
        })

        if (imageResult.images.length < guidance.steps.length) {
          throw new Error('AI image generation returned incomplete step visuals. Please try again.')
        }
        setGuidanceStepImages(imageResult.images)
      } catch (error) {
        setGuidanceError(error instanceof Error ? error.message : 'Step image generation failed.')
      } finally {
        setIsGeneratingStepImages(false)
      }
    } catch (error) {
      setGuidanceError(error instanceof Error ? error.message : 'Guidance generation failed.')
    } finally {
      setIsGeneratingGuidance(false)
    }
  }

  const downloadApplyGuidanceWordReport = async (reportLanguage: 'english' | 'urdu') => {
    if (!constructionGuidance) return

    setWordReportLanguage(reportLanguage)
    setIsPreparingWordReport(true)

    try {

      let reportImages = guidanceStepImages
      const isEnglishReport = reportLanguage === 'english'
      const reportSteps = isEnglishReport ? constructionGuidance.steps : constructionGuidance.stepsUrdu

      if (reportImages.length < reportSteps.length) {
        try {
          const imageResult = await generateGuidanceStepImages({
            province: applyProvince,
            city: applyCity,
            hazard: applyHazard,
            structureType,
            bestPracticeName: applyBestPracticeTitle,
            steps: reportSteps,
          })

          if (imageResult.images.length < reportSteps.length) {
            setGuidanceError('Report download blocked: all AI step images must be generated first. Please try again.')
            return
          }

          reportImages = imageResult.images
          setGuidanceStepImages(imageResult.images)
        } catch (error) {
          setGuidanceError(error instanceof Error ? error.message : 'Failed to generate AI images for report download.')
          return
        }
      }

      const toImageBytes = (dataUrl: string): Uint8Array => {
      const base64 = dataUrl.split(',')[1] ?? ''
      const binary = window.atob(base64)
      const bytes = new Uint8Array(binary.length)
      for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index)
      }
      return bytes
    }

      const getImageSize = (dataUrl: string): Promise<{ width: number; height: number }> =>
      new Promise((resolve) => {
        const img = new window.Image()
        img.onload = () => {
          const maxWidth = 560
          const naturalWidth = img.naturalWidth || 1024
          const naturalHeight = img.naturalHeight || 768
          const ratio = naturalHeight / naturalWidth
          const width = Math.min(maxWidth, naturalWidth)
          const height = Math.max(220, Math.round(width * ratio))
          resolve({ width, height })
        }
        img.onerror = () => resolve({ width: 520, height: 320 })
        img.src = dataUrl
      })

      const renderedAt = new Date().toLocaleString()
      const reportTitle = isEnglishReport
      ? 'Resilience360 Construction Guidance in English Report'
      : 'Resilience360 تعمیراتی رہنمائی رپورٹ (اردو)'
      const areaLabel = isEnglishReport ? 'Area' : 'علاقہ'
      const hazardLabel = isEnglishReport ? 'Hazard' : 'خطرہ'
      const bestPracticeLabel = isEnglishReport ? 'Best Practice' : 'بہترین طریقہ کار'
      const generatedLabel = isEnglishReport ? 'Generated' : 'تیار کردہ وقت'
      const summaryHeading = isEnglishReport ? 'Executive Summary' : 'خلاصہ'
      const materialsHeading = isEnglishReport ? 'Recommended Materials' : 'تجویز کردہ مواد'
      const safetyHeading = isEnglishReport ? 'Safety Requirements' : 'حفاظتی ہدایات'
      const stepLabel = isEnglishReport ? 'Step' : 'مرحلہ'
      const keyChecksHeading = isEnglishReport ? 'Key Checks' : 'اہم جانچ نکات'
      const stepVisualCaption = isEnglishReport ? 'Step visual' : 'مرحلے کی تصویر'
      const reportSummary = isEnglishReport ? constructionGuidance.summary : constructionGuidance.summaryUrdu
      const reportMaterials = isEnglishReport ? constructionGuidance.materials : constructionGuidance.materialsUrdu
      const reportSafety = isEnglishReport ? constructionGuidance.safety : constructionGuidance.safetyUrdu
      const docChildren: Paragraph[] = [
      new Paragraph({
        heading: HeadingLevel.TITLE,
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: reportTitle, bold: true, size: 34 })],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 260 },
        children: [
          new TextRun({
            text: `${areaLabel}: ${applyCity}, ${applyProvince}   |   ${hazardLabel}: ${applyHazard}   |   ${bestPracticeLabel}: ${applyBestPracticeTitle}   |   ${generatedLabel}: ${renderedAt}`,
            size: 20,
          }),
        ],
      }),
      new Paragraph({ heading: HeadingLevel.HEADING_1, text: summaryHeading }),
      new Paragraph({ text: reportSummary, spacing: { after: 220 } }),
      new Paragraph({ heading: HeadingLevel.HEADING_1, text: materialsHeading }),
      ...reportMaterials.map((item) => new Paragraph({ text: item, bullet: { level: 0 } })),
      new Paragraph({ text: '', spacing: { after: 120 } }),
      new Paragraph({ heading: HeadingLevel.HEADING_1, text: safetyHeading }),
      ...reportSafety.map((item) => new Paragraph({ text: item, bullet: { level: 0 } })),
      new Paragraph({ text: '', spacing: { after: 140 } }),
    ]

      for (const [index, step] of reportSteps.entries()) {
        const image = isEnglishReport
          ? reportImages.find((item) => item.stepTitle === step.title) ?? reportImages[index]
          : reportImages[index]

        docChildren.push(
        new Paragraph({ heading: HeadingLevel.HEADING_2, text: `${stepLabel} ${index + 1}: ${step.title}`, spacing: { before: 240, after: 80 } }),
        new Paragraph({ text: step.description, spacing: { after: 100 } }),
        new Paragraph({ text: keyChecksHeading, heading: HeadingLevel.HEADING_3 }),
        ...step.keyChecks.map((item) => new Paragraph({ text: item, bullet: { level: 0 } })),
      )

        if (image?.imageDataUrl) {
          const imageBytes = toImageBytes(image.imageDataUrl)
          const imageSize = await getImageSize(image.imageDataUrl)

          docChildren.push(
          new Paragraph({ text: '', spacing: { after: 80 } }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new ImageRun({
                data: imageBytes,
                type: 'png',
                transformation: {
                  width: imageSize.width,
                  height: imageSize.height,
                },
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 180 },
            children: [new TextRun({ text: `${stepLabel} ${index + 1} ${stepVisualCaption}`, italics: true, size: 18 })],
          }),
        )
        }
      }

      const report = new Document({
        sections: [
          {
            children: docChildren,
          },
        ],
      })

      const blob = await Packer.toBlob(report)
      const url = window.URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `resilience360-guidance-report-${reportLanguage}-${applyProvince}-${applyCity}-${Date.now()}.docx`
      document.body.appendChild(anchor)
      anchor.click()
      document.body.removeChild(anchor)
      window.URL.revokeObjectURL(url)
    } finally {
      setIsPreparingWordReport(false)
    }
  }

  const designHazardOverlay = useMemo(() => getHazardOverlay(designProvince, designCity), [designProvince, designCity])

  const designCityRates = useMemo(
    () =>
      cityRateByProvince[designProvince]?.[designCity] ?? {
        laborDaily: 2600,
        materialIndex: 1,
        logisticsIndex: 1,
      },
    [designProvince, designCity],
  )

  const materialSuitability = useMemo(() => {
    const recommendations: string[] = []
    const flags: string[] = []

    if (designHazardOverlay.seismicZone >= 4) {
      recommendations.push('Ductile RCC frame with confined masonry infill')
      recommendations.push('Stone masonry only with proper confinement and bands')
      flags.push('Unreinforced masonry (URM) is unsafe for this seismic zone')
    } else {
      recommendations.push('Confined masonry with reinforced bands')
      recommendations.push('RCC with corrosion-protected reinforcement')
    }

    if (designHumidity === 'High' || designSoilType === 'Saline') {
      recommendations.push('Lime-stabilized blocks with damp-proof layer')
      flags.push('Saline/humid conditions require sulfate-resistant cement')
    }

    if (designSoilType === 'Clayey') {
      flags.push('Clayey soil: settlement risk, avoid shallow unreinforced footings')
    }

    if (designHazardOverlay.floodDepth100y >= 1.5) {
      recommendations.push('Flood-resistant plinth and water-resistant lower finishes')
      flags.push('Flood depth >1.5m: avoid untreated mud walls at base level')
    }

    return {
      recommendations,
      flags,
    }
  }, [designHazardOverlay.floodDepth100y, designHazardOverlay.seismicZone, designHumidity, designSoilType])

  const slopeEstimator = useMemo(() => {
    const angleFactor = slopeAngleDeg / 30
    const heightFactor = slopeHeightM / 5
    const soilFactor = designSoilType === 'Rocky' ? 0.8 : designSoilType === 'Sandy' ? 1.05 : designSoilType === 'Clayey' ? 1.2 : 1.1
    const riskIndex = angleFactor * 40 + heightFactor * 35 + soilFactor * 25

    const stabilityClass = riskIndex >= 95 ? 'High Risk' : riskIndex >= 70 ? 'Moderate Risk' : 'Low Risk'
    const wallType = riskIndex >= 95 ? 'Reinforced concrete cantilever wall' : riskIndex >= 70 ? 'Gravity wall with toe key' : 'Dry/lean concrete retaining wall'
    const embedment = Math.max(0.8, Math.round((slopeHeightM * (riskIndex >= 95 ? 0.35 : riskIndex >= 70 ? 0.28 : 0.22)) * 10) / 10)
    const drainage = riskIndex >= 70 ? 'Provide weep holes + perforated back drain + geotextile filter' : 'Provide basic back drain and weep holes'

    return { stabilityClass, wallType, embedment, drainage }
  }, [designSoilType, slopeAngleDeg, slopeHeightM])

  const shelterCapacityPlan = useMemo(() => {
    const areaPerPerson = shelterOccupancyType === 'School' ? 1.2 : shelterOccupancyType === 'Mosque' ? 1 : 1.5
    const maxCapacity = Math.max(5, Math.floor(shelterAreaSqm / areaPerPerson))

    const layout = [
      'Keep 1.2m minimum circulation aisle',
      'Reserve corner zone for first aid and women/children support',
      'Provide separate WASH access and ventilation path',
    ]

    return { maxCapacity, areaPerPerson, layout }
  }, [shelterAreaSqm, shelterOccupancyType])

  const foundationRecommendation = useMemo(() => {
    const soil = designSoilType
    const flood = designHazardOverlay.floodDepth100y
    const seismic = designHazardOverlay.seismicZone

    if (flood >= 1.6 || soil === 'Saline') {
      return {
        type: 'Pile foundation with elevated plinth beam',
        risks: ['Differential settlement risk in saturated layers', 'Corrosion risk in saline moisture'],
      }
    }
    if (seismic >= 4 || soil === 'Sandy') {
      return {
        type: 'Raft foundation with tie beams',
        risks: ['Liquefaction-induced settlement if compaction is weak'],
      }
    }
    if (soil === 'Clayey') {
      return {
        type: 'Strip footing with moisture control and tie beams',
        risks: ['Shrink-swell movement under seasonal moisture variation'],
      }
    }

    return {
      type: 'Conventional strip footing',
      risks: ['Verify bearing capacity with local geotechnical check'],
    }
  }, [designHazardOverlay.floodDepth100y, designHazardOverlay.seismicZone, designSoilType])

  const windStormGuide = useMemo(() => {
    const coastal = coastalCities.has(designCity)
    return {
      roofAngle: coastal ? '22°–30°' : '18°–25°',
      openings: coastal ? 'Openings ≤20% on windward wall with storm shutters' : 'Openings ≤30% with lintel anchorage',
      tieBeams: coastal ? 'Continuous tie beams with corrosion-resistant anchors at all wall junctions' : 'Tie beams at plinth/lintel/roof levels',
      note: coastal ? 'High storm exposure: prioritize roof hold-down anchors and edge detailing.' : 'Standard wind resistance detailing is sufficient with proper anchorage.',
    }
  }, [designCity])

  const nonStructuralChecklist = useMemo(
    () => [
      'Anchor rooftop solar panels with wind-rated brackets',
      'Brace overhead and wall-mounted water tanks',
      'Fix tall shelves/cabinets to structural walls',
      'Anchor internal partitions and suspended services',
      'Secure inverter/battery racks and electrical panels above flood line',
    ],
    [],
  )

  const designCostEstimate = useMemo(() => {
    const area = Math.max(300, floorAreaSqftCost)
    
    // Base cost by house type
    const baseByHouseType: Record<typeof houseTypeForCost, number> = {
      'Single-Storey': 850,
      'Double-Storey': 980,
      'School Block': 1220,
      'Clinic Unit': 1150,
    }
    const baseCost = baseByHouseType[houseTypeForCost]

    // Floor multiplier (additional floors increase cost)
    const floorMultiplier = 1 + (estimatorFloors - 1) * 0.15

    // Soil multiplier
    const soilMultiplier = estimatorSoilType === 'Soft Soil' ? 1.1 : estimatorSoilType === 'Rock' ? 0.95 : 1.0

    // Structural system multiplier
    const structuralMultiplier: Record<typeof estimatorStructuralSystem, number> = {
      'RC Frame': 1.15,
      'Confined Masonry': 1.0,
      'Load Bearing': 0.9,
      'Steel Structure': 1.25,
    }

    // Construction type multiplier
    const constructionMultiplier: Record<typeof estimatorConstructionType, number> = {
      'Grey Structure': 0.7,
      'Turnkey': 1.0,
      'Premium': 1.4,
    }

    // Hazard multiplier (base)
    const baseHazardMultiplier =
      (designHazardOverlay.seismicZone >= 4 ? 1.12 : 1.03) *
      (designHazardOverlay.floodDepth100y >= 1.5 ? 1.1 : 1.02) *
      (designHazardOverlay.liquefaction === 'High' ? 1.08 : designHazardOverlay.liquefaction === 'Medium' ? 1.04 : 1)

    // Location multiplier based on labor and material rates
    const locationMultiplier =
      (designCityRates.laborDaily / 2600) * 0.45 + designCityRates.materialIndex * 0.45 + designCityRates.logisticsIndex * 0.1

    // Calculate components
    const unitCost = baseCost * floorMultiplier * soilMultiplier * structuralMultiplier[estimatorStructuralSystem] * constructionMultiplier[estimatorConstructionType] * baseHazardMultiplier * locationMultiplier
    const subtotal = area * unitCost
    
    const seismicUpgradeCost = estimatorSeismicToggle && designHazardOverlay.seismicZone >= 4 ? subtotal * 0.08 : 0
    const floodUpgradeCost = estimatorFloodToggle && designHazardOverlay.floodDepth100y >= 1.5 ? subtotal * 0.06 : 0
    const windUpgradeCost = estimatorWindToggle ? subtotal * 0.05 : 0
    const resillienceUpgradeCost = seismicUpgradeCost + floodUpgradeCost + windUpgradeCost
    
    const professionalFee = (subtotal + resillienceUpgradeCost) * 0.05
    const contingency = (subtotal + resillienceUpgradeCost + professionalFee) * 0.1
    const total = subtotal + resillienceUpgradeCost + professionalFee + contingency

    // Breakdown by component (as percentages of subtotal)
    const foundation = subtotal * 0.15
    const structure = subtotal * 0.35
    const brickwork = subtotal * 0.15
    const finishing = subtotal * 0.2
    const electrical = subtotal * 0.08
    const plumbing = subtotal * 0.07

    // Standard vs resilient comparison
    const standardCost = subtotal + (subtotal * 0.1)
    const resillientCost = total
    const costDifference = resillientCost - standardCost
    const percentIncrease = (costDifference / standardCost) * 100

    return {
      unitCost,
      subtotal,
      seismicUpgradeCost,
      floodUpgradeCost,
      windUpgradeCost,
      resillienceUpgradeCost,
      professionalFee,
      contingency,
      total,
      foundation,
      structure,
      brickwork,
      finishing,
      electrical,
      plumbing,
      standardCost,
      resillientCost,
      costDifference,
      percentIncrease,
    }
  }, [designCityRates.laborDaily, designCityRates.logisticsIndex, designCityRates.materialIndex, designHazardOverlay.floodDepth100y, designHazardOverlay.liquefaction, designHazardOverlay.seismicZone, floorAreaSqftCost, houseTypeForCost, estimatorFloors, estimatorConstructionType, estimatorStructuralSystem, estimatorSoilType, estimatorSeismicToggle, estimatorFloodToggle, estimatorWindToggle])

  const loadResilienceInfraModels = async () => {
    setInfraModelsError(null)
    setInfraModelsSyncMessage(null)
    setIsLoadingInfraModels(true)

    try {
      const existingSignatures = new Set(infraModels.map((model) => getInfraModelSignature(model)))
      const existingIds = new Set(infraModels.map((model) => model.id))
      const uniqueNewModels: InfraModel[] = []

      for (let attempt = 0; attempt < 3 && uniqueNewModels.length < 4; attempt += 1) {
        const result = await fetchResilienceInfraModels({
          country: 'Pakistan',
          province: selectedProvince,
        })

        for (const model of result.models) {
          const signature = getInfraModelSignature(model)
          if (existingSignatures.has(signature)) {
            continue
          }

          existingSignatures.add(signature)

          const baseId = model.id || `infra-model-${Date.now()}-${attempt}`
          let key = baseId
          while (existingIds.has(key)) {
            key = `${baseId}-${Math.random().toString(36).slice(2, 8)}`
          }
          existingIds.add(key)

          uniqueNewModels.push({
            ...model,
            id: key,
          })

          if (uniqueNewModels.length >= 4) {
            break
          }
        }
      }

      if (uniqueNewModels.length === 0) {
        setInfraModelsError('No new unique infra models were generated. Click again to try another batch.')
        return
      }

      setInfraModels((existing) => mergeInfraModelsBySignature(existing, uniqueNewModels))

      try {
        const sharedSaveResult = await saveSharedGeneratedInfraModels(uniqueNewModels)
        setInfraModels((existing) => mergeInfraModelsBySignature(existing, sharedSaveResult.models))
        setInfraModelsSyncMessage(
          sharedSaveResult.added > 0
            ? `Saved ${sharedSaveResult.added} newly generated model(s) to shared server storage.`
            : 'Generated models were already available in shared server storage.',
        )
      } catch {
        setInfraModelsSyncMessage('Generated models are available on this device, but shared server save failed.')
      }
    } catch (error) {
      setInfraModelsError(error instanceof Error ? error.message : 'Infra model loading failed.')
    } finally {
      setIsLoadingInfraModels(false)
    }
  }

  const syncInfraModelsGitHubNow = async () => {
    const adminToken = communityAdminToken.trim()
    if (!adminToken) {
      setInfraModelsSyncMessage('Admin token is required to sync shared infra models to GitHub.')
      return
    }

    setIsSyncingInfraModels(true)
    setInfraModelsSyncMessage(null)

    try {
      const syncResult = await syncSharedInfraModelsToGitHub(adminToken)
      setInfraModelsSyncMessage(syncResult.message)
    } catch (error) {
      setInfraModelsSyncMessage(error instanceof Error ? error.message : 'Failed to sync shared infra models to GitHub.')
    } finally {
      setIsSyncingInfraModels(false)
    }
  }

  const runInfraModelResearch = async () => {
    const modelName = infraResearchName.trim()
    if (!modelName) {
      setInfraResearchError('Please enter an infrastructure model name to research.')
      return
    }

    setInfraResearchError(null)
    setStructuralDesignError(null)
    setInfraResearchResult(null)
    setInfraResearchImages([])
    setStructuralDesignReport(null)
    setShowStructuralDesignForm(false)
    setIsResearchingInfra(true)

    try {
      const research = await researchInfraModel({
        modelName,
        province: selectedProvince,
      })
      setInfraResearchResult(research)
      setDesignReportLocation(locationText)
      setIsGeneratingInfraViews(true)

      try {
        const views = await generateInfraModelResearchImages({
          modelName,
          province: selectedProvince,
        })
        setInfraResearchImages(views.images)
      } finally {
        setIsGeneratingInfraViews(false)
      }
    } catch (error) {
      setInfraResearchError(error instanceof Error ? error.message : 'Infra model research failed.')
    } finally {
      setIsResearchingInfra(false)
    }
  }

  const runStructuralDesignReport = async () => {
    if (!infraResearchResult) {
      setStructuralDesignError('Please research an infra model first.')
      return
    }

    const normalizedLocation = designReportLocation.trim()
    if (!normalizedLocation) {
      setStructuralDesignError('Please enter location for rates and design context.')
      return
    }

    setStructuralDesignError(null)
    setStructuralDesignReport(null)
    setIsGeneratingStructuralDesign(true)

    try {
      const report = await generateStructuralDesignReport({
        modelName: infraResearchResult.modelName,
        location: normalizedLocation,
        geoTechReport: designReportGeoTech.trim(),
        stories: Math.max(1, Math.round(designReportStories)),
        intendedUse: designReportUseType,
      })
      setStructuralDesignReport(report)
    } catch (error) {
      setStructuralDesignError(error instanceof Error ? error.message : 'Structural design report generation failed.')
    } finally {
      setIsGeneratingStructuralDesign(false)
    }
  }

  const readinessScore = useMemo(() => {
    // Start with base score of 100 (perfect building)
    let score = 100
    
    // 1. AGE FACTOR (Based on building codes evolution in Pakistan)
    // Pakistan adopted seismic provisions in Building Code of Pakistan 1986
    // Building Code of Pakistan revised in 2007 with stricter standards
    const currentYear = new Date().getFullYear()
    const buildingAge = currentYear - selfAssessmentYearBuilt
    
    if (selfAssessmentYearBuilt >= 2007) {
      // Modern codes (BCP 2007+): minimal penalty
      score -= Math.min(buildingAge * 0.3, 5) // Max 5 points for aging
    } else if (selfAssessmentYearBuilt >= 1990) {
      // Post-1986 BCP adoption, pre-2007 revision
      score -= 12 + Math.min(buildingAge * 0.5, 10) // 12-22 point penalty
    } else if (selfAssessmentYearBuilt >= 1975) {
      // Pre-code era with some engineering standards
      score -= 25 + Math.min(buildingAge * 0.3, 8) // 25-33 point penalty
    } else {
      // Very old structures, pre-modern engineering
      score -= 35 // Maximum age penalty
    }
    
    // 2. CONSTRUCTION TYPE (Structural system performance)
    // Based on seismic performance data from Pakistan earthquakes (2005 Kashmir, etc.)
    if (selfAssessmentConstruction === 'Reinforced Concrete') {
      // RC frames: good ductility when properly designed
      score -= 0 // Reference case
    } else if (selfAssessmentConstruction === 'Steel Frame') {
      // Steel: excellent ductility, better performance
      score += 5 // Bonus for superior system
    } else if (selfAssessmentConstruction === 'Unreinforced Masonry') {
      // URM: brittle failure, poor seismic performance
      score -= 25 // Major penalty for high-risk system
    }
    
    // 3. DRAINAGE (Flood resilience and foundation protection)
    // Based on Pakistan's monsoon flooding patterns and soil degradation
    if (selfAssessmentDrainage === 'Good') {
      score += 5 // Well-protected foundation
    } else if (selfAssessmentDrainage === 'Average') {
      score -= 8 // Moderate flood risk
    } else if (selfAssessmentDrainage === 'Poor') {
      // Poor drainage: waterlogging, foundation undermining, soil bearing capacity loss
      score -= 18 // Significant risk factor
    }
    
    // 4. SEISMIC ZONE (Based on Pakistan Seismic Hazard Map)
    // Zone 4: High (Balochistan, KPK, Northern Areas, AJK)
    // Zone 3: Medium (Punjab border regions)
    // Zone 2: Low (Southern Sindh, Central Punjab)
    if (selfAssessmentSeismicZone === 'High') {
      // Zone 4: PGA 0.32g-0.48g, MMI VIII-IX expected
      score -= 15 // Maximum seismic hazard
    } else if (selfAssessmentSeismicZone === 'Medium') {
      // Zone 3: PGA 0.16g-0.32g, MMI VII-VIII expected
      score -= 8 // Moderate seismic hazard
    } else {
      // Zone 2: PGA <0.16g, MMI VI-VII expected
      score -= 3 // Low but non-zero seismic risk
    }
    
    // 5. FOUNDATION TYPE (Load transfer and stability)
    if (selfAssessmentFoundation === 'Raft') {
      // Mat foundation: best for poor soil, distributes load uniformly
      score += 8 // Best foundation system
    } else if (selfAssessmentFoundation === 'Isolated Footing') {
      // Spread footings: good for competent soil
      score += 3 // Standard good practice
    } else if (selfAssessmentFoundation === 'Stone Masonry') {
      // Traditional masonry: susceptible to differential settlement
      score -= 10 // Substandard foundation
    } else if (selfAssessmentFoundation === 'Unknown') {
      // Unknown foundation: cannot assess structural integrity
      score -= 15 // Major uncertainty penalty
    }
    
    // 6. BUILDING TYPE (Occupancy and consequence factor)
    if (buildingType === 'Residential') {
      // Lower occupancy, simpler systems
      score += 0 // Reference case
    } else if (buildingType === 'Commercial') {
      // Higher occupancy, more complex systems
      score -= 5 // Requires higher standards
    } else if (buildingType === 'Critical Infrastructure') {
      // Hospitals, fire stations, emergency centers
      // Must remain operational post-disaster (Importance Factor 1.5)
      score -= 12 // Much higher performance requirements
    }
    
    // 7. LIFELINE PRESENCE (Backup systems and resilience)
    if (lifeline === 'Yes') {
      // Backup power, water, communications
      score += 8 // Significant resilience improvement
    } else {
      score -= 5 // Dependent on external utilities
    }
    
    // Ensure score stays within valid range
    const finalScore = Math.max(0, Math.min(100, Math.round(score)))
    
    return finalScore
  }, [
    selfAssessmentYearBuilt,
    selfAssessmentConstruction,
    selfAssessmentDrainage,
    selfAssessmentSeismicZone,
    selfAssessmentFoundation,
    buildingType,
    lifeline,
  ])

  const readinessRiskLabel = useMemo(() => {
    // Higher score = better readiness = lower risk
    if (readinessScore >= 80) return 'LOW RISK'
    if (readinessScore >= 60) return 'MODERATE RISK'
    if (readinessScore >= 40) return 'HIGH RISK'
    return 'VERY HIGH RISK'
  }, [readinessScore])

  const readinessGaugeAngle = useMemo(() => Math.round((readinessScore / 100) * 180), [readinessScore])

  const readinessCustomRecommendation = useMemo(() => {
    const recommendations: string[] = []
    
    // Critical issues first (immediate action required)
    if (selfAssessmentConstruction === 'Unreinforced Masonry') {
      recommendations.push('URGENT: Schedule professional structural assessment for unreinforced masonry')
      recommendations.push('Consider seismic retrofitting with confining bands or steel bracing')
    }
    
    if (selfAssessmentFoundation === 'Unknown') {
      recommendations.push('Conduct subsurface investigation to identify foundation type')
    }
    
    if (selfAssessmentFoundation === 'Stone Masonry') {
      recommendations.push('Evaluate foundation for differential settlement and consider underpinning')
    }
    
    // Age-related recommendations
    if (selfAssessmentYearBuilt < 1990) {
      recommendations.push('Building predates modern seismic codes - retrofit assessment recommended')
    }
    
    // Drainage and flood protection
    if (selfAssessmentDrainage === 'Poor') {
      recommendations.push('PRIORITY: Improve drainage system to prevent foundation undermining')
      recommendations.push('Install perimeter drains and slope grading away from structure')
    } else if (selfAssessmentDrainage === 'Average') {
      recommendations.push('Enhance drainage with french drains or channel improvements')
    }
    
    // Seismic zone specific
    if (selfAssessmentSeismicZone === 'High') {
      recommendations.push('High seismic zone: Verify lateral force-resisting system adequacy')
      recommendations.push('Secure heavy furniture, water heaters, and non-structural elements')
      if (buildingType === 'Critical Infrastructure') {
        recommendations.push('Critical facility in high seismic zone requires immediate structural evaluation')
      }
    }
    
    // Lifeline improvements
    if (lifeline === 'No') {
      recommendations.push('Install backup power (generator or solar) and water storage')
      recommendations.push('Establish emergency communication systems')
    }
    
    // Building type specific
    if (buildingType === 'Critical Infrastructure') {
      recommendations.push('Critical infrastructure requires higher performance standards - conduct detailed evaluation')
    }
    
    // General maintenance
    recommendations.push('Conduct annual structural inspection and maintain documentation')
    recommendations.push('Develop and practice emergency evacuation plan')
    
    // Return top 3-4 most relevant recommendations
    return recommendations.slice(0, 4).join('. ') + '.'
  }, [
    selfAssessmentYearBuilt,
    selfAssessmentConstruction,
    selfAssessmentDrainage,
    selfAssessmentSeismicZone,
    selfAssessmentFoundation,
    buildingType,
    lifeline,
  ])

  const isQuotaError = useCallback(
    (message: string): boolean =>
      /\b429\b|\b422\b|quota|insufficient_quota|billing|rate\s*limit|requested model|not supported by any provider|provider you have enabled|unsupported model|unprocessable|status code \(no body\)/i.test(
        message,
      ),
    [],
  )

  const handleRetrofitSeriesUpload = (files: FileList | null) => {
    if (!files || files.length === 0) {
      return
    }

    const incomingFiles = Array.from(files).filter((file) => file.type.startsWith('image/'))
    if (incomingFiles.length === 0) {
      return
    }

    const nextFiles = [...retrofitImageSeriesFiles, ...incomingFiles]
    const nextPreviews = [...retrofitImageSeriesPreviewUrls, ...incomingFiles.map((file) => URL.createObjectURL(file))]

    setRetrofitImageSeriesFiles(nextFiles)
    setRetrofitImageSeriesPreviewUrls(nextPreviews)
    setRetrofitImageSeriesResults([])
    setRetrofitGuidanceResults([])
    setRetrofitFinalEstimate(null)
    setRetrofitError(null)
  }

  const openRetrofitCalculatorPage = useCallback(() => {
    setRetrofitError(null)
    navigateToSection('retrofitCalculator')
  }, [navigateToSection])

  const calculateRetrofitEstimateFromSeries = async () => {
    if (retrofitImageSeriesFiles.length === 0) {
      setRetrofitError('Upload one or more building defect photos before calculating.')
      return
    }

    const locationProvince = retrofitLocationMode === 'manual' ? retrofitManualProvince : selectedProvince
    const locationCity =
      retrofitLocationMode === 'manual'
        ? retrofitManualCity
        : retrofitCity || pakistanCitiesByProvince[selectedProvince]?.[0] || 'Lahore'

    if (!locationProvince || !locationCity) {
      setRetrofitError('Select a valid Pakistan province and city/district.')
      return
    }

    setIsCalculatingRetrofitEstimate(true)
    setRetrofitError(null)
    setMlEstimate(null)
    setVisionAnalysis(null)
    setRetrofitImageSeriesResults([])
    setRetrofitFinalEstimate(null)

    try {
      const provinceProfile = provinceRisk[locationProvince] ?? provinceRisk.Punjab
      const cityRates = cityRateByProvince[locationProvince]?.[locationCity] ?? {
        laborDaily: 2600,
        materialIndex: 1,
        logisticsIndex: 1,
        equipmentIndex: 1,
      }
      const equipmentIndex = deriveEquipmentIndex(cityRates)
      const laborFactor = cityRates.laborDaily / 2600
      const locationFactor = laborFactor * 0.45 + cityRates.materialIndex * 0.45 + cityRates.logisticsIndex * 0.1

      const structureFactor: Record<string, number> = {
        'Masonry House': 1,
        'RC Frame': 1.2,
        'School Block': 1.35,
        'Bridge Approach': 1.5,
      }
      const damageFactor: Record<'Low' | 'Medium' | 'High', number> = {
        Low: 1,
        Medium: 1.22,
        High: 1.48,
      }
      const scopeRate: Record<'Basic' | 'Standard' | 'Comprehensive', number> = {
        Basic: 320,
        Standard: 740,
        Comprehensive: 1250,
      }

      const mapScope = (scope: 'basic' | 'standard' | 'comprehensive'): 'Basic' | 'Standard' | 'Comprehensive' => {
        if (scope === 'basic') return 'Basic'
        if (scope === 'comprehensive') return 'Comprehensive'
        return 'Standard'
      }

      const mapDamage = (level: 'low' | 'medium' | 'high'): 'Low' | 'Medium' | 'High' => {
        if (level === 'low') return 'Low'
        if (level === 'high') return 'High'
        return 'Medium'
      }

      const visibilityPenalty: Record<'excellent' | 'good' | 'fair' | 'poor', number> = {
        excellent: 0.1,
        good: 0.14,
        fair: 0.2,
        poor: 0.26,
      }

      const hazardFactor =
        provinceProfile.earthquake === 'Very High' || provinceProfile.flood === 'Very High'
          ? 1.15
          : provinceProfile.earthquake === 'High' || provinceProfile.flood === 'High'
            ? 1.08
            : 1

      const defectProfileTotals: Partial<
        Record<'crack' | 'spalling' | 'corrosion' | 'moisture' | 'deformation' | 'other', number>
      > = {}
      const structureBaseAreaSqft: Record<string, number> = {
        'Masonry House': 520,
        'RC Frame': 760,
        'School Block': 980,
        'Bridge Approach': 1200,
      }
      const practicalGuidance = new Set<string>()
      const imageResults: RetrofitImageSeriesResult[] = []
      let severityAccumulator = 0
      let affectedAccumulator = 0
      let uncertaintyAccumulator = 0

      for (let index = 0; index < retrofitImageSeriesFiles.length; index += 1) {
        const file = retrofitImageSeriesFiles[index]
        const previewUrl = retrofitImageSeriesPreviewUrls[index] ?? URL.createObjectURL(file)

        try {
          const analysis = await analyzeBuildingWithVision({
            image: file,
            structureType,
            province: locationProvince,
            location: `${locationCity}, ${locationProvince}, Pakistan`,
            riskProfile: `earthquake=${provinceProfile.earthquake}, flood=${provinceProfile.flood}, landslide=${provinceProfile.landslide}`,
          })

          if (index === 0) {
            setVisionAnalysis(analysis)
          }

          const defects = analysis.defects ?? []
          defects.forEach((defect) => {
            defectProfileTotals[defect.type] = (defectProfileTotals[defect.type] ?? 0) + 1
          })

          analysis.priorityActions.forEach((action) => {
            practicalGuidance.add(action)
          })
          analysis.retrofitPlan.immediate.forEach((item) => {
            practicalGuidance.add(`Immediate: ${item}`)
          })
          analysis.retrofitPlan.shortTerm.forEach((item) => {
            practicalGuidance.add(`Short-term: ${item}`)
          })
          analysis.retrofitPlan.longTerm.forEach((item) => {
            practicalGuidance.add(`Long-term: ${item}`)
          })

          const inferredSeverityScore = defects.length
            ? Math.round(
                defects.reduce(
                  (sum, defect) =>
                    sum + (defect.severity === 'high' ? 85 : defect.severity === 'medium' ? 60 : 35) * defect.confidence,
                  0,
                ) / defects.length,
              )
            : 42

          const inferredAffectedAreaPercent = Math.max(
            12,
            Math.min(90, 18 + defects.length * 7 + defects.filter((defect) => defect.severity === 'high').length * 8),
          )

          const scoreSignals = analysis.costSignals
          const severityScore = Math.max(0, Math.min(100, Number(scoreSignals?.severityScore) || inferredSeverityScore))
          const affectedAreaPercent = Math.max(
            8,
            Math.min(100, Number(scoreSignals?.estimatedAffectedAreaPercent) || inferredAffectedAreaPercent),
          )

          const qualityVisibility = analysis.imageQuality.visibility
          const recommendedScope = scoreSignals ? mapScope(scoreSignals.recommendedScope) : severityScore >= 72 ? 'Comprehensive' : severityScore >= 48 ? 'Standard' : 'Basic'
          const damageLevel = scoreSignals
            ? mapDamage(scoreSignals.assessedDamageLevel)
            : severityScore >= 72
              ? 'High'
              : severityScore >= 45
                ? 'Medium'
                : 'Low'
          const urgencyLevel = scoreSignals
            ? scoreSignals.urgencyLevel
            : severityScore >= 72
              ? 'critical'
              : severityScore >= 48
                ? 'priority'
                : 'routine'

          const inferredAreaSqft = Math.max(
            220,
            Math.min(
              2400,
              Math.round(
                (structureBaseAreaSqft[structureType] ?? 520) *
                  (0.75 + affectedAreaPercent / 135) *
                  (0.82 + severityScore / 180) *
                  (0.9 + Math.min(8, defects.length) * 0.045),
              ),
            ),
          )

          const urgencyBoost: Record<'routine' | 'priority' | 'critical', number> = {
            routine: 1,
            priority: 1.08,
            critical: 1.18,
          }

          const baseCost =
            inferredAreaSqft *
            scopeRate[recommendedScope] *
            (structureFactor[structureType] ?? 1) *
            damageFactor[damageLevel] *
            (0.92 + (severityScore / 100) * 0.34) *
            Math.max(0.45, Math.min(1.2, affectedAreaPercent / 100 + 0.25)) *
            urgencyBoost[urgencyLevel] *
            locationFactor

          const estimatedCost = baseCost * hazardFactor * 1.12

          imageResults.push({
            id: `${Date.now()}-${index}-${file.name}`,
            fileName: file.name,
            previewUrl,
            summary: analysis.summary,
            defectCount: defects.length,
            inferredAreaSqft,
            severityScore,
            affectedAreaPercent,
            estimatedCost,
            recommendedScope,
            damageLevel,
            urgencyLevel,
            visibility: qualityVisibility,
          })

          severityAccumulator += severityScore
          affectedAccumulator += affectedAreaPercent
          uncertaintyAccumulator += visibilityPenalty[qualityVisibility]
        } catch (error) {
          const fallbackMessage = error instanceof Error ? error.message : 'Image analysis failed'
          if (!isQuotaError(fallbackMessage)) {
            throw error
          }

          const fallbackSignals = {
            severityScore: 55,
            affectedAreaPercent: 30,
            urgencyLevel: 'priority' as const,
            recommendedScope: 'Standard' as const,
            damageLevel: 'Medium' as const,
            visibility: 'good' as const,
          }

          const fallbackAreaSqft = Math.max(
            220,
            Math.min(2200, Math.round((structureBaseAreaSqft[structureType] ?? 520) * 0.95)),
          )

          const fallbackBase =
            fallbackAreaSqft *
            scopeRate[fallbackSignals.recommendedScope] *
            (structureFactor[structureType] ?? 1) *
            damageFactor[fallbackSignals.damageLevel] *
            locationFactor
          const fallbackCost = fallbackBase * hazardFactor * 1.12

          imageResults.push({
            id: `${Date.now()}-${index}-${file.name}`,
            fileName: file.name,
            previewUrl,
            summary: 'AI unavailable for this image. ML-ready fallback assumptions applied.',
            defectCount: 0,
            inferredAreaSqft: fallbackAreaSqft,
            severityScore: fallbackSignals.severityScore,
            affectedAreaPercent: fallbackSignals.affectedAreaPercent,
            estimatedCost: fallbackCost,
            recommendedScope: fallbackSignals.recommendedScope,
            damageLevel: fallbackSignals.damageLevel,
            urgencyLevel: fallbackSignals.urgencyLevel,
            visibility: fallbackSignals.visibility,
          })

          severityAccumulator += fallbackSignals.severityScore
          affectedAccumulator += fallbackSignals.affectedAreaPercent
          uncertaintyAccumulator += visibilityPenalty[fallbackSignals.visibility]
        }
      }

      if (imageResults.length === 0) {
        throw new Error('No valid image analysis result generated. Please upload clearer images and retry.')
      }

      setRetrofitImageSeriesResults(imageResults)

      const totalAreaSqft = Math.max(
        220,
        imageResults.reduce((sum, item) => sum + item.inferredAreaSqft, 0),
      )

      const avgSeverityScore = Math.round(severityAccumulator / imageResults.length)
      const avgAffectedAreaPercent = Math.round(affectedAccumulator / imageResults.length)
      const avgUncertaintyPenalty = uncertaintyAccumulator / imageResults.length
      const highestUrgency = imageResults.some((item) => item.urgencyLevel === 'critical')
        ? 'critical'
        : imageResults.some((item) => item.urgencyLevel === 'priority')
          ? 'priority'
          : 'routine'

      const highCount = imageResults.filter((item) => item.damageLevel === 'High').length
      const lowCount = imageResults.filter((item) => item.damageLevel === 'Low').length
      const aggregateDamageLevel: 'Low' | 'Medium' | 'High' =
        highCount >= Math.ceil(imageResults.length / 2)
          ? 'High'
          : lowCount >= Math.ceil(imageResults.length / 2)
            ? 'Low'
            : 'Medium'

      const aggregateScope: 'Basic' | 'Standard' | 'Comprehensive' =
        avgSeverityScore >= 72 ? 'Comprehensive' : avgSeverityScore >= 48 ? 'Standard' : 'Basic'

      let ml: MlRetrofitEstimate | null = null

      try {
        ml = await getMlRetrofitEstimate({
          structureType,
          province: locationProvince,
          city: locationCity,
          areaSqft: totalAreaSqft,
          severityScore: avgSeverityScore,
          affectedAreaPercent: avgAffectedAreaPercent,
          urgencyLevel: highestUrgency,
          laborDaily: cityRates.laborDaily,
          materialIndex: cityRates.materialIndex,
          equipmentIndex,
          logisticsIndex: cityRates.logisticsIndex,
          defectProfile: defectProfileTotals,
          imageQuality: avgUncertaintyPenalty >= 0.22 ? 'poor' : avgUncertaintyPenalty >= 0.18 ? 'fair' : 'good',
        })

        setMlEstimate(ml)
      } catch {
        ml = null
        setMlEstimate(null)
      }

      const baseRateFromImages = imageResults.reduce((sum, item) => sum + item.estimatedCost, 0) / totalAreaSqft
      const mlBaseRate = ml?.predictedCostPerSqft ?? baseRateFromImages
      const adjustedBase = mlBaseRate * totalAreaSqft
      const hazardAdjusted = adjustedBase * hazardFactor
      const contingency = hazardAdjusted * 0.12
      const totalCost = hazardAdjusted + contingency

      const spread = ml
        ? Math.max(0.1, Math.min(0.28, 0.22 - ml.confidence * 0.12))
        : Math.max(0.12, Math.min(0.34, avgUncertaintyPenalty + 0.1))

      const estimatedDuration = ml?.predictedDurationWeeks
        ? ml.predictedDurationWeeks
        : Math.max(
            2,
            Math.round((totalAreaSqft / 540) * (aggregateScope === 'Comprehensive' ? 1.4 : aggregateScope === 'Standard' ? 1.1 : 0.9)),
          )

      const finalScope: 'Basic' | 'Standard' | 'Comprehensive' = ml
        ? ml.predictedScope === 'comprehensive'
          ? 'Comprehensive'
          : ml.predictedScope === 'basic'
            ? 'Basic'
            : 'Standard'
        : aggregateScope

      const finalDamage: 'Low' | 'Medium' | 'High' = ml
        ? ml.predictedDamage === 'high'
          ? 'High'
          : ml.predictedDamage === 'low'
            ? 'Low'
            : 'Medium'
        : aggregateDamageLevel

      setRetrofitFinalEstimate({
        estimateSource: ml ? 'ML Model' : 'Image-driven',
        province: locationProvince,
        city: locationCity,
        imageCount: imageResults.length,
        totalAreaSqft,
        durationWeeks: estimatedDuration,
        totalCost,
        minTotalCost: totalCost * (1 - spread),
        maxTotalCost: totalCost * (1 + spread),
        sqftRate: totalCost / totalAreaSqft,
        locationFactor,
        laborDaily: cityRates.laborDaily,
        materialIndex: cityRates.materialIndex,
        logisticsIndex: cityRates.logisticsIndex,
        equipmentIndex,
        scope: finalScope,
        damageLevel: finalDamage,
        urgencyLevel: highestUrgency,
        affectedAreaPercent: avgAffectedAreaPercent,
        severityScore: avgSeverityScore,
        mlModel: ml?.model,
        mlConfidence: ml?.confidence,
        guidance:
          ml?.guidance && ml.guidance.length > 0
            ? ml.guidance
            : Array.from(practicalGuidance).length > 0
              ? Array.from(practicalGuidance)
              : imageResults.flatMap((item) => [`${item.fileName}: ${item.summary}`]),
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Retrofit estimate calculation failed.'
      setRetrofitError(message)
      setRetrofitImageSeriesResults([])
      setRetrofitFinalEstimate(null)
    } finally {
      setIsCalculatingRetrofitEstimate(false)
    }
  }

  void calculateRetrofitEstimateFromSeries

  const generateRetrofitGuidanceFromSeries = async () => {
    if (retrofitImageSeriesFiles.length === 0) {
      setRetrofitError('Upload one or more building defect photos before generating guidance.')
      return
    }

    const locationProvince = retrofitLocationMode === 'manual' ? retrofitManualProvince : selectedProvince
    const locationCity =
      retrofitLocationMode === 'manual'
        ? retrofitManualCity
        : retrofitCity || pakistanCitiesByProvince[selectedProvince]?.[0] || 'Lahore'

    if (!locationProvince || !locationCity) {
      setRetrofitError('Select a valid Pakistan province and city/district.')
      return
    }

    setIsGeneratingRetrofitGuidance(true)
    setRetrofitError(null)
    setRetrofitGuidanceResults([])

    try {
      const provinceProfile = provinceRisk[locationProvince] ?? provinceRisk.Punjab
      const cityRates = cityRateByProvince[locationProvince]?.[locationCity] ?? {
        laborDaily: 2600,
        materialIndex: 1,
        logisticsIndex: 1,
      }
      const hazardOverlay = getHazardOverlay(locationProvince, locationCity)
      const riskProfile = `EQ:${provinceProfile.earthquake}, Flood:${provinceProfile.flood}, Landslide:${provinceProfile.landslide}`
      const guidanceResults: RetrofitGuidanceResult[] = []

      const structureAreaSqft: Record<string, number> = {
        'Masonry House': 520,
        'RC Frame': 760,
        'School Block': 980,
        'Bridge Approach': 1200,
      }

      const classifyFromDefects = (analysis: VisionAnalysisResult): string[] => {
        const classes = new Set<string>()
        const fullText = `${analysis.summary} ${analysis.safetyNote}`.toLowerCase()

        for (const defect of analysis.defects) {
          const text = `${defect.location} ${defect.evidence} ${defect.retrofitAction}`.toLowerCase()
          if (defect.type === 'crack') {
            if (text.includes('diagonal') || text.includes('shear') || text.includes('stair')) {
              classes.add('Shear cracking in masonry panels / wall piers')
            } else if (text.includes('vertical') || text.includes('corner') || text.includes('opening')) {
              classes.add('Vertical cracking near openings and wall junctions')
            } else {
              classes.add('Distributed structural and non-structural cracking')
            }
          }
          if (defect.type === 'deformation') {
            classes.add('Differential movement / settlement-related distortion')
          }
          if (defect.type === 'spalling' || defect.type === 'corrosion') {
            classes.add('Concrete cover spalling with reinforcement corrosion risk')
          }
          if (defect.type === 'moisture') {
            classes.add('Moisture ingress and mortar deterioration')
          }
        }

        if (fullText.includes('foundation') || fullText.includes('settlement')) {
          classes.add('Foundation settlement indication')
        }
        if (fullText.includes('out of plumb') || fullText.includes('tilt')) {
          classes.add('Out-of-plumb instability risk')
        }
        if (classes.size === 0) {
          classes.add('General localized distress requiring detailed site verification')
        }

        return Array.from(classes)
      }

      const toSeverityLevel = (analysis: VisionAnalysisResult): 'Low' | 'Moderate' | 'High' | 'Critical' => {
        const scoreSignals = analysis.costSignals
        const highDefects = analysis.defects.filter((defect) => defect.severity === 'high').length
        const mediumDefects = analysis.defects.filter((defect) => defect.severity === 'medium').length
        const inferredScore = scoreSignals?.severityScore ?? Math.min(95, 35 + highDefects * 18 + mediumDefects * 9)
        if (inferredScore >= 82) return 'Critical'
        if (inferredScore >= 66) return 'High'
        if (inferredScore >= 42) return 'Moderate'
        return 'Low'
      }

      const severityFactorByLevel: Record<'Low' | 'Moderate' | 'High' | 'Critical', number> = {
        Low: 0.75,
        Moderate: 1,
        High: 1.28,
        Critical: 1.55,
      }

      for (let index = 0; index < retrofitImageSeriesFiles.length; index += 1) {
        const file = retrofitImageSeriesFiles[index]
        const analysis = await analyzeBuildingWithVision({
          image: file,
          structureType,
          province: locationProvince,
          location: `${locationCity}, ${locationProvince}, Pakistan`,
          riskProfile,
        })

        const damageClassification = classifyFromDefects(analysis)
        const severityLevel = toSeverityLevel(analysis)
        const severityFactor = severityFactorByLevel[severityLevel]
        const affectedAreaPercent = Math.max(
          10,
          Math.min(95, Number(analysis.costSignals?.estimatedAffectedAreaPercent) || 20 + analysis.defects.length * 7),
        )
        const representativeAreaSqft = Math.max(
          180,
          Math.round((structureAreaSqft[structureType] ?? 520) * (0.32 + affectedAreaPercent / 165)),
        )
        const representativeAreaM2 = representativeAreaSqft * 0.0929
        const crackLengthM = Math.max(4, Math.round(representativeAreaM2 * (0.85 + severityFactor * 0.6)))
        const epoxyQtyKg = Math.max(2, Math.round(crackLengthM * 0.22))
        const stitchBars = Math.max(8, Math.ceil(crackLengthM / 0.35))
        const jacketAreaM2 = Math.max(2, Math.round(representativeAreaM2 * (severityLevel === 'Low' ? 0.18 : severityLevel === 'Moderate' ? 0.3 : 0.45)))
        const jacketConcreteM3 = Math.max(0.4, Number((jacketAreaM2 * 0.08).toFixed(2)))
        const steelQtyKg = Math.max(35, Math.round(jacketConcreteM3 * 95))
        const underpinVolumeM3 = Math.max(0.5, Number((representativeAreaM2 * 0.06).toFixed(2)))

        const probableCauseSet = new Set<string>()
        if (damageClassification.some((item) => item.toLowerCase().includes('shear'))) {
          probableCauseSet.add('In-plane lateral demand from seismic action with insufficient wall confinement')
        }
        if (damageClassification.some((item) => item.toLowerCase().includes('settlement'))) {
          probableCauseSet.add('Differential foundation settlement due to variable bearing strata and water ingress')
        }
        if (damageClassification.some((item) => item.toLowerCase().includes('moisture'))) {
          probableCauseSet.add('Chronic moisture penetration from roof/drainage leakage and capillary rise')
        }
        if (damageClassification.some((item) => item.toLowerCase().includes('spalling'))) {
          probableCauseSet.add('Rebar corrosion from carbonation/chloride exposure causing cover delamination')
        }
        probableCauseSet.add(`Local hazard context: Seismic Zone ${hazardOverlay.seismicZone} and 100-year flood depth ~${hazardOverlay.floodDepth100y}m`)

        const riskAssessment = [
          `Current severity classified as ${severityLevel}; likely progression under aftershocks and seasonal moisture if untreated.`,
          severityLevel === 'Critical'
            ? 'Life-safety risk is elevated; temporary shoring, restricted occupancy, and urgent engineer-led intervention required.'
            : severityLevel === 'High'
              ? 'Primary structural elements may lose residual capacity; prioritize load path stabilization before cosmetic repairs.'
              : 'Damage appears repairable with targeted strengthening, but verification by a licensed structural engineer is still required.',
          hazardOverlay.liquefaction === 'High'
            ? 'Liquefaction susceptibility is high; include subsoil checks and foundation performance review before finalizing retrofit design.'
            : 'Subsoil hazard does not dominate, but footing and drainage condition should still be verified on site.',
        ]

        const retrofitMeasures: RetrofitGuidanceResult['retrofitMeasures'] = []

        if (damageClassification.some((item) => item.toLowerCase().includes('crack') || item.toLowerCase().includes('masonry'))) {
          retrofitMeasures.push({
            title: 'Crack Stitching + Repointing (Masonry / wall panels)',
            applicability: 'Use for stepped/diagonal masonry cracks and recurring joints around openings.',
            steps: [
              'Mark crack path, remove loose plaster, and chase slots at 300-400 mm spacing across crack lines.',
              'Clean crack with compressed air and low-pressure water; keep substrate SSD condition before grout.',
              'Insert 8 mm stitched bars with non-shrink grout/epoxy mortar and cure per manufacturer specifications.',
              'Repoint joints with polymer-modified mortar and apply breathable protective finish.',
            ],
            materials: [
              '8 mm deformed bars (grade 60)',
              'Non-shrink grout or epoxy mortar',
              'Polymer-modified repair mortar',
              'Bonding agent and curing compound',
            ],
            tools: ['Angle grinder', 'Rotary hammer', 'Air blower', 'Injection gun', 'Trowels and measuring tools'],
            estimatedQuantities: [
              `Crack stitching bars: ${stitchBars} nos (0.5 m each)`,
              `Repair mortar: ${Math.max(4, Math.round(representativeAreaM2 * 2.2))} kg`,
              `Grout/epoxy mortar: ${Math.max(3, Math.round(crackLengthM * 0.35))} kg`,
            ],
          })
        }

        if (damageClassification.some((item) => item.toLowerCase().includes('structural') || item.toLowerCase().includes('spalling') || item.toLowerCase().includes('shear')) || severityLevel === 'High' || severityLevel === 'Critical') {
          retrofitMeasures.push({
            title: 'Epoxy Injection + Local RC/Steel Jacketing',
            applicability: 'Use for structural cracks in load-bearing elements and sections with reduced confinement.',
            steps: [
              'Install crack ports at 200-300 mm spacing, seal crack surface, and inject low-viscosity epoxy bottom-up.',
              'Roughen substrate and expose sound concrete; clean corrosion products from bars and apply passivation coat.',
              'Fix additional ties/stirrups and dowels, then place micro-concrete jacket with adequate compaction.',
              'Cure for minimum 7 days and conduct hammer sounding / rebound checks before reloading.',
            ],
            materials: [
              'Low-viscosity structural epoxy resin',
              'Corrosion inhibitor and passivation slurry',
              'Micro-concrete (30 MPa+) or steel jacket plates',
              'Additional rebar ties/stirrups and anchors',
            ],
            tools: ['Injection pump', 'Needle packers', 'Rebar cutter/bender', 'Concrete vibrator', 'Torque wrench'],
            estimatedQuantities: [
              `Epoxy resin: ${epoxyQtyKg} kg`,
              `Jacketing concrete: ${jacketConcreteM3.toFixed(2)} m3`,
              `Reinforcement steel: ${steelQtyKg} kg`,
            ],
          })
        }

        if (damageClassification.some((item) => item.toLowerCase().includes('settlement') || item.toLowerCase().includes('foundation')) || hazardOverlay.liquefaction === 'High') {
          retrofitMeasures.push({
            title: 'Underpinning + Drainage and Plinth Stabilization',
            applicability: 'Use where crack patterns and tilt indicate differential footing movement.',
            steps: [
              'Carry out level survey and crack gauge monitoring for at least 7-14 days to confirm active settlement.',
              'Execute staged underpinning (alternate bays) to avoid sudden load transfer and maintain stability.',
              'Cast underpinning blocks/grade beams with dowels into existing footings as per engineer detail.',
              'Improve perimeter drainage, repair downpipes, and slope surface runoff away from foundations.',
            ],
            materials: [
              'Lean concrete and reinforced underpinning concrete',
              'Dowel bars and shear keys',
              'Drain pipes, filter media, geotextile',
              'Waterproofing compound for plinth zone',
            ],
            tools: ['Auto level', 'Total station (if available)', 'Concrete mixer', 'Compactor', 'Dewatering pump'],
            estimatedQuantities: [
              `Underpinning concrete: ${underpinVolumeM3.toFixed(2)} m3`,
              `Dowel bars: ${Math.max(10, Math.round(underpinVolumeM3 * 12))} nos`,
              `Perimeter drainage trench: ${Math.max(8, Math.round(representativeAreaM2 * 0.45))} m`,
            ],
          })
        }

        if (retrofitMeasures.length === 0) {
          retrofitMeasures.push({
            title: 'Targeted Repair + Preventive Reinforcement',
            applicability: 'Use when defects are localized and structural continuity is mostly intact.',
            steps: [
              'Map all defects and verify active vs dormant cracks.',
              'Seal minor cracks, patch damaged zones, and anchor vulnerable non-structural components.',
              'Install monitoring markers and schedule periodic review every 3 months.',
            ],
            materials: ['Flexible crack sealant', 'Polymer mortar', 'Anchors and fasteners'],
            tools: ['Hand tools', 'Moisture meter', 'Crack width gauge'],
            estimatedQuantities: [
              `Sealant: ${Math.max(2, Math.round(crackLengthM * 0.12))} cartridges`,
              `Repair mortar: ${Math.max(3, Math.round(representativeAreaM2 * 1.4))} kg`,
            ],
          })
        }

        const materialAdj = cityRates.materialIndex
        const logisticsAdj = cityRates.logisticsIndex
        const laborAdj = cityRates.laborDaily / 2600

        const lineCostItems = [
          { label: 'Crack stitching and masonry repair', amount: crackLengthM * 900 * materialAdj * logisticsAdj * severityFactor },
          { label: 'Epoxy injection works', amount: crackLengthM * 2800 * materialAdj * severityFactor },
          { label: 'Jacketing / strengthening works', amount: jacketConcreteM3 * 92000 * materialAdj * logisticsAdj * severityFactor },
          { label: 'Foundation stabilization and drainage', amount: underpinVolumeM3 * 68000 * materialAdj * logisticsAdj * (severityFactor * 0.85) },
          { label: 'Shoring, safety setup, and engineer inspection', amount: 35000 * logisticsAdj * (severityLevel === 'Critical' ? 1.5 : severityLevel === 'High' ? 1.25 : 1) },
        ]

        const selectedCostItems =
          severityLevel === 'Low'
            ? lineCostItems.slice(0, 3)
            : damageClassification.some((item) => item.toLowerCase().includes('foundation') || item.toLowerCase().includes('settlement'))
              ? lineCostItems
              : lineCostItems.slice(0, 4)

        const laborDays = Math.max(6, Math.round((representativeAreaM2 * severityFactor) / 2.4))
        const laborCost = laborDays * cityRates.laborDaily * laborAdj
        const subtotal = selectedCostItems.reduce((sum, item) => sum + item.amount, 0) + laborCost
        const contingency = subtotal * (severityLevel === 'Critical' ? 0.2 : severityLevel === 'High' ? 0.16 : 0.12)
        const total = subtotal + contingency
        const low = Math.round(total * 0.88)
        const high = Math.round(total * 1.17)

        const safetyPrecautions = [
          'Barricade damaged zone and prevent occupancy under/adjacent to distressed elements during retrofit operations.',
          'Provide temporary props/shoring before chasing cracks, jacketing, or underpinning in load-bearing members.',
          'Use PPE (helmet, gloves, eye and respiratory protection) and enforce dust/noise controls during cutting and drilling.',
          severityLevel === 'Critical'
            ? 'Perform work under daily supervision of a structural engineer; stop work immediately if crack width increases or differential movement is observed.'
            : 'Record crack widths before/after interventions and verify no further propagation after curing.',
          'Do not remove wall sections, footings, or reinforcement without approved sequence and temporary stability checks.',
        ]

        guidanceResults.push({
          id: `guidance-${Date.now()}-${index}`,
          fileName: file.name || `Image ${index + 1}`,
          summary: analysis.summary,
          safetyNote: analysis.safetyNote,
          visibility: analysis.imageQuality.visibility,
          damageClassification,
          severityLevel,
          probableCauses: Array.from(probableCauseSet),
          riskAssessment,
          retrofitMeasures,
          safetyPrecautions,
          locationCostEstimate: {
            province: locationProvince,
            city: locationCity,
            laborDailyPkr: cityRates.laborDaily,
            materialIndex: cityRates.materialIndex,
            logisticsIndex: cityRates.logisticsIndex,
            totalLowPkr: low,
            totalHighPkr: high,
            lineItems: [
              ...selectedCostItems.map((item) => `${item.label}: PKR ${Math.round(item.amount).toLocaleString()}`),
              `Skilled labor (${laborDays} crew-days): PKR ${Math.round(laborCost).toLocaleString()}`,
              `Contingency and QA allowance: PKR ${Math.round(contingency).toLocaleString()}`,
            ],
          },
        })
      }

      setRetrofitGuidanceResults(guidanceResults)
    } finally {
      setIsGeneratingRetrofitGuidance(false)
    }
  }

  const savePreferences = (offline: boolean, lightweight: boolean) => {
    localStorage.setItem('r360-offline', String(offline))
    localStorage.setItem('r360-lightweight', String(lightweight))
  }

  const downloadRetrofitEstimate = () => {
    if (!retrofitFinalEstimate) {
      setRetrofitError('Calculate retrofit estimate first, then download the report.')
      return
    }

    const doc = new jsPDF()
    const provinceProfile = provinceRisk[retrofitFinalEstimate.province] ?? provinceRisk.Punjab
    const defectCount = retrofitImageSeriesResults.reduce((sum, item) => sum + item.defectCount, 0)

    doc.setFontSize(16)
    doc.text('Resilience360 Retrofit Estimate', 14, 18)
    doc.setFontSize(11)
    doc.text(`Date: ${new Date().toLocaleString()}`, 14, 28)
    doc.text(`Province: ${retrofitFinalEstimate.province}`, 14, 36)
    doc.text(`City/District: ${retrofitFinalEstimate.city}`, 14, 44)
    doc.text(`Structure Type: ${structureType}`, 14, 52)
    doc.text(`Estimate Source: ${retrofitFinalEstimate.estimateSource}`, 14, 60)
    doc.text(`Retrofit Scope: ${retrofitFinalEstimate.scope}`, 14, 68)
    doc.text(`Defect Severity: ${retrofitFinalEstimate.damageLevel}`, 14, 76)
    doc.text(`Analyzed Photos: ${retrofitFinalEstimate.imageCount}`, 14, 84)
    doc.text(`Inferred Area: ${retrofitFinalEstimate.totalAreaSqft.toLocaleString()} sq ft`, 14, 92)
    doc.text(`Estimated Duration: ${retrofitFinalEstimate.durationWeeks} weeks`, 14, 100)
    doc.text(`Location Cost Factor: ${retrofitFinalEstimate.locationFactor.toFixed(2)}x`, 14, 108)
    doc.text(`Estimated Total: PKR ${Math.round(retrofitFinalEstimate.totalCost).toLocaleString()}`, 14, 116)
    doc.text(
      `Estimated Range: PKR ${Math.round(retrofitFinalEstimate.minTotalCost).toLocaleString()} - PKR ${Math.round(retrofitFinalEstimate.maxTotalCost).toLocaleString()}`,
      14,
      124,
    )
    doc.text(`Effective Rate: PKR ${Math.round(retrofitFinalEstimate.sqftRate).toLocaleString()}/sq ft`, 14, 132)
    doc.text(`Affected Area (average): ${Math.round(retrofitFinalEstimate.affectedAreaPercent)}%`, 14, 140)
    doc.text(`Urgency: ${retrofitFinalEstimate.urgencyLevel}`, 14, 148)

    doc.text('Hazard Profile:', 14, 160)
    doc.text(`- Earthquake: ${provinceProfile.earthquake}`, 18, 168)
    doc.text(`- Flood: ${provinceProfile.flood}`, 18, 176)
    doc.text(`- Landslide: ${provinceProfile.landslide}`, 18, 184)

    const summary =
      retrofitImageSeriesResults[0]?.summary ??
      visionAnalysis?.summary ??
      'No model summary available. Estimate based on uploaded image series and calculator inputs.'
    const clippedSummary = summary.length > 110 ? `${summary.slice(0, 107)}...` : summary
    doc.text(`Model Summary: ${clippedSummary}`, 14, 196)
    doc.text(`Detected Defects: ${defectCount}`, 14, 204)

    const filename = `resilience360-retrofit-estimate-${Date.now()}.pdf`
    doc.save(filename)
  }

  const answerLocalAdvisory = (question: string) => {
    const lower = question.toLowerCase()
    const profile = selectedDistrictProfile
    if (!profile) {
      return districtUiLanguage === 'Urdu'
        ? 'براہِ کرم پہلے صوبہ اور ضلع منتخب کریں تاکہ میں مقامی رسک ایکشن دے سکوں۔'
        : 'Please select your province and district first so I can provide local NDMA-style risk actions.'
    }

    const nextStep =
      districtUiLanguage === 'Urdu' ? 'اگلا قدم: ضلعی رپورٹ ڈاؤن لوڈ کریں اور کمیونٹی پلان شیئر کریں۔' : "Here's what you can do next: download the district report and share the checklist with your community."

    if (lower.includes('flood')) {
      return districtUiLanguage === 'Urdu'
        ? `${profile.district}: سیلاب رسک ${profile.flood} ہے۔ پلنتھ اونچی کریں، نکاسی صاف رکھیں، اور برقی پوائنٹس محفوظ کریں۔ ${nextStep}`
        : `${profile.district}: flood risk is ${profile.flood}. Prioritize plinth elevation, drain clearance, and safe power routing. ${nextStep}`
    }
    if (lower.includes('earthquake') || lower.includes('seismic')) {
      return districtUiLanguage === 'Urdu'
        ? `${profile.district}: زلزلہ رسک ${profile.earthquake} ہے۔ کنفائنمنٹ بینڈ، روف وال اینکرنگ، اور سیڑھی کور کی مضبوطی پر توجہ دیں۔ ${nextStep}`
        : `${profile.district}: earthquake risk is ${profile.earthquake}. Focus on confinement bands, roof-wall anchorage, and stair core safety. ${nextStep}`
    }
    if (lower.includes('school') || lower.includes('hospital') || lower.includes('critical')) {
      return districtUiLanguage === 'Urdu'
        ? `${profile.district} میں اہم عمارتوں کے لیے پہلے نان اسٹرکچرل خطرات دور کریں، پھر اسٹرکچرل کمزوریوں پر کام کریں۔ آغاز: ${profile.resilienceActions[0]}`
        : `For critical facilities in ${profile.district}, first retrofit non-structural hazards, then structural weak points. Start with: ${profile.resilienceActions[0]}`
    }
    if (lower.includes('cost') || lower.includes('budget')) {
      return districtUiLanguage === 'Urdu'
        ? `ضلع کے مطابق لاگت کے لیے Retrofit Guide کھولیں۔ ${profile.district} میں آغاز ان اقدامات سے کریں: ${profile.resilienceActions.slice(0, 2).join(' | ')}۔`
        : `Open Retrofit Guide for district-adjusted costing. For ${profile.district}, begin with high-impact actions: ${profile.resilienceActions.slice(0, 2).join(' | ')}.`
    }

    return districtUiLanguage === 'Urdu'
      ? `${profile.district} میں انفرا رسک ${profile.infraRisk} ہے۔ بنیادی کمزوری: ${profile.dominantStructure}۔ تجویز کردہ اقدامات: ${profile.resilienceActions.join(' | ')}`
      : `${profile.district} infrastructure risk is ${profile.infraRisk}. Dominant vulnerability: ${profile.dominantStructure}. Recommended actions: ${profile.resilienceActions.join(' | ')}`
  }

  const sendLocalAdvisoryQuestion = async () => {
    const question = advisoryQuestion.trim()
    if (!question) return

    setAdvisoryError(null)
    setIsAskingAdvisory(true)
    setAdvisoryMessages((messages) => [...messages, { role: 'user', text: question }])
    setAdvisoryQuestion('')

    try {
      const result = await askLocalAdvisory({
        question,
        province: selectedProvince,
        district: selectedDistrict,
        riskLayer: mapLayer,
        riskValue,
        language: districtUiLanguage,
        districtProfile: selectedDistrictProfile,
      })

      setAdvisoryMessages((messages) => [...messages, { role: 'assistant', text: result.answer }])
    } catch (error) {
      const fallback = answerLocalAdvisory(question)
      setAdvisoryMessages((messages) => [...messages, { role: 'assistant', text: fallback }])
      setAdvisoryError(error instanceof Error ? error.message : 'AI advisory temporarily unavailable. Showing local fallback answer.')
    } finally {
      setIsAskingAdvisory(false)
    }
  }

  const downloadLatestAdvisoryAnswerPdf = () => {
    const latestAssistant = [...advisoryMessages].reverse().find((message) => message.role === 'assistant')
    const latestQuestion = [...advisoryMessages].reverse().find((message) => message.role === 'user')
    if (!latestAssistant) return

    const doc = new jsPDF({ unit: 'mm', format: 'a4' })
    const margin = 12
    const width = doc.internal.pageSize.getWidth() - margin * 2
    let cursorY = 18

    doc.setFontSize(14)
    doc.text('Resilience360 - Advisory Answer Snapshot', margin, cursorY)
    cursorY += 8

    doc.setFontSize(10)
    doc.text(`Province: ${selectedProvince} | District: ${selectedDistrict ?? 'Not selected'} | Layer: ${mapLayer} (${riskValue})`, margin, cursorY)
    cursorY += 7
    doc.text(`Generated: ${new Date().toLocaleString()}`, margin, cursorY)
    cursorY += 8

    if (latestQuestion) {
      const questionLines = doc.splitTextToSize(`Question: ${latestQuestion.text}`, width)
      doc.setFont('helvetica', 'bold')
      doc.text(questionLines, margin, cursorY)
      cursorY += questionLines.length * 5 + 3
      doc.setFont('helvetica', 'normal')
    }

    const answerLines = doc.splitTextToSize(`Answer: ${latestAssistant.text}`, width)
    doc.text(answerLines, margin, cursorY)

    doc.save(`resilience360-advisory-answer-${selectedProvince}-${selectedDistrict ?? 'district'}-${Date.now()}.pdf`)
  }

  const copyLatestAdvisoryAnswer = async () => {
    const latestAssistant = [...advisoryMessages].reverse().find((message) => message.role === 'assistant')
    if (!latestAssistant) return

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(latestAssistant.text)
      } else {
        const textArea = document.createElement('textarea')
        textArea.value = latestAssistant.text
        document.body.appendChild(textArea)
        textArea.select()
        document.execCommand('copy')
        document.body.removeChild(textArea)
      }

      setAdvisoryCopyMsg('Answer copied.')
      window.setTimeout(() => setAdvisoryCopyMsg(null), 1800)
    } catch {
      setAdvisoryCopyMsg('Copy failed.')
      window.setTimeout(() => setAdvisoryCopyMsg(null), 1800)
    }
  }

  const requestCurrentUserLocation = () => {
    if (!('geolocation' in navigator)) {
      setLocationAccessMsg('Geolocation is not supported on this device/browser.')
      window.setTimeout(() => setLocationAccessMsg(null), 3000)
      return
    }

    setIsDetectingLocation(true)
    setLocationAccessMsg('Requesting location permission...')

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const rawLat = position.coords.latitude
        const rawLng = position.coords.longitude
        const lat = rawLat.toFixed(6)
        const lng = rawLng.toFixed(6)
        const gpsText = `${lat}, ${lng}`
        setDetectedUserLocation({ lat: rawLat, lng: rawLng })
        const nearestDistrict = findNearestCenterName({ lat: rawLat, lng: rawLng }, districtCenters)
        const nearestProvince = getProvinceForDistrict(nearestDistrict) || findNearestCenterName({ lat: rawLat, lng: rawLng }, provinceCenters)
        const nearestDistrictsInProvince = nearestProvince ? listDistrictsByProvince(nearestProvince) : []
        const hasDistrictInDropdown = nearestDistrictsInProvince.includes(nearestDistrict)
        const nearestProvinceCities = nearestProvince ? (pakistanCitiesByProvince[nearestProvince] ?? []) : []

        setStructureReviewGps(gpsText)

        if (nearestProvince) {
          setSelectedProvince(nearestProvince)
          setApplyProvince(nearestProvince)
          setDesignProvince(nearestProvince)
        }

        if (nearestDistrict && hasDistrictInDropdown) {
          setSelectedDistrict(nearestDistrict)
          setApplyCity(nearestDistrict)
        } else {
          setSelectedDistrict(null)
          if (nearestProvinceCities.length > 0) {
            setApplyCity(nearestProvinceCities[0])
          }
        }

        const districtProfileForHazard = nearestProvince
          ? findDistrictRiskProfile(nearestProvince, hasDistrictInDropdown ? nearestDistrict : null)
          : null
        const provinceProfileForHazard = nearestProvince ? provinceRisk[nearestProvince] : null
        const districtFlood = districtProfileForHazard?.flood === 'Very High' || districtProfileForHazard?.flood === 'High'
        const districtEarthquake =
          districtProfileForHazard?.earthquake === 'Very High' || districtProfileForHazard?.earthquake === 'High'
        const provinceFlood = provinceProfileForHazard?.flood === 'Very High' || provinceProfileForHazard?.flood === 'High'
        const provinceEarthquake =
          provinceProfileForHazard?.earthquake === 'Very High' || provinceProfileForHazard?.earthquake === 'High'

        if ((districtFlood && !districtEarthquake) || (provinceFlood && !provinceEarthquake)) {
          setApplyHazard('flood')
        } else if ((districtEarthquake && !districtFlood) || (provinceEarthquake && !provinceFlood)) {
          setApplyHazard('earthquake')
        }

        try {
          const reverseUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`
          const reverseResponse = await fetch(reverseUrl, {
            headers: { 'Accept-Language': 'en' },
          })

          if (reverseResponse.ok) {
            const reverseData = await reverseResponse.json() as { display_name?: string }
            if (reverseData.display_name) {
              setLocationText(`${reverseData.display_name} (${gpsText})`)
            } else {
              setLocationText(`Exact GPS: ${gpsText}`)
            }
          } else {
            setLocationText(`Exact GPS: ${gpsText}`)
          }
        } catch {
          setLocationText(`Exact GPS: ${gpsText}`)
        }

        if (nearestProvince && nearestDistrict && hasDistrictInDropdown) {
          setLocationAccessMsg(`Exact location captured and mapped to ${nearestDistrict}, ${nearestProvince}.`)
        } else if (nearestProvince) {
          setLocationAccessMsg(`Exact location captured and mapped to nearest province: ${nearestProvince}.`)
        } else {
          setLocationAccessMsg('Exact location captured successfully.')
        }
        setIsDetectingLocation(false)
        window.setTimeout(() => setLocationAccessMsg(null), 3000)
      },
      (error) => {
        let message = 'Unable to access your location.'
        if (error.code === error.PERMISSION_DENIED) message = 'Location permission denied. Please allow location access and try again.'
        if (error.code === error.POSITION_UNAVAILABLE) message = 'Location unavailable. Please check GPS/network and try again.'
        if (error.code === error.TIMEOUT) message = 'Location request timed out. Please try again.'

        setLocationAccessMsg(message)
        setIsDetectingLocation(false)
        window.setTimeout(() => setLocationAccessMsg(null), 3500)
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      },
    )
  }

  useEffect(() => {
    if (activeSection !== 'applyRegion') {
      setHasTriedApplyAutoLocation(false)
      return
    }

    if (hasTriedApplyAutoLocation) return
    setHasTriedApplyAutoLocation(true)

    if (!detectedUserLocation) {
      requestCurrentUserLocation()
    }
  }, [activeSection, detectedUserLocation, hasTriedApplyAutoLocation])

  const loadCommunityIssueReports = useCallback(async () => {
    setIsLoadingCommunityIssues(true)
    try {
      const issues = await fetchCommunityIssues()
      setCommunityIssueReports(issues)
    } catch (error) {
      setDistrictProfileSavedMsg(error instanceof Error ? error.message : 'Unable to load community issues right now.')
      window.setTimeout(() => setDistrictProfileSavedMsg(null), 3200)
    } finally {
      setIsLoadingCommunityIssues(false)
    }
  }, [])

  useEffect(() => {
    if (activeSection === 'readiness' || activeSection === 'settings') {
      void loadCommunityIssueReports()
    }
  }, [activeSection, loadCommunityIssueReports])

  const saveCommunityIssueStatusUpdate = async (issueId: string) => {
    const adminToken = communityAdminToken.trim()
    if (!adminToken) {
      setDistrictProfileSavedMsg('Admin token required to update issue status.')
      window.setTimeout(() => setDistrictProfileSavedMsg(null), 2600)
      return
    }

    const nextStatus = communityIssueStatusDrafts[issueId] ?? 'Submitted'
    setIsUpdatingCommunityIssueId(issueId)
    try {
      const updated = await updateCommunityIssueStatus(issueId, nextStatus, adminToken)
      setCommunityIssueReports((previous) => previous.map((issue) => (issue.id === issueId ? updated : issue)))
      setDistrictProfileSavedMsg(`Issue ${issueId} updated to ${updated.status}.`)
      window.setTimeout(() => setDistrictProfileSavedMsg(null), 2600)
    } catch (error) {
      setDistrictProfileSavedMsg(error instanceof Error ? error.message : 'Status update failed.')
      window.setTimeout(() => setDistrictProfileSavedMsg(null), 3200)
    } finally {
      setIsUpdatingCommunityIssueId(null)
    }
  }

  const runSmartDrainageAlertCheck = () => {
    const hasRainSignals =
      filteredHazardAlerts.some((item) => item.type === 'Flood Warning' || item.type === 'Heavy Rain') ||
      Boolean(pmdLiveSnapshot?.warning)
    if (hasRainSignals && (riskValue === 'High' || riskValue === 'Very High')) {
      setSmartDrainageStatus(
        'Heavy rain risk detected for your zone. Avoid low-lying routes, use raised roads, and monitor PMD radar every 30 minutes.',
      )
      return
    }
    setSmartDrainageStatus('No high-severity rain blockage signal right now. Keep monitoring PMD updates.')
  }

  const submitStructureRiskReview = async () => {
    if (!structureReviewFile) {
      setStructureReviewError('Please upload a CAD/BIM or structural drawing file for review.')
      return
    }

    setIsSubmittingStructureReview(true)
    setStructureReviewError(null)

    try {
      const profileText = selectedDistrictProfile
        ? `earthquake=${selectedDistrictProfile.earthquake}, flood=${selectedDistrictProfile.flood}, infra=${selectedDistrictProfile.infraRisk}`
        : `earthquake=${provinceRisk[selectedProvince].earthquake}, flood=${provinceRisk[selectedProvince].flood}, infra=${provinceRisk[selectedProvince].infraRisk}`

      const result = await analyzeBuildingWithVision({
        image: structureReviewFile,
        structureType: structureReviewType,
        province: selectedProvince,
        location: `${selectedDistrict ?? 'District'} ${structureReviewGps ? `(${structureReviewGps})` : ''} | floors=${cadNumFloors} | built=${cadYearBuilt}`,
        riskProfile: `${profileText}, cadFile=${structureReviewFile.name}, format=${structureReviewFile.type || 'unknown'}`,
      })

      setStructureReviewResult(result)
    } catch (error) {
      setStructureReviewResult(null)
      setStructureReviewError(error instanceof Error ? error.message : 'Structure risk review failed.')
    } finally {
      setIsSubmittingStructureReview(false)
    }
  }

  const loadLiveAlerts = useCallback(async () => {
    setIsLoadingAlerts(true)
    setAlertError(null)
    try {
      const latest = await fetchLiveAlerts()
      setAlertLog(latest)
      localStorage.setItem('r360-live-alerts', JSON.stringify(latest))
    } catch {
      setAlertError('Live feed could not be loaded. Showing last cached alerts if available.')
    } finally {
      setIsLoadingAlerts(false)
    }
  }, [])

  const loadPmdLive = useCallback(async () => {
    setIsLoadingPmdLive(true)
    setPmdLiveError(null)
    try {
      const latest = await fetchPmdLiveSnapshot()
      setPmdLiveSnapshot(latest)
      localStorage.setItem('r360-pmd-live', JSON.stringify(latest))
    } catch {
      setPmdLiveError('PMD live weather/radar snapshot is temporarily unavailable. Showing last cached snapshot if available.')
    } finally {
      setIsLoadingPmdLive(false)
    }
  }, [])

  const loadGlobalEarthquakes = useCallback(async () => {
    setIsLoadingGlobalEarthquakes(true)
    setGlobalEarthquakeError(null)
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 16000)

    try {
      const fetchLiveFeed = async (feedUrl: string) => {
        const separator = feedUrl.includes('?') ? '&' : '?'
        const cacheBustedUrl = `${feedUrl}${separator}_ts=${Date.now()}`
        const response = await fetch(cacheBustedUrl, {
          signal: controller.signal,
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache',
            Pragma: 'no-cache',
          },
        })

        if (!response.ok) {
          throw new Error(`Live earthquake feed request failed with status ${response.status}.`)
        }

        return (await response.json()) as {
          features?: Array<{
            id?: string
            properties?: {
              mag?: number | null
              place?: string
              time?: number
              url?: string
            }
            geometry?: {
              coordinates?: number[]
            }
          }>
        }
      }

      const targets = [
        ...buildApiTargets('/api/global-earthquakes'),
        GLOBAL_EARTHQUAKE_FEED_URL,
        GLOBAL_EARTHQUAKE_FEED_URL_BACKUP,
        `${GLOBAL_EARTHQUAKE_PROXY_PREFIX}${encodeURIComponent(GLOBAL_EARTHQUAKE_FEED_URL)}`,
        `${GLOBAL_EARTHQUAKE_PROXY_PREFIX}${encodeURIComponent(GLOBAL_EARTHQUAKE_FEED_URL_BACKUP)}`,
      ]

      let payload: {
        features?: Array<{
          id?: string
          properties?: {
            mag?: number | null
            place?: string
            time?: number
            url?: string
          }
          geometry?: {
            coordinates?: number[]
          }
        }>
      } | null = null

      for (const target of [...new Set(targets)]) {
        try {
          const candidate = await fetchLiveFeed(target)
          if ((candidate.features?.length ?? 0) > 0) {
            payload = candidate
            break
          }
        } catch {
          // try next target
        }
      }

      if (!payload) {
        throw new Error('No live earthquake targets responded with data.')
      }

      // Pakistan bounds for prioritization
      const PAKISTAN_BOUNDS = {
        minLat: 23.0,
        maxLat: 37.0,
        minLng: 60.0,
        maxLng: 78.0,
      }

      const isInPakistan = (coords: number[]) => {
        const lng = Number(coords[0] ?? 0)
        const lat = Number(coords[1] ?? 0)
        return lat >= PAKISTAN_BOUNDS.minLat && lat <= PAKISTAN_BOUNDS.maxLat &&
               lng >= PAKISTAN_BOUNDS.minLng && lng <= PAKISTAN_BOUNDS.maxLng
      }

      // Separate Pakistan and global earthquakes
      const allFeatures = payload.features ?? []
      const pakistanFeatures = allFeatures.filter(f => isInPakistan(f.geometry?.coordinates ?? []))
      const globalFeatures = allFeatures.filter(f => !isInPakistan(f.geometry?.coordinates ?? []))

      // Prioritize Pakistan earthquakes: show all Pakistan quakes + recent global ones
      const prioritized = [
        ...pakistanFeatures,
        ...globalFeatures.sort((a, b) => Number(b.properties?.time ?? 0) - Number(a.properties?.time ?? 0)).slice(0, 50)
      ]

      const latest = prioritized
        .sort((a, b) => Number(b.properties?.time ?? 0) - Number(a.properties?.time ?? 0))
        .slice(0, 100)
        .map((feature, index) => {
          const coords = feature.geometry?.coordinates ?? []
          const lng = Number(coords[0] ?? 0)
          const lat = Number(coords[1] ?? 0)
          const depthKm = Number(coords[2] ?? 0)
          const magnitude = Number(feature.properties?.mag ?? 0)
          return {
            id: String(feature.id ?? `eq-${index}`),
            magnitude,
            place: String(feature.properties?.place ?? 'Unknown location'),
            time: new Date(Number(feature.properties?.time ?? Date.now())).toISOString(),
            depthKm,
            lat,
            lng,
            url: String(feature.properties?.url ?? 'https://earthquake.usgs.gov/earthquakes/'),
          }
        })
        .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng))

      console.log(`Earthquake data loaded: Total=${latest.length}, Pakistan=${pakistanFeatures.length}, Global=${globalFeatures.length}`)

      const syncedAt = new Date().toISOString()
      setGlobalEarthquakesSyncedAt(syncedAt)

      setGlobalEarthquakes(latest)
      localStorage.setItem('r360-global-earthquakes', JSON.stringify(latest))
      localStorage.setItem('r360-global-earthquakes-synced-at', syncedAt)

      if (latest.length > 0) {
        const stillExists = latest.some((item) => item.id === selectedGlobalEarthquakeId)
        setSelectedGlobalEarthquakeId(stillExists ? selectedGlobalEarthquakeId : latest[0].id)
        setShowGlobalEarthquakesOnMap(false)
        setGlobalEarthquakeMapFocusToken((value) => value + 1)
      }
    } catch {
      setGlobalEarthquakeError('Global live earthquake feed is temporarily unavailable. Showing last cached updates if available.')
    } finally {
      window.clearTimeout(timer)
      setIsLoadingGlobalEarthquakes(false)
    }
  }, [])

  useEffect(() => {
    if (activeSection !== 'warning' && activeSection !== 'riskMaps') return
    if (alertLog.length === 0) {
      void loadLiveAlerts()
    }
  }, [activeSection, alertLog.length, loadLiveAlerts])

  useEffect(() => {
    if (activeSection !== 'warning') return
    if (!pmdLiveSnapshot) {
      void loadPmdLive()
    }

    const timer = window.setInterval(() => {
      void loadPmdLive()
    }, 180000)

    return () => window.clearInterval(timer)
  }, [activeSection, loadPmdLive, pmdLiveSnapshot])

  useEffect(() => {
    if (activeSection !== 'riskMaps') return
    if (globalEarthquakes.length === 0) {
      void loadGlobalEarthquakes()
    }

    const timer = window.setInterval(() => {
      void loadGlobalEarthquakes()
    }, 180000)

    return () => window.clearInterval(timer)
  }, [activeSection, globalEarthquakes.length, loadGlobalEarthquakes])

  useEffect(() => {
    const onHashChange = () => {
      setIsQaRoute(window.location.hash === '#qa-responsive')
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  if (isQaRoute) {
    return <ResponsiveQa />
  }

  const renderSection = () => {
    if (!activeSection) return null

    if (activeSection === 'bestPractices') {
      return (
        <div className="panel section-panel section-best-practices">
          <h2>{t.sections.bestPractices}</h2>
          <div className="inline-controls best-practices-controls">
            <label className="best-practices-label">
              Hazard Type
              <select
                value={bestPracticeHazard}
                onChange={(event) => setBestPracticeHazard(event.target.value as 'flood' | 'earthquake')}
              >
                <option value="flood">Flood</option>
                <option value="earthquake">Earthquake</option>
              </select>
            </label>
          </div>

          {visibleGlobalPractices.map((practice) => {
            const practiceImage = getBestPracticeImage(practice.title)

            return (
              <details key={`${practice.title}-${practice.region}`} className="best-practice-item">
                <summary>{practice.title}</summary>
                {practiceImage && (
                  <img
                    className="practice-image"
                    src={practiceImage}
                    alt={`${practice.title} AI illustration`}
                    loading="lazy"
                  />
                )}
                <p>
                  <strong>Global Reference:</strong> {practice.region}
                </p>
                <p>{practice.summary}</p>
                <ol>
                  {practice.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <p>
                  <strong>Benefit-Cost Ratio:</strong> {practice.bcr}
                </p>
                <button
                  className="best-practice-action"
                  onClick={() => {
                    setApplyHazard(bestPracticeHazard)
                    navigateToSection('applyRegion')
                  }}
                >
                  📍 Construct in my Region
                </button>
              </details>
            )
          })}

          {bestPracticeVisibleCount < globalPracticeLibrary[bestPracticeHazard].length && (
            <button className="best-practices-load-more" onClick={() => setBestPracticeVisibleCount((value) => value + 2)}>
              ➕ Load More Global Practices
            </button>
          )}
        </div>
      )
    }

    if (activeSection === 'riskMaps') {
      return (
        <div className="panel section-panel section-risk-maps risk-zone-dashboard">
          <h2 className="risk-zone-title">
            {t.sections.riskMaps}
            <span>Explore &amp; Analyze Hazard Risk Across Pakistan</span>
          </h2>
          <div className="context-split-layout risk-zone-top-grid">
            <aside className="context-left-panel risk-zone-summary-card">
              <h3>Selection Summary</h3>
              <p>
                <strong>Province:</strong> {selectedProvince}
              </p>
              <p>
                <strong>District:</strong> {selectedDistrict ?? 'All districts'}
              </p>
              <p>
                <strong>Layer:</strong> {mapLayer === 'infraRisk' ? 'Infrastructure Risk' : mapLayer}
              </p>
              <p>
                <strong>Selected Risk:</strong> {riskValue}
              </p>
            </aside>
            <div className="context-main-panel">
              <div className="inline-controls risk-primary-controls">
                <label>
                  Layer
                  <select value={mapLayer} onChange={(event) => setMapLayer(event.target.value as typeof mapLayer)}>
                    <option value="earthquake">Earthquake</option>
                    <option value="flood">Flood</option>
                    <option value="infraRisk">Infrastructure Risk</option>
                  </select>
                </label>
                <label>
                  Province
                  <select
                    value={selectedProvince}
                    onChange={(event) => {
                      setSelectedProvince(event.target.value)
                      setSelectedDistrict(null)
                    }}
                  >
                    {Object.keys(provinceRisk).map((province) => (
                      <option key={province}>{province}</option>
                    ))}
                  </select>
                  </label>
                <label>
                  District
                  <select value={selectedDistrict ?? ''} onChange={(event) => setSelectedDistrict(event.target.value || null)}>
                    <option value="">Select District</option>
                    {availableMapDistricts.map((district) => (
                      <option key={district} value={district}>
                        {district}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Report Language
                  <select
                    value={districtReportLanguage}
                    onChange={(event) => setDistrictReportLanguage(event.target.value as typeof districtReportLanguage)}
                  >
                    <option>English</option>
                    <option>Urdu</option>
                  </select>
                </label>
                <label>
                  Alert Window
                  <select value={alertFilterWindow} onChange={(event) => setAlertFilterWindow(event.target.value as AlertFilterWindow)}>
                    <option value="24h">Last 24h</option>
                    <option value="7d">Last 7 days</option>
                    <option value="ongoing">Ongoing</option>
                  </select>
                </label>
              </div>
            </div>
          </div>
          <div className="inline-controls risk-action-controls">
            <button onClick={requestCurrentUserLocation} disabled={isDetectingLocation}>
              {isDetectingLocation ? '📡 Detecting Location...' : '📡 Use My Location'}
            </button>
          </div>
          {locationAccessMsg && <p>{locationAccessMsg}</p>}
          {districtProfileSavedMsg && <p>{districtProfileSavedMsg}</p>}
          <div className="alerts risk-progress-panel">
            <p>
              Loading progress: <strong>{riskActionProgress}%</strong>
            </p>
            <progress value={riskActionProgress} max={100} />
          </div>
          <div className="map-fullscreen-actions">
            <button
              type="button"
              className="map-fullscreen-launch"
              onClick={() => {
                const fullscreenMapUrl = `${import.meta.env.BASE_URL}pakistan-risk-map-fullscreen.html#autofs=1`
                window.open(fullscreenMapUrl, '_blank', 'noopener,noreferrer')
              }}
            >
              🗺️ Fullscreen Pakistan Risk Map
            </button>
          </div>
          <RiskMap
            layer={mapLayer}
            selectedProvince={selectedProvince}
            selectedDistrict={selectedDistrict}
            riskByProvince={provinceRisk}
            districtRiskLookup={districtRiskLookup}
            alertMarkers={filteredHazardAlerts}
            globalEarthquakeMarkers={globalEarthquakes}
            historicalDisasterEvents={pakistanHistoricalDisasterEvents}
            showGlobalEarthquakeMarkers={showGlobalEarthquakesOnMap}
            globalEarthquakeFocusToken={globalEarthquakeMapFocusToken}
            userLocationMarker={detectedUserLocation}
            colorblindFriendly={colorblindFriendlyMap}
            onSelectProvince={setSelectedProvince}
            onSelectDistrict={setSelectedDistrict}
          />
          <div className="risk-source-strip">
            <p>Boundary Layer • Global Seismic Risk (ADM1 + ADM2) • Pakistan • {selectedProvince}{selectedDistrict ? ` • ${selectedDistrict}` : ''}</p>
            <p>
              Selected Risk Level: <strong>{riskValue}</strong>
            </p>
          </div>

          {selectedDistrict && (
            <div className="retrofit-model-output risk-card">
              <h3>District Action Panel</h3>
              <p>
                District Selected: <strong>{selectedDistrict}</strong>
              </p>
              <p>
                Dominant Structure: <strong>{selectedDistrictProfile?.dominantStructure ?? 'Local survey required'}</strong>
              </p>
              {selectedDistrictProfile && (
                <p>
                  Vulnerability Score (EQ/Flood):{' '}
                  <strong>
                    {selectedDistrictProfile.structureScores.earthquake.toFixed(2)} /{' '}
                    {selectedDistrictProfile.structureScores.flood.toFixed(2)}
                  </strong>
                </p>
              )}
              <ul>
                {(selectedDistrictProfile?.resilienceActions ?? [
                  'Start ward-level hazard walk and identify weak structures.',
                  'Prioritize school/clinic retrofits before monsoon and winter seasons.',
                  'Display evacuation routes and communication points in public places.',
                ]).map((action) => (
                  <li key={action}>{action}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="risk-insights-grid">
            <div className="global-earthquake-panel global-earthquake-alerts-card risk-card risk-earthquake-card">
              <div className="global-earthquake-alerts-head">
                <h3>🌍 Live Earthquake Alerts</h3>
              </div>
              <button
                type="button"
                className="global-earthquake-launch-btn"
                onClick={() => {
                  const liveAlertsUrl = `${import.meta.env.BASE_URL}live-earthquake-alerts.html`
                  window.open(liveAlertsUrl, '_blank', 'noopener,noreferrer')
                }}
              >
                View Live Earthquake Alerts
              </button>
            </div>

            <div className="retrofit-model-output risk-card risk-chatbot-card">
              <h3>
                <button type="button" className="section-collapsible-toggle" onClick={() => togglePanel('riskLocalAdvisoryChatbot')} aria-expanded={expandedPanels.riskLocalAdvisoryChatbot}>
                  <span>Local Advisory Chatbot</span>
                  <span>{expandedPanels.riskLocalAdvisoryChatbot ? '▾' : '▸'}</span>
                </button>
              </h3>
              {expandedPanels.riskLocalAdvisoryChatbot && (
                <>
                  <p>Ask for district-level action advice, retrofit priorities, or hazard-specific guidance.</p>
                  <div className="inline-controls">
                    <input
                      type="text"
                      value={advisoryQuestion}
                      onChange={(event) => setAdvisoryQuestion(event.target.value)}
                      placeholder="e.g., What should schools in this district do before monsoon?"
                    />
                    <button onClick={() => { void sendLocalAdvisoryQuestion() }} disabled={isAskingAdvisory}>
                      {isAskingAdvisory ? '💬 Thinking...' : '💬 Ask'}
                    </button>
                  </div>
                  {advisoryError && <p>{advisoryError}</p>}
                  {advisoryMessages.length > 0 && (
                    <div>
                      {advisoryMessages.slice(-6).map((message, idx) => (
                        <p key={`${message.role}-${idx}`}>
                          <strong>{message.role === 'user' ? 'You' : 'Advisor'}:</strong> {message.text}
                        </p>
                      ))}
                      <div className="inline-controls">
                        <button onClick={downloadLatestAdvisoryAnswerPdf}>📄 Download Latest Answer (PDF)</button>
                        <button onClick={() => { void copyLatestAdvisoryAnswer() }}>📋 Copy Answer</button>
                      </div>
                      {advisoryCopyMsg && <p>{advisoryCopyMsg}</p>}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="retrofit-model-output risk-card cad-review-card" style={{ padding: '1.1rem 1.2rem', lineHeight: 1.45 }}>
            <button
              type="button"
              onClick={() => setIsStructureReviewExpanded((prev) => !prev)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'transparent',
                border: '1px solid rgba(255,255,255,0.22)',
                color: '#ffffff',
                boxShadow: 'none',
                padding: '0.6rem 0.7rem',
                borderRadius: '8px',
                marginBottom: '0.55rem',
              }}
              aria-expanded={isStructureReviewExpanded}
              aria-controls="structure-review-panel"
            >
              <span style={{ fontSize: '1.08rem', fontWeight: 700, textAlign: 'left' }}>🏗️ Submit My Structure for Risk Review (CAD/BIM)</span>
              <span style={{ fontSize: '0.92rem', fontWeight: 700 }}>{isStructureReviewExpanded ? '▲ Click to Collapse' : '▼ Click to Expand'}</span>
            </button>

            {isStructureReviewExpanded && (
              <div id="structure-review-panel">
                <p style={{ fontSize: '0.88rem', color: '#dbe6f5', marginTop: 0, marginBottom: '0.9rem' }}>
                  Professional workflow for structural screening using civil engineering principles (ACI 318, FEMA 154, Capacity Design, Pakistan Building Code 2007/2023).
                </p>

                <div className="cad-step-card" style={{ backgroundColor: '#f8f9ff', color: '#1b2430', padding: '0.85rem 0.95rem', borderRadius: '8px', marginBottom: '0.8rem', borderLeft: '4px solid #007bff' }}>
                  <h4 style={{ marginTop: 0, marginBottom: '0.3rem', color: '#005fd1', fontSize: '0.95rem', lineHeight: 1.3 }}>STEP 1 — File Upload</h4>
                  <p style={{ marginTop: 0, marginBottom: '0.4rem', fontSize: '0.84rem', lineHeight: 1.4, color: '#1b2430' }}>
                    Accepted files: <strong>.dwg, .dxf, .ifc, .pdf, image scans</strong>
                  </p>
                  <input
                    type="file"
                    accept=".dwg,.dxf,.ifc,.pdf,image/*"
                    onChange={(event) => setStructureReviewFile(event.target.files?.[0] ?? null)}
                  />
                  {structureReviewFile && <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.82rem', color: '#2d7d46' }}>✓ {structureReviewFile.name}</p>}
                </div>

                <div className="cad-step-card" style={{ backgroundColor: '#fff8f0', color: '#1b2430', padding: '0.85rem 0.95rem', borderRadius: '8px', marginBottom: '0.8rem', borderLeft: '4px solid #fd7e14' }}>
                  <h4 style={{ marginTop: 0, marginBottom: '0.3rem', color: '#c65d00', fontSize: '0.95rem', lineHeight: 1.3 }}>STEP 2 — Building Information</h4>
                  <div className="inline-controls" style={{ alignItems: 'stretch', gap: '0.7rem' }}>
                    <label style={{ color: '#1b2430' }}>
                      Structure Type
                      <select value={structureReviewType} onChange={(event) => setStructureReviewType(event.target.value as typeof structureReviewType)}>
                        <option>Home</option>
                        <option>School</option>
                        <option>Clinic</option>
                        <option>Bridge</option>
                        <option>Commercial</option>
                        <option>Industrial</option>
                      </select>
                    </label>
                    <label style={{ color: '#1b2430' }}>
                      Floors
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={cadNumFloors}
                        onChange={(event) => setCadNumFloors(Math.max(1, Number(event.target.value) || 1))}
                      />
                    </label>
                    <label style={{ color: '#1b2430' }}>
                      Year Built
                      <input
                        type="number"
                        min={1900}
                        max={new Date().getFullYear()}
                        value={cadYearBuilt}
                        onChange={(event) => setCadYearBuilt(Math.min(new Date().getFullYear(), Math.max(1900, Number(event.target.value) || 2000)))}
                      />
                    </label>
                    <label style={{ color: '#1b2430' }}>
                      GPS (optional)
                      <input
                        type="text"
                        value={structureReviewGps}
                        onChange={(event) => setStructureReviewGps(event.target.value)}
                        placeholder="29.40, 71.68"
                      />
                    </label>
                  </div>
                </div>

                <div className="cad-step-card" style={{ backgroundColor: '#f0fff4', color: '#1b2430', padding: '0.85rem 0.95rem', borderRadius: '8px', marginBottom: '0.8rem', borderLeft: '4px solid #28a745' }}>
                  <h4 style={{ marginTop: 0, marginBottom: '0.3rem', color: '#157347', fontSize: '0.95rem', lineHeight: 1.3 }}>STEP 3 — Layer Intelligence</h4>
                  <p style={{ marginTop: 0, marginBottom: '0.35rem', fontSize: '0.84rem', lineHeight: 1.4, color: '#1b2430' }}>Detected structural entities from drawing layers (or image inference):</p>
                  <ul style={{ margin: 0, paddingLeft: '1rem', fontSize: '0.85rem', lineHeight: 1.38, color: '#1b2430' }}>
                    <li style={{ color: '#1b2430' }}>Columns (size, spacing, continuity)</li>
                    <li style={{ color: '#1b2430' }}>Beams (depth, span, framing compatibility)</li>
                    <li style={{ color: '#1b2430' }}>Slabs and diaphragms (thickness, load path behavior)</li>
                    <li style={{ color: '#1b2430' }}>Walls/openings (irregularity and torsion contribution)</li>
                  </ul>
                </div>

                <div className="cad-step-card" style={{ backgroundColor: '#fff3f0', color: '#1b2430', padding: '0.85rem 0.95rem', borderRadius: '8px', marginBottom: '0.85rem', borderLeft: '4px solid #dc3545' }}>
                  <h4 style={{ marginTop: 0, marginBottom: '0.3rem', color: '#b42318', fontSize: '0.95rem', lineHeight: 1.3 }}>STEP 4 — Engineering Rule Engine</h4>
                  <ul style={{ margin: 0, paddingLeft: '1rem', fontSize: '0.85rem', lineHeight: 1.38, color: '#1b2430' }}>
                    <li style={{ color: '#1b2430' }}><strong style={{ color: '#1b2430' }}>Minimum Column Size (ACI 318):</strong> column adequacy check against building height and seismic demand.</li>
                    <li style={{ color: '#1b2430' }}><strong style={{ color: '#1b2430' }}>Soft Story (FEMA 154):</strong> detects risky stiffness discontinuity in ground storey.</li>
                    <li style={{ color: '#1b2430' }}><strong style={{ color: '#1b2430' }}>Beam-Column Capacity Design:</strong> flags weak-column/strong-beam risk pattern.</li>
                    <li style={{ color: '#1b2430' }}><strong style={{ color: '#1b2430' }}>Plan Regularity and Torsion (PBC 2007/2023):</strong> identifies mass/stiffness asymmetry risk.</li>
                    <li style={{ color: '#1b2430' }}><strong style={{ color: '#1b2430' }}>Column Grid/Spacing:</strong> checks long spans requiring intermediate support.</li>
                    <li style={{ color: '#1b2430' }}><strong style={{ color: '#1b2430' }}>Vertical Continuity:</strong> validates uninterrupted gravity and lateral load path.</li>
                  </ul>
                </div>

                <button onClick={submitStructureRiskReview} disabled={isSubmittingStructureReview || !structureReviewFile}>
                  {isSubmittingStructureReview ? '🤖 Running CAD/BIM Engineering Analysis...' : '🤖 Run Engineering Risk Review'}
                </button>
                {structureReviewError && <p style={{ color: '#ffd4d4' }}>{structureReviewError}</p>}
                {structureReviewResult && (
                  <div className="retrofit-ai-guidance" style={{ marginTop: '0.7rem' }}>
                    <p style={{ margin: '0.1rem 0 0.35rem 0' }}>
                      <strong>Engineering Risk Summary:</strong> {structureReviewResult.summary}
                    </p>
                    <p style={{ margin: '0.1rem 0 0.5rem 0' }}>
                      <strong>Risk score:</strong>{' '}
                      {Math.min(100, Math.max(30, 45 + structureReviewResult.defects.length * 9 + (riskValue === 'Very High' ? 22 : riskValue === 'High' ? 14 : 8)))}/100
                    </p>
                    <ul style={{ margin: 0, paddingLeft: '1rem', lineHeight: 1.35 }}>
                      {structureReviewResult.priorityActions.slice(0, 6).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                    <button
                      onClick={() => {
                        navigateToSection('designToolkit')
                      }}
                    >
                      🔗 Open Design Guide Links
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <p>Recommendation: Prioritize retrofitting and emergency evacuation planning for high-risk districts.</p>
        </div>
      )
    }

    if (activeSection === 'designToolkit') {
      const materialSafetyLabel = materialSuitability.flags.length >= 3 ? 'Moderate' : materialSuitability.flags.length >= 1 ? 'Good' : 'Excellent'
      const windStatusLabel = coastalCities.has(designCity) ? 'Moderate' : 'Good'
      const slopeStatusLabel = slopeEstimator.stabilityClass === 'High Risk' ? 'Moderate' : slopeEstimator.stabilityClass === 'Moderate Risk' ? 'Good' : 'Excellent'
      const overallReadinessScore = Math.max(
        42,
        Math.min(
          96,
          Math.round(
            92 -
              designHazardOverlay.seismicZone * 3.2 -
              designHazardOverlay.floodDepth100y * 4.5 -
              (designHazardOverlay.liquefaction === 'High' ? 10 : designHazardOverlay.liquefaction === 'Medium' ? 5 : 1) -
              materialSuitability.flags.length * 3.4 -
              (slopeEstimator.stabilityClass === 'High Risk' ? 8 : slopeEstimator.stabilityClass === 'Moderate Risk' ? 4 : 1),
          ),
        ),
      )
      const scoreSweep = Math.max(32, Math.min(180, Math.round((overallReadinessScore / 100) * 180)))

      return (
        <div className="panel section-panel section-design-toolkit section-infra-models">
          <div className="design-toolkit-heading">
            <h2>{t.sections.designToolkit}</h2>
            <p>Smart resilience planning for your region.</p>
          </div>

          <div className="inline-controls design-toolkit-filters">
            <label>
              Province
              <select
                value={designProvince}
                onChange={(event) => {
                  const province = event.target.value
                  setDesignProvince(province)
                  setDesignCity((pakistanCitiesByProvince[province] ?? [])[0] ?? '')
                }}
              >
                {Object.keys(provinceRisk).map((province) => (
                  <option key={province}>{province}</option>
                ))}
              </select>
            </label>
            <label>
              City
              <select value={designCity} onChange={(event) => setDesignCity(event.target.value)}>
                {availableDesignCities.map((city) => (
                  <option key={city}>{city}</option>
                ))}
              </select>
            </label>
            <label>
              Soil Type
              <select value={designSoilType} onChange={(event) => setDesignSoilType(event.target.value as typeof designSoilType)}>
                <option>Rocky</option>
                <option>Sandy</option>
                <option>Clayey</option>
                <option>Silty</option>
                <option>Saline</option>
              </select>
            </label>
            <label>
              Humidity
              <select value={designHumidity} onChange={(event) => setDesignHumidity(event.target.value as typeof designHumidity)}>
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
              </select>
            </label>
          </div>

          <div className="design-toolkit-summary-strip">
            <p>
              Seismic Zone <strong>{designHazardOverlay.seismicZone}/5</strong>
            </p>
            <p>
              Flood Depth (1-in-100y) <strong>{designHazardOverlay.floodDepth100y.toFixed(1)} m</strong>
            </p>
            <p>
              Liquefaction Risk <strong>{designHazardOverlay.liquefaction}</strong>
            </p>
            <p>
              Wind Exposure <strong>{coastalCities.has(designCity) ? 'Coastal High' : 'Inland Moderate'}</strong>
            </p>
          </div>

          <div className="design-toolkit-grid">
            <div className="design-toolkit-column">
              <div className="retrofit-model-output design-toolkit-card">
                <h3>🧱 Recommended Material</h3>
                <p>
                  <strong>{materialSuitability.recommendations[0] ?? materialSuitability.recommendations.join(' | ')}</strong>
                </p>
                <p>Soil Condition: {designSoilType}</p>
                <p>
                  Risk Suitability: <strong>{materialSafetyLabel}</strong>
                </p>
                {materialSuitability.flags.length > 0 && (
                  <ul>
                    {materialSuitability.flags.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="retrofit-model-output design-toolkit-card">
                <h3>
                  <button type="button" className="section-collapsible-toggle" onClick={() => togglePanel('designSafeShelterCapacityPlanner')} aria-expanded={expandedPanels.designSafeShelterCapacityPlanner}>
                    <span>💡 Safe Shelter Capacity Planner</span>
                    <span>{expandedPanels.designSafeShelterCapacityPlanner ? '▾' : '▸'}</span>
                  </button>
                </h3>
                {expandedPanels.designSafeShelterCapacityPlanner && (
                  <>
                    <div className="inline-controls design-toolkit-compact-controls">
                      <label>
                        Shelter Area (sqm)
                        <input
                          type="number"
                          min={20}
                          value={shelterAreaSqm}
                          onChange={(event) => setShelterAreaSqm(Number(event.target.value) || 20)}
                        />
                      </label>
                      <label>
                        Occupancy Type
                        <select
                          value={shelterOccupancyType}
                          onChange={(event) => setShelterOccupancyType(event.target.value as typeof shelterOccupancyType)}
                        >
                          <option>School</option>
                          <option>Mosque</option>
                          <option>House</option>
                        </select>
                      </label>
                    </div>
                    <p>
                      Max Safe Capacity: <strong>{shelterCapacityPlan.maxCapacity} people</strong>
                    </p>
                    <p>
                      Space Per Person: <strong>{shelterCapacityPlan.areaPerPerson.toFixed(1)} sqm</strong>
                    </p>
                    <ul>
                      {shelterCapacityPlan.layout.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </>
                )}
              </div>

              <div className="retrofit-model-output design-toolkit-card">
                <h3>
                  <button type="button" className="section-collapsible-toggle" onClick={() => togglePanel('designRecommendedFoundation')} aria-expanded={expandedPanels.designRecommendedFoundation}>
                    <span>🔩 Recommended Foundation</span>
                    <span>{expandedPanels.designRecommendedFoundation ? '▾' : '▸'}</span>
                  </button>
                </h3>
                {expandedPanels.designRecommendedFoundation && (
                  <>
                    <p>
                      <strong>{foundationRecommendation.type}</strong>
                    </p>
                    <ul>
                      {foundationRecommendation.risks.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </>
                )}
              </div>

              <div className="retrofit-model-output design-toolkit-card">
                <h3>
                  <button type="button" className="section-collapsible-toggle" onClick={() => togglePanel('windStormGuide')} aria-expanded={expandedPanels.windStormGuide}>
                    <span>📐 Wind and Storm Resistance Guide</span>
                    <span>{expandedPanels.windStormGuide ? '▾' : '▸'}</span>
                  </button>
                </h3>
                {expandedPanels.windStormGuide && (
                  <>
                    <ul>
                      <li>
                        Roof Angle: <strong>{windStormGuide.roofAngle}</strong>
                      </li>
                      <li>
                        Openings: <strong>{windStormGuide.openings}</strong>
                      </li>
                      <li>
                        Tie Beams: <strong>{windStormGuide.tieBeams}</strong>
                      </li>
                    </ul>
                    <p>{windStormGuide.note}</p>
                  </>
                )}
              </div>

              <div className="retrofit-model-output design-toolkit-card">
                <h3>
                  <button type="button" className="section-collapsible-toggle" onClick={() => togglePanel('fieldImplementationChecklist')} aria-expanded={expandedPanels.fieldImplementationChecklist}>
                    <span>🚪 Field Implementation Checklist</span>
                    <span>{expandedPanels.fieldImplementationChecklist ? '▾' : '▸'}</span>
                  </button>
                </h3>
                {expandedPanels.fieldImplementationChecklist && (
                  <ul>
                    {nonStructuralChecklist.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="design-toolkit-column">
              <div className="retrofit-model-output design-toolkit-card design-toolkit-score-card">
                <h3>
                  <button type="button" className="section-collapsible-toggle" onClick={() => togglePanel('overallStructuralResilience')} aria-expanded={expandedPanels.overallStructuralResilience}>
                    <span>Overall Structural Resilience</span>
                    <span>{expandedPanels.overallStructuralResilience ? '▾' : '▸'}</span>
                  </button>
                </h3>
                {expandedPanels.overallStructuralResilience && (
                  <>
                    <div className="design-toolkit-gauge-wrap">
                      <div
                        className="design-toolkit-gauge"
                        style={{
                          background: `conic-gradient(from 180deg, #2ed7f6 0deg, #30df8e ${scoreSweep * 0.5}deg, #f6d54a ${(scoreSweep * 0.72).toFixed(1)}deg, #ff9058 ${(scoreSweep * 0.88).toFixed(1)}deg, #ea4f76 ${scoreSweep}deg, rgba(54, 86, 118, 0.26) ${scoreSweep}deg 360deg)`,
                        }}
                      >
                        <div className="design-toolkit-gauge-core">
                          <strong>{overallReadinessScore}</strong>
                          <span>/100</span>
                        </div>
                      </div>
                    </div>
                    <p className="design-toolkit-score-label">Overall Readiness Score</p>
                    <div className="design-toolkit-status-list">
                      <p>
                        Material Safety <strong>{materialSafetyLabel}</strong>
                      </p>
                      <p>
                        Slope Stability <strong>{slopeStatusLabel}</strong>
                      </p>
                      <p>
                        Wind Resistance <strong>{windStatusLabel}</strong>
                      </p>
                    </div>
                  </>
                )}
              </div>

              <div className="retrofit-model-output design-toolkit-card">
                <h3>
                  <button type="button" className="section-collapsible-toggle" onClick={() => togglePanel('slopeStabilityEstimator')} aria-expanded={expandedPanels.slopeStabilityEstimator}>
                    <span>📏 Slope Stability & Retaining Wall Estimator</span>
                    <span>{expandedPanels.slopeStabilityEstimator ? '▾' : '▸'}</span>
                  </button>
                </h3>
                {expandedPanels.slopeStabilityEstimator && (
                  <>
                    <div className="inline-controls design-toolkit-compact-controls">
                      <label>
                        Slope Angle (deg)
                        <input type="number" min={5} max={60} value={slopeAngleDeg} onChange={(event) => setSlopeAngleDeg(Number(event.target.value) || 5)} />
                      </label>
                      <label>
                        Slope Height (m)
                        <input type="number" min={1} max={20} value={slopeHeightM} onChange={(event) => setSlopeHeightM(Number(event.target.value) || 1)} />
                      </label>
                    </div>
                    <p>
                      Stability Class: <strong>{slopeEstimator.stabilityClass}</strong>
                    </p>
                    <p>
                      Recommended Wall: <strong>{slopeEstimator.wallType}</strong>
                    </p>
                    <p>
                      Minimum Embedment: <strong>{slopeEstimator.embedment} m</strong>
                    </p>
                    <p>{slopeEstimator.drainage}</p>
                  </>
                )}
              </div>

              <div className="retrofit-model-output design-toolkit-card">
                <h3>
                  <button type="button" className="section-collapsible-toggle" onClick={() => togglePanel('designKitCostEstimator')} aria-expanded={expandedPanels.designKitCostEstimator}>
                    <span>📦 Resilient Design Kit Cost Estimator</span>
                    <span>{expandedPanels.designKitCostEstimator ? '▾' : '▸'}</span>
                  </button>
                </h3>
                {expandedPanels.designKitCostEstimator && (
                  <>
                    {/* SECTION 1: Basic Inputs */}
                    <div style={{ marginBottom: '20px' }}>
                      <h4 style={{ color: '#2563eb', marginBottom: '12px' }}>🏠 SECTION 1 — Basic Inputs</h4>
                      <div className="inline-controls design-toolkit-compact-controls">
                        <label>
                          City
                          <select value={designCity} onChange={(event) => setDesignCity(event.target.value)}>
                            {availableDesignCities.map((city) => (
                              <option key={city}>{city}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          House Type
                          <select value={houseTypeForCost} onChange={(event) => setHouseTypeForCost(event.target.value as typeof houseTypeForCost)}>
                            <option>Single-Storey</option>
                            <option>Double-Storey</option>
                            <option>School Block</option>
                            <option>Clinic Unit</option>
                          </select>
                        </label>
                        <label>
                          Covered Area (sq ft)
                          <input
                            type="number"
                            min={300}
                            value={floorAreaSqftCost}
                            onChange={(event) => setFloorAreaSqftCost(Number(event.target.value) || 300)}
                          />
                        </label>
                        <label>
                          Floors
                          <select value={estimatorFloors} onChange={(event) => setEstimatorFloors(Number(event.target.value) || 1)}>
                            <option value={1}>1 Floor</option>
                            <option value={2}>2 Floors</option>
                            <option value={3}>3 Floors</option>
                            <option value={4}>4+ Floors</option>
                          </select>
                        </label>
                        <label>
                          Construction Type
                          <select value={estimatorConstructionType} onChange={(event) => setEstimatorConstructionType(event.target.value as typeof estimatorConstructionType)}>
                            <option>Grey Structure</option>
                            <option>Turnkey</option>
                            <option>Premium</option>
                          </select>
                        </label>
                      </div>
                    </div>

                    {/* SECTION 2: Hazard-Based Adjustments */}
                    <div style={{ marginBottom: '20px' }}>
                      <h4 style={{ color: '#2563eb', marginBottom: '12px' }}>🌍 SECTION 2 — Hazard-Based Adjustments</h4>
                      <p style={{ fontSize: '0.9em', color: '#1b2430' }}>
                        Auto-detected: Seismic Zone <strong>{designHazardOverlay.seismicZone}</strong> • Flood Risk <strong>{designHazardOverlay.floodDepth100y.toFixed(1)}m</strong>
                      </p>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginTop: '10px' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1b2430' }}>
                          <input
                            type="checkbox"
                            checked={estimatorSeismicToggle}
                            onChange={(event) => setEstimatorSeismicToggle(event.target.checked)}
                          />
                          <span>☐ Seismic-Resistant Design</span>
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1b2430' }}>
                          <input
                            type="checkbox"
                            checked={estimatorFloodToggle}
                            onChange={(event) => setEstimatorFloodToggle(event.target.checked)}
                          />
                          <span>☐ Flood-Resistant Plinth</span>
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1b2430' }}>
                          <input
                            type="checkbox"
                            checked={estimatorWindToggle}
                            onChange={(event) => setEstimatorWindToggle(event.target.checked)}
                          />
                          <span>☐ Wind Reinforcement</span>
                        </label>
                      </div>
                    </div>

                    {/* SECTION 3: Structural System */}
                    <div style={{ marginBottom: '20px' }}>
                      <h4 style={{ color: '#2563eb', marginBottom: '12px' }}>🧱 SECTION 3 — Structural System</h4>
                      <label>
                        <select value={estimatorStructuralSystem} onChange={(event) => setEstimatorStructuralSystem(event.target.value as typeof estimatorStructuralSystem)}>
                          <option>RC Frame</option>
                          <option>Confined Masonry</option>
                          <option>Load Bearing</option>
                          <option>Steel Structure</option>
                        </select>
                      </label>
                    </div>

                    {/* SECTION 4: Soil Type */}
                    <div style={{ marginBottom: '20px' }}>
                      <h4 style={{ color: '#2563eb', marginBottom: '12px' }}>🏗 SECTION 4 — Soil Type</h4>
                      <label>
                        <select value={estimatorSoilType} onChange={(event) => setEstimatorSoilType(event.target.value as typeof estimatorSoilType)}>
                          <option>Soft Soil (+10%)</option>
                          <option>Medium Soil</option>
                          <option>Rock</option>
                        </select>
                      </label>
                    </div>

                    {/* Cost Breakdown Summary */}
                    <div style={{ backgroundColor: 'rgba(37, 99, 235, 0.18)', padding: '14px', borderRadius: '8px', marginBottom: '16px' }}>
                      <h4 style={{ marginTop: 0, marginBottom: '10px', color: '#ffffff', fontWeight: 'bold' }}>💰 COST BREAKDOWN</h4>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.95em' }}>
                        <p style={{ color: '#ffffff', margin: '4px 0' }}>
                          Unit Cost: <strong>PKR {Math.round(designCostEstimate.unitCost).toLocaleString()}/sq ft</strong>
                        </p>
                        <p style={{ color: '#ffffff', margin: '4px 0' }}>
                          Base Cost: <strong>PKR {Math.round(designCostEstimate.subtotal).toLocaleString()}</strong>
                        </p>
                        {designCostEstimate.seismicUpgradeCost > 0 && (
                          <p style={{ color: '#ffffff', margin: '4px 0' }}>
                            Seismic Upgrade: <strong>PKR {Math.round(designCostEstimate.seismicUpgradeCost).toLocaleString()}</strong>
                          </p>
                        )}
                        {designCostEstimate.floodUpgradeCost > 0 && (
                          <p style={{ color: '#ffffff', margin: '4px 0' }}>
                            Flood Plinth Raise: <strong>PKR {Math.round(designCostEstimate.floodUpgradeCost).toLocaleString()}</strong>
                          </p>
                        )}
                        {designCostEstimate.windUpgradeCost > 0 && (
                          <p style={{ color: '#ffffff', margin: '4px 0' }}>
                            Wind Reinforcement: <strong>PKR {Math.round(designCostEstimate.windUpgradeCost).toLocaleString()}</strong>
                          </p>
                        )}
                        <p style={{ color: '#ffffff', margin: '4px 0' }}>
                          Professional Fee: <strong>PKR {Math.round(designCostEstimate.professionalFee).toLocaleString()}</strong>
                        </p>
                        <p style={{ color: '#ffffff', margin: '4px 0' }}>
                          Contingency (10%): <strong>PKR {Math.round(designCostEstimate.contingency).toLocaleString()}</strong>
                        </p>
                      </div>
                    </div>

                    {/* Total */}
                    <div style={{ backgroundColor: '#ea580c', color: '#fff', padding: '14px', borderRadius: '8px', marginBottom: '16px', textAlign: 'center' }}>
                      <p style={{ marginBottom: '6px', fontSize: '0.9em' }}>Total Estimated Cost</p>
                      <h3 style={{ marginTop: 0, marginBottom: 0 }}>PKR {Math.round(designCostEstimate.total).toLocaleString()}</h3>
                    </div>

                    {/* Detailed Component Breakdown Table */}
                    <details style={{ marginBottom: '16px' }}>
                      <summary style={{ cursor: 'pointer', fontWeight: 'bold', color: '#2563eb', marginBottom: '10px' }}>
                        📊 Detailed Component Breakdown
                      </summary>
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', fontSize: '0.9em', borderCollapse: 'collapse' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#f3f4f6', borderBottom: '2px solid #d1d5db' }}>
                              <th style={{ padding: '8px', textAlign: 'left', color: '#1b2430' }}>Component</th>
                              <th style={{ padding: '8px', textAlign: 'right', color: '#1b2430' }}>%</th>
                              <th style={{ padding: '8px', textAlign: 'right', color: '#1b2430' }}>Cost (PKR)</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr style={{ borderBottom: '1px solid #e5e7eb' }}>
                              <td style={{ padding: '8px', color: '#1b2430' }}>Foundation</td>
                              <td style={{ padding: '8px', textAlign: 'right', color: '#1b2430' }}>15%</td>
                              <td style={{ padding: '8px', textAlign: 'right', color: '#1b2430' }}>{Math.round(designCostEstimate.foundation).toLocaleString()}</td>
                            </tr>
                            <tr style={{ borderBottom: '1px solid #e5e7eb' }}>
                              <td style={{ padding: '8px', color: '#1b2430' }}>Structure</td>
                              <td style={{ padding: '8px', textAlign: 'right', color: '#1b2430' }}>35%</td>
                              <td style={{ padding: '8px', textAlign: 'right', color: '#1b2430' }}>{Math.round(designCostEstimate.structure).toLocaleString()}</td>
                            </tr>
                            <tr style={{ borderBottom: '1px solid #e5e7eb' }}>
                              <td style={{ padding: '8px', color: '#1b2430' }}>Brickwork</td>
                              <td style={{ padding: '8px', textAlign: 'right', color: '#1b2430' }}>15%</td>
                              <td style={{ padding: '8px', textAlign: 'right', color: '#1b2430' }}>{Math.round(designCostEstimate.brickwork).toLocaleString()}</td>
                            </tr>
                            <tr style={{ borderBottom: '1px solid #e5e7eb' }}>
                              <td style={{ padding: '8px', color: '#1b2430' }}>Finishing</td>
                              <td style={{ padding: '8px', textAlign: 'right', color: '#1b2430' }}>20%</td>
                              <td style={{ padding: '8px', textAlign: 'right', color: '#1b2430' }}>{Math.round(designCostEstimate.finishing).toLocaleString()}</td>
                            </tr>
                            <tr style={{ borderBottom: '1px solid #e5e7eb' }}>
                              <td style={{ padding: '8px', color: '#1b2430' }}>Electrical</td>
                              <td style={{ padding: '8px', textAlign: 'right', color: '#1b2430' }}>8%</td>
                              <td style={{ padding: '8px', textAlign: 'right', color: '#1b2430' }}>{Math.round(designCostEstimate.electrical).toLocaleString()}</td>
                            </tr>
                            <tr>
                              <td style={{ padding: '8px', color: '#1b2430' }}>Plumbing</td>
                              <td style={{ padding: '8px', textAlign: 'right', color: '#1b2430' }}>7%</td>
                              <td style={{ padding: '8px', textAlign: 'right', color: '#1b2430' }}>{Math.round(designCostEstimate.plumbing).toLocaleString()}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </details>

                    {/* Comparison Panel */}
                    <details style={{ marginBottom: '16px' }}>
                      <summary style={{ cursor: 'pointer', fontWeight: 'bold', color: '#2563eb', marginBottom: '10px' }}>
                        📈 Standard vs Resilient Comparison
                      </summary>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                        <div style={{ backgroundColor: '#f3f4f6', padding: '12px', borderRadius: '6px' }}>
                          <p style={{ fontSize: '0.9em', color: '#1b2430', marginBottom: '6px' }}>Standard Design Cost</p>
                          <p style={{ fontSize: '1.2em', fontWeight: 'bold', color: '#1b2430', margin: 0 }}>
                            PKR {Math.round(designCostEstimate.standardCost).toLocaleString()}
                          </p>
                        </div>
                        <div style={{ backgroundColor: '#dcfce7', padding: '12px', borderRadius: '6px' }}>
                          <p style={{ fontSize: '0.9em', color: '#1b2430', marginBottom: '6px' }}>Resilient Design Cost</p>
                          <p style={{ fontSize: '1.2em', fontWeight: 'bold', color: '#16a34a', margin: 0 }}>
                            PKR {Math.round(designCostEstimate.resillientCost).toLocaleString()}
                          </p>
                        </div>
                        <div style={{ backgroundColor: '#fef3c7', padding: '12px', borderRadius: '6px' }}>
                          <p style={{ fontSize: '0.9em', color: '#1b2430', marginBottom: '6px' }}>Difference</p>
                          <p style={{ fontSize: '1.2em', fontWeight: 'bold', color: '#b45309', margin: 0 }}>
                            PKR {Math.round(designCostEstimate.costDifference).toLocaleString()}
                          </p>
                        </div>
                        <div style={{ backgroundColor: '#ffe7d9', padding: '12px', borderRadius: '6px' }}>
                          <p style={{ fontSize: '0.9em', color: '#1b2430', marginBottom: '6px' }}>Resilience Premium</p>
                          <p style={{ fontSize: '1.2em', fontWeight: 'bold', color: '#ea580c', margin: 0 }}>
                            +{designCostEstimate.percentIncrease.toFixed(1)}%
                          </p>
                        </div>
                      </div>
                    </details>

                  </>
                )}
              </div>
            </div>
          </div>

          {designSummaryText && <p className="design-toolkit-summary-text">{designSummaryText}</p>}

          {showTrainingPrograms && (
            <ul>
              <li>NESPAK regional training node - structural safety detailing workshops</li>
              <li>UNDP resilience accelerator modules - flood and seismic preparedness</li>
              <li>ERRA reconstruction practice sessions - field implementation skills</li>
              <li>PDMA district drills - emergency shelter and response planning</li>
            </ul>
          )}
        </div>
      )
    }

    if (activeSection === 'infraModels') {
      return (
        <div className="panel section-panel section-design-toolkit">
          <h2>{t.sections.infraModels}</h2>
          <div className="infra-video-panel">
            <h3>NDMA-IAPD First Resilient Infrastructure Models – Official Overview</h3>
            <p>
              This video presents the first NDMA-IAPD resilient infrastructure model concepts, highlighting hazard-aware design,
              safer construction planning, and practical implementation pathways for Pakistan.
            </p>
            {!showInfraLayoutVideo ? (
              <button onClick={() => setShowInfraLayoutVideo(true)}>▶️ Play Official Overview Video</button>
            ) : (
              <>
                <video
                  key={activeInfraLayoutVideoSrc || infraLayoutPlaybackSrc || infraLayoutVideoSrc}
                  className="infra-layout-video"
                  controls
                  autoPlay
                  playsInline
                  onError={handleInfraLayoutVideoLoadError}
                  preload="auto"
                >
                  <source src={activeInfraLayoutVideoSrc || infraLayoutPlaybackSrc || infraLayoutVideoSrc} type="video/mp4" />
                  Your browser does not support the video tag.
                </video>
                <p>
                  Purpose: to help engineers, planners, and communities understand how resilience-focused model layouts can reduce
                  flood and earthquake risk before construction begins.
                </p>
                <button onClick={() => setShowInfraLayoutVideo(false)}>⏹️ Hide Video</button>
              </>
            )}
          </div>
          <button onClick={loadResilienceInfraModels} disabled={isLoadingInfraModels}>
            {isLoadingInfraModels ? '🤖 Generating Additional Infra Models...' : '➕ Load More Infra Models'}
          </button>
          {isLoadingSharedInfraModels && <p>Loading shared generated infra models from server...</p>}
          {infraModelsSyncMessage && <p>{infraModelsSyncMessage}</p>}

          {infraModelsError && <p>{infraModelsError}</p>}

          <div className="retrofit-model-output">
            <h3>🔎 Research a Specific Infra Model</h3>
            <p>Enter an infrastructure model name to get research-focused use cases, source links, AI views, material profile, and resilience analysis.</p>
            <div className="inline-controls">
              <label>
                Infra Model Name
                <input
                  value={infraResearchName}
                  onChange={(event) => setInfraResearchName(event.target.value)}
                  placeholder="e.g., Base-isolated residential block"
                />
              </label>
              <button onClick={runInfraModelResearch} disabled={isResearchingInfra}>
                {isResearchingInfra ? '🤖 Researching Model...' : '🔍 Search + Analyze Model'}
              </button>
            </div>

            {infraResearchError && <p>{infraResearchError}</p>}

            {infraResearchResult && (
              <div className="retrofit-ai-guidance">
                <p>
                  <strong>Model:</strong> {infraResearchResult.modelName}
                </p>
                <p>{infraResearchResult.overview}</p>

                <div className="inline-controls">
                  <a href={infraResearchResult.googleSearch.global} target="_blank" rel="noopener noreferrer">
                    🌍 Google Search (Global)
                  </a>
                  <a href={infraResearchResult.googleSearch.pakistan} target="_blank" rel="noopener noreferrer">
                    🇵🇰 Google Search (Pakistan)
                  </a>
                </div>

                {infraResearchResult.sourceLinks.length > 0 && (
                  <>
                    <h4>Authentic Source References</h4>
                    <ul>
                      {infraResearchResult.sourceLinks.map((source) => (
                        <li key={source}>
                          <a href={source} target="_blank" rel="noopener noreferrer">
                            {source}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </>
                )}

                <h4>Where Used Globally</h4>
                <ul>
                  {infraResearchResult.globalUseCases.map((useCase, index) => (
                    <li key={`${useCase.country}-${useCase.project}-${index}`}>
                      <strong>{useCase.country}</strong> — {useCase.project}: {useCase.application} ({useCase.evidenceNote})
                    </li>
                  ))}
                </ul>

                <h4>Potential Use in Pakistan</h4>
                <ul>
                  {infraResearchResult.pakistanUseCases.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>

                <h4>Model Features</h4>
                <ul>
                  {infraResearchResult.features.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>

                <h4>Materials and Availability</h4>
                <ul>
                  {infraResearchResult.materials.map((item) => (
                    <li key={`${item.name}-${item.specification}`}>
                      <strong>{item.name}</strong>: {item.specification} | Availability in Pakistan: {item.availabilityInPakistan}
                    </li>
                  ))}
                </ul>

                <p>
                  <strong>Availability (Pakistan):</strong> {infraResearchResult.availability.readinessPakistan}
                </p>
                <p>
                  <strong>Local Supply Potential:</strong> {infraResearchResult.availability.localSupplyPotential}
                </p>
                <p>
                  <strong>Import Dependency:</strong> {infraResearchResult.availability.importDependencyNote}
                </p>

                <p>
                  <strong>Flood Resilience ({infraResearchResult.resilience.floodScore}/10):</strong> {infraResearchResult.resilience.flood}
                </p>
                <p>
                  <strong>Earthquake Resilience ({infraResearchResult.resilience.earthquakeScore}/10):</strong>{' '}
                  {infraResearchResult.resilience.earthquake}
                </p>

                {isGeneratingInfraViews && <p>Generating AI model views (front, back, side, top, isometric)...</p>}

                {infraResearchImages.length > 0 && (
                  <>
                    <h4>AI Model Views</h4>
                    <div className="retrofit-defect-list">
                      {infraResearchImages.map((image) => (
                        <article key={image.view} className="retrofit-defect-card">
                          <h4>{image.view}</h4>
                          <img src={image.imageDataUrl} alt={`${infraResearchResult.modelName} ${image.view}`} className="retrofit-preview" />
                        </article>
                      ))}
                    </div>
                  </>
                )}

                <button onClick={() => setShowStructuralDesignForm((value) => !value)}>
                  📐 Structural Design Report
                </button>

                {showStructuralDesignForm && (
                  <div className="retrofit-model-output">
                    <h4>Structural Design Inputs</h4>
                    <div className="inline-controls">
                      <label>
                        Location (for rates)
                        <input
                          value={designReportLocation}
                          onChange={(event) => setDesignReportLocation(event.target.value)}
                          placeholder="e.g., Lahore, Punjab"
                        />
                      </label>
                      <label>
                        Geo Tech Report (optional)
                        <input
                          value={designReportGeoTech}
                          onChange={(event) => setDesignReportGeoTech(event.target.value)}
                          placeholder="e.g., SBC 150 kPa, water table 2.4m"
                        />
                      </label>
                      <label>
                        Number of Stories
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={designReportStories}
                          onChange={(event) => setDesignReportStories(Number(event.target.value) || 1)}
                        />
                      </label>
                      <label>
                        Build As
                        <select value={designReportUseType} onChange={(event) => setDesignReportUseType(event.target.value)}>
                          <option value="house">House</option>
                          <option value="school">School</option>
                          <option value="clinic">Clinic</option>
                          <option value="shelter">Shelter</option>
                          <option value="mixed-use">Mixed-use Structure</option>
                        </select>
                      </label>
                    </div>
                    <button onClick={runStructuralDesignReport} disabled={isGeneratingStructuralDesign}>
                      {isGeneratingStructuralDesign ? '🤖 Generating Structural Design Report...' : '🧮 Generate Structural Design Report'}
                    </button>
                    {structuralDesignError && <p>{structuralDesignError}</p>}
                  </div>
                )}

                {structuralDesignReport && (
                  <div className="retrofit-model-output">
                    <h4>Generated Structural Design Report</h4>
                    <p>{structuralDesignReport.summary}</p>

                    <h4>Design Assumptions</h4>
                    <ul>
                      {structuralDesignReport.designAssumptions.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>

                    <p>
                      <strong>Structural System:</strong> {structuralDesignReport.structuralSystem}
                    </p>
                    <p>
                      <strong>Foundation System:</strong> {structuralDesignReport.foundationSystem}
                    </p>
                    <p>
                      <strong>Load Path & Lateral System:</strong> {structuralDesignReport.loadPathAndLateralSystem}
                    </p>

                    <h4>Material Specifications</h4>
                    <ul>
                      {structuralDesignReport.materialSpecifications.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>

                    <h4>Preliminary Member Sizing</h4>
                    <ul>
                      {structuralDesignReport.preliminaryMemberSizing.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>

                    <h4>Flood Resilience Measures</h4>
                    <ul>
                      {structuralDesignReport.floodResilienceMeasures.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>

                    <h4>Earthquake Resilience Measures</h4>
                    <ul>
                      {structuralDesignReport.earthquakeResilienceMeasures.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>

                    <h4>Construction Materials (BOQ-Oriented)</h4>
                    <ul>
                      {structuralDesignReport.constructionMaterialsBOQ.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>

                    <h4>Rate and Cost Notes</h4>
                    <ul>
                      {structuralDesignReport.rateAndCostNotes.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>

                    <h4>Code and Compliance Checks</h4>
                    <ul>
                      {structuralDesignReport.codeAndComplianceChecks.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>

                    <h4>Limitations</h4>
                    <ul>
                      {structuralDesignReport.limitations.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {filteredInfraModels.length > 0 && (
            <div className="infra-models-viewer">
              <aside className="infra-models-name-list" role="list" aria-label="Infra model names">
                {filteredInfraModels.map((model) => {
                  const isActive = selectedInfraModelId === model.id

                  return (
                    <button
                      key={model.id}
                      type="button"
                      role="listitem"
                      className={`infra-model-name-btn ${isActive ? 'is-active' : ''}`}
                      onClick={() => setSelectedInfraModelId(model.id)}
                    >
                      <span className="infra-model-card-head">
                        <span className="infra-model-card-icon" aria-hidden="true">
                          {getInfraModelCardIcon(model)}
                        </span>
                        <span className="infra-model-card-title">{model.title}</span>
                      </span>
                      <span className="infra-model-card-points">
                        <span>✔ {model.features[0] ?? model.description}</span>
                        <span>✔ {model.features[1] ?? model.advantagesPakistan[0] ?? 'Pakistan-adaptable design'}</span>
                      </span>
                    </button>
                  )
                })}
              </aside>

              {selectedInfraModel ? (
                <article key={selectedInfraModel.id} className="infra-model-detail-card">
                  <header className="infra-model-detail-head">
                    <p>Model Name</p>
                    <h3>{selectedInfraModel.title}</h3>
                  </header>
                  <p className="infra-model-detail-description">{selectedInfraModel.description}</p>
                  <div className="infra-model-media-block">
                    <div className="infra-model-side-by-side">
                      <div className="infra-model-left-pane">
                        <img
                          src={selectedInfraModel.imageDataUrl}
                          alt={`${selectedInfraModel.title} AI visual`}
                          className="retrofit-preview infra-model-preview-image"
                        />
                      </div>
                      <div className="infra-model-board-wrap infra-model-right-pane">
                        <p className="infra-model-board-label">Model Board (PDF)</p>
                        <p className="infra-model-board-note">Board PDF is shown next to the model image for quick comparison.</p>
                        <ModelBoardPdfViewer selectedModelName={selectedInfraModel.title} />
                      </div>
                    </div>
                  </div>

                </article>
              ) : null}
            </div>
          )}
        </div>
      )
    }

    if (activeSection === 'applyRegion') {
      return (
        <div className="panel section-panel section-apply">
            <section className="apply-region-live-card" aria-label="Live location">
                <div className="apply-region-card-head">
                <h3>📍 Live Location for Auto-Fill</h3>
                <p>Use GPS to auto-populate area context and hazard focus.</p>
                </div>
                <button className="apply-region-refresh-btn" onClick={requestCurrentUserLocation} disabled={isDetectingLocation}>
                  {isDetectingLocation ? '🔄 Detecting Live Location...' : '🔁 Refresh Live Location'}
                </button>
                {locationAccessMsg && <p className="apply-region-location-msg">{locationAccessMsg}</p>}
                {detectedUserLocation && (
                  <>
                    <p className="apply-region-location-msg">
                      Auto-filled from live location: <strong>{applyCity}, {applyProvince}</strong> | Hazard Focus: <strong>{applyHazard}</strong>
                    </p>
                    <UserLocationMiniMap location={detectedUserLocation} />
                  </>
                )}
                <p className="apply-region-inspection-note">
                  Professional Inspection advice: <strong>Strongly recommended</strong>
                </p>
            </section>

            <div className="apply-region-or-divider" aria-hidden="true">
              <span>OR</span>
            </div>

            <div className="apply-region-guidance-actions">
                <button className="apply-region-guidance-btn" onClick={() => { void generateApplyAreaGuidance('english') }} disabled={isGeneratingGuidance}>
                  <span className="apply-region-guidance-btn-main">📖 Construction Guidance in English</span>
                  <span className="apply-region-guidance-btn-sub">
                    {isGeneratingGuidance && guidanceGenerationLanguage === 'english'
                      ? 'Preparing Please wait...'
                      : 'Generate practical steps, materials, and safety checks'}
                  </span>
                </button>
                <button className="apply-region-guidance-btn" onClick={() => { void generateApplyAreaGuidance('urdu') }} disabled={isGeneratingGuidance}>
                  <span className="apply-region-guidance-btn-main">📖 تعمیراتی ہدایات</span>
                  <span className="apply-region-guidance-btn-sub">
                    {isGeneratingGuidance && guidanceGenerationLanguage === 'urdu'
                      ? 'Preparing Please wait...'
                      : 'مقامی تعمیراتی مراحل، مواد اور حفاظتی نکات'}
                  </span>
                </button>
            </div>

            {guidanceError && <p>{guidanceError}</p>}

            {constructionGuidance && (
                <div className="retrofit-model-output apply-region-guidance-output">
                  {guidanceGenerationLanguage === 'english' ? (
                    <>
                      <h3>Location-Tailored Construction Guidance in English — {applyBestPracticeTitle}</h3>
                      <p>
                        <strong>Area:</strong> {applyCity}, {applyProvince} | <strong>Hazard:</strong> {applyHazard}
                      </p>
                      <p>{constructionGuidance.summary}</p>

                      <h3>Materials</h3>
                      <ul>
                        {constructionGuidance.materials.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>

                      <h3>Safety Checks</h3>
                      <ul>
                        {constructionGuidance.safety.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>

                      <h3>Implementation Steps</h3>
                      <div className="retrofit-defect-list">
                        {constructionGuidance.steps.map((step, index) => {
                          const image = guidanceStepImages.find((item) => item.stepTitle === step.title) ?? guidanceStepImages[index]
                          return (
                            <article key={`${step.title}-${index}`} className="retrofit-defect-card">
                              <h4>
                                Step {index + 1}: {step.title}
                              </h4>
                              <p>{step.description}</p>
                              {image?.imageDataUrl && (
                                <img src={image.imageDataUrl} alt={`${step.title} visual guide`} className="retrofit-preview" />
                              )}
                              <ul>
                                {step.keyChecks.map((item) => (
                                  <li key={item}>{item}</li>
                                ))}
                              </ul>
                            </article>
                          )
                        })}
                      </div>
                    </>
                  ) : (
                    <>
                      <h3>تعمیراتی رہنمائی (اردو) — {applyBestPracticeTitle}</h3>
                      <p>
                        <strong>علاقہ:</strong> {applyCity}, {applyProvince} | <strong>خطرہ:</strong> {applyHazard}
                      </p>
                      <p>{constructionGuidance.summaryUrdu}</p>

                      <h3>تجویز کردہ مواد</h3>
                      <ul>
                        {constructionGuidance.materialsUrdu.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>

                      <h3>حفاظتی ہدایات</h3>
                      <ul>
                        {constructionGuidance.safetyUrdu.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>

                      <h3>عمل درآمد کے مراحل</h3>
                      <div className="retrofit-defect-list">
                        {constructionGuidance.stepsUrdu.map((step, index) => {
                          const image = guidanceStepImages[index]
                          return (
                            <article key={`${step.title}-${index}-urdu`} className="retrofit-defect-card">
                              <h4>
                                مرحلہ {index + 1}: {step.title}
                              </h4>
                              <p>{step.description}</p>
                              {image?.imageDataUrl && (
                                <img src={image.imageDataUrl} alt={`${step.title} visual guide`} className="retrofit-preview" />
                              )}
                              <ul>
                                {step.keyChecks.map((item) => (
                                  <li key={item}>{item}</li>
                                ))}
                              </ul>
                            </article>
                          )
                        })}
                      </div>
                    </>
                  )}
                  <div className="inline-controls">
                    <button onClick={() => { void downloadApplyGuidanceWordReport('english') }} disabled={isPreparingWordReport}>
                      {isPreparingWordReport && wordReportLanguage === 'english'
                        ? '📄 Preparing AI Images for English Word Report...'
                        : '📄 Download English Guidance Report (Word)'}
                    </button>
                    <button onClick={() => { void downloadApplyGuidanceWordReport('urdu') }} disabled={isPreparingWordReport}>
                      {isPreparingWordReport && wordReportLanguage === 'urdu'
                        ? '📄 اردو ورڈ رپورٹ کے لیے AI تصاویر تیار کی جا رہی ہیں...'
                        : '📄 اردو رہنمائی رپورٹ ڈاؤن لوڈ کریں (Word)'}
                    </button>
                  </div>
                  {isGeneratingStepImages && <p>Generating AI stepwise construction images...</p>}
                </div>

              )}
          </div>
      )
    }
    if (activeSection === 'readiness') {
      return (
        <div className="panel section-panel section-readiness">
          <h2>{t.sections.readiness}</h2>
          <div className="readiness-layout">
            <aside className="readiness-sidebar">
              <section className="readiness-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <h3 style={{ margin: 0, flex: 1 }}>
                    <button type="button" className="section-collapsible-toggle" onClick={() => togglePanel('selfAssessment')} aria-expanded={expandedPanels.selfAssessment}>
                      <span>Is My Building Safe? Self-Assessment</span>
                      <span>{expandedPanels.selfAssessment ? '▾' : '▸'}</span>
                    </button>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowReadinessLogicModal(true)}
                    style={{
                      padding: '0.4rem 0.8rem',
                      backgroundColor: '#007bff',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontSize: '0.85rem',
                      fontWeight: 500,
                      whiteSpace: 'nowrap',
                    }}
                    aria-label="Show readiness calculator logic"
                  >
                    📋 Logic
                  </button>
                </div>
                {expandedPanels.selfAssessment && (
                  <>
                    <label>
                      Building Type
                      <select value={buildingType} onChange={(event) => setBuildingType(event.target.value)}>
                        <option>Residential</option>
                        <option>Commercial</option>
                        <option>Critical Infrastructure</option>
                      </select>
                    </label>
                    <label>
                      Lifeline Presence
                      <select value={lifeline} onChange={(event) => setLifeline(event.target.value)}>
                        <option>No</option>
                        <option>Yes</option>
                      </select>
                    </label>
                    <label>
                      Year Built
                      <input
                        type="number"
                        min={1950}
                        max={new Date().getFullYear()}
                        value={selfAssessmentYearBuilt}
                        onChange={(event) => setSelfAssessmentYearBuilt(Number(event.target.value) || 2000)}
                      />
                    </label>
                    <label>
                      Construction Type
                      <select
                        value={selfAssessmentConstruction}
                        onChange={(event) => setSelfAssessmentConstruction(event.target.value)}
                      >
                        <option>Reinforced Concrete</option>
                        <option>Steel Frame</option>
                        <option>Unreinforced Masonry</option>
                      </select>
                    </label>
                    <div className="readiness-advanced-grid">
                      <label>
                        Nearby Drainage
                        <select
                          value={selfAssessmentDrainage}
                          onChange={(event) => setSelfAssessmentDrainage(event.target.value as 'Good' | 'Average' | 'Poor')}
                        >
                          <option>Good</option>
                          <option>Average</option>
                          <option>Poor</option>
                        </select>
                      </label>
                      <label>
                        Seismic Zone
                        <select
                          value={selfAssessmentSeismicZone}
                          onChange={(event) => setSelfAssessmentSeismicZone(event.target.value as 'Low' | 'Medium' | 'High')}
                        >
                          <option>Low</option>
                          <option>Medium</option>
                          <option>High</option>
                        </select>
                      </label>
                      <label>
                        Foundation
                        <select
                          value={selfAssessmentFoundation}
                          onChange={(event) =>
                            setSelfAssessmentFoundation(event.target.value as 'Isolated Footing' | 'Raft' | 'Stone Masonry' | 'Unknown')
                          }
                        >
                          <option>Isolated Footing</option>
                          <option>Raft</option>
                          <option>Stone Masonry</option>
                          <option>Unknown</option>
                        </select>
                      </label>
                    </div>
                    <div className="readiness-summary-divider" />
                    
                    <h4 style={{ marginTop: '1.5rem', marginBottom: '1rem', fontSize: '1.1rem', fontWeight: 600 }}>Readiness Summary</h4>
                    <div className="readiness-gauge-shell" aria-label={`Readiness score ${readinessScore} out of 100`}>
                      <div className="readiness-gauge-track">
                        <span className="readiness-gauge-pointer" style={{ transform: `translateX(-50%) rotate(${readinessGaugeAngle - 90}deg)` }} />
                        <div className="readiness-gauge-hole" />
                      </div>
                      <p className="readiness-gauge-score">
                        {readinessScore}
                        <span>/100</span>
                      </p>
                      <p className="readiness-gauge-label">{readinessRiskLabel}</p>
                    </div>
                    <p className="readiness-recommendation">
                      <strong>Custom Recommendations:</strong> {readinessCustomRecommendation}
                    </p>
                  </>
                )}
              </section>

              <section className="readiness-card readiness-fire-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <h3 style={{ margin: 0, flex: 1 }}>
                    <button
                      type="button"
                      className="section-collapsible-toggle readiness-fire-toggle"
                      onClick={() => togglePanel('fireSafetyCalculator')}
                      aria-expanded={expandedPanels.fireSafetyCalculator}
                    >
                      <span>🔥 Fire Safety Risk Calculator</span>
                      <span>{expandedPanels.fireSafetyCalculator ? '▾' : '▸'}</span>
                    </button>
                  </h3>
                  <button
                    type="button"
                    onClick={() => togglePanel('fireSafetyCalculator')}
                    style={{
                      padding: '0.4rem 0.8rem',
                      backgroundColor: '#007bff',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontSize: '0.85rem',
                      fontWeight: 500,
                      whiteSpace: 'nowrap',
                    }}
                    aria-label="Toggle fire safety calculator"
                  >
                    📋 Logic
                  </button>
                </div>
                <p className="readiness-fire-caption">
                  Estimate fire risk and required extinguishers based on building data.
                </p>

                <div className={`readiness-collapsible-body ${expandedPanels.fireSafetyCalculator ? 'open' : ''}`}>
                  <div className="readiness-collapsible-inner">
                    {expandedPanels.fireSafetyCalculator && (
                      <Suspense fallback={<p>Loading Fire Safety Risk Calculator...</p>}>
                        <FireSafetyCalculator />
                      </Suspense>
                    )}
                  </div>
                </div>
              </section>

            </aside>

            <section className="readiness-main-content">
            </section>
          </div>

          {showReadinessLogicModal && (
            <div
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.7)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 1000,
                padding: '1rem',
                backdropFilter: 'blur(2px)',
              }}
              onClick={() => setShowReadinessLogicModal(false)}
            >
              <div
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '12px',
                  maxWidth: '950px',
                  maxHeight: '95vh',
                  overflow: 'auto',
                  boxShadow: '0 10px 40px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(0, 0, 0, 0.1)',
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div
                  style={{
                    background: 'linear-gradient(135deg, #007bff 0%, #0056b3 100%)',
                    padding: '2rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    borderBottom: '3px solid #004085',
                    borderRadius: '12px 12px 0 0',
                  }}
                >
                  <h2 style={{ margin: 0, color: 'white', fontSize: '1.8rem', fontWeight: 700 }}>
                    🔍 Readiness Calculator Logic
                  </h2>
                  <button
                    onClick={() => setShowReadinessLogicModal(false)}
                    style={{
                      background: 'rgba(255, 255, 255, 0.2)',
                      border: '2px solid white',
                      color: 'white',
                      borderRadius: '50%',
                      width: '40px',
                      height: '40px',
                      fontSize: '1.5rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.3s ease',
                    }}
                    onMouseOver={(e) => {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.3)'
                    }}
                    onMouseOut={(e) => {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)'
                    }}
                  >
                    ✕
                  </button>
                </div>

                {/* Content */}
                <div className="readiness-logic-content" style={{ padding: '2.5rem', fontSize: '1rem', lineHeight: 1.9, color: '#2c3e50' }}>
                  <div style={{ backgroundColor: '#f8f9ff', padding: '1.5rem', borderRadius: '8px', marginBottom: '2rem', borderLeft: '5px solid #007bff' }}>
                    <h3 style={{ marginTop: 0, color: '#007bff', fontSize: '1.2rem' }}>📊 Overview</h3>
                    <p style={{ margin: '0.5rem 0 0 0', color: '#34495e', lineHeight: 1.8 }}>
                      The readiness calculator evaluates your building's resilience to earthquakes and floods using a scientifically-based 0-100 score system.
                      Higher scores indicate better readiness and lower risk. The system is grounded in Pakistan's Building Codes and seismic hazard maps.
                    </p>
                  </div>

                  <h3 style={{ marginTop: '2rem', marginBottom: '1rem', color: '#007bff', fontSize: '1.3rem', fontWeight: 700, borderBottom: '3px solid #007bff', paddingBottom: '0.5rem' }}>
                    🏗️ The 7 Scoring Factors
                  </h3>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
                    <div style={{ backgroundColor: '#f0f7ff', padding: '1.5rem', borderRadius: '8px', borderLeft: '5px solid #28a745' }}>
                      <h4 style={{ marginTop: 0, color: '#28a745', fontSize: '1.1rem', fontWeight: 700 }}>Factor 1: Building Age</h4>
                      <ul style={{ margin: '0.5rem 0', paddingLeft: '1.5rem', color: '#2c3e50' }}>
                        <li><strong>Post-2007:</strong> -0-5 pts (Modern codes)</li>
                        <li><strong>1990-2007:</strong> -12-22 pts (BCP 1986)</li>
                        <li><strong>1975-1990:</strong> -25-33 pts (Basic engineering)</li>
                        <li><strong>Pre-1975:</strong> -35 pts (Pre-code)</li>
                      </ul>
                    </div>

                    <div style={{ backgroundColor: '#fff3f0', padding: '1.5rem', borderRadius: '8px', borderLeft: '5px solid #dc3545' }}>
                      <h4 style={{ marginTop: 0, color: '#dc3545', fontSize: '1.1rem', fontWeight: 700 }}>Factor 2: Construction Type</h4>
                      <ul style={{ margin: '0.5rem 0', paddingLeft: '1.5rem', color: '#2c3e50' }}>
                        <li><strong>Steel Frame:</strong> +5 pts (Excellent)</li>
                        <li><strong>Reinforced Concrete:</strong> Baseline</li>
                        <li><strong>URM:</strong> -25 pts (High risk)</li>
                      </ul>
                    </div>

                    <div style={{ backgroundColor: '#f0f8ff', padding: '1.5rem', borderRadius: '8px', borderLeft: '5px solid #17a2b8' }}>
                      <h4 style={{ marginTop: 0, color: '#17a2b8', fontSize: '1.1rem', fontWeight: 700 }}>Factor 3: Drainage System</h4>
                      <ul style={{ margin: '0.5rem 0', paddingLeft: '1.5rem', color: '#2c3e50' }}>
                        <li><strong>Good:</strong> +5 pts</li>
                        <li><strong>Average:</strong> -8 pts</li>
                        <li><strong>Poor:</strong> -18 pts</li>
                      </ul>
                    </div>

                    <div style={{ backgroundColor: '#fff8f0', padding: '1.5rem', borderRadius: '8px', borderLeft: '5px solid #fd7e14' }}>
                      <h4 style={{ marginTop: 0, color: '#fd7e14', fontSize: '1.1rem', fontWeight: 700 }}>Factor 4: Seismic Zone</h4>
                      <ul style={{ margin: '0.5rem 0', paddingLeft: '1.5rem', color: '#2c3e50' }}>
                        <li><strong>Low (Zone 2):</strong> -3 pts</li>
                        <li><strong>Medium (Zone 3):</strong> -8 pts</li>
                        <li><strong>High (Zone 4):</strong> -15 pts</li>
                      </ul>
                    </div>

                    <div style={{ backgroundColor: '#f0fff4', padding: '1.5rem', borderRadius: '8px', borderLeft: '5px solid #20c997' }}>
                      <h4 style={{ marginTop: 0, color: '#20c997', fontSize: '1.1rem', fontWeight: 700 }}>Factor 5: Foundation Type</h4>
                      <ul style={{ margin: '0.5rem 0', paddingLeft: '1.5rem', color: '#2c3e50' }}>
                        <li><strong>Raft:</strong> +8 pts</li>
                        <li><strong>Isolated Footing:</strong> +3 pts</li>
                        <li><strong>Stone Masonry:</strong> -10 pts</li>
                        <li><strong>Unknown:</strong> -15 pts</li>
                      </ul>
                    </div>

                    <div style={{ backgroundColor: '#f8f0ff', padding: '1.5rem', borderRadius: '8px', borderLeft: '5px solid #6f42c1' }}>
                      <h4 style={{ marginTop: 0, color: '#6f42c1', fontSize: '1.1rem', fontWeight: 700 }}>Factor 6: Building Type</h4>
                      <ul style={{ margin: '0.5rem 0', paddingLeft: '1.5rem', color: '#2c3e50' }}>
                        <li><strong>Residential:</strong> Baseline</li>
                        <li><strong>Commercial:</strong> -5 pts</li>
                        <li><strong>Critical:</strong> -12 pts</li>
                      </ul>
                    </div>

                    <div style={{ backgroundColor: '#fff0f5', padding: '1.5rem', borderRadius: '8px', borderLeft: '5px solid #e83e8c' }}>
                      <h4 style={{ marginTop: 0, color: '#e83e8c', fontSize: '1.1rem', fontWeight: 700 }}>Factor 7: Lifeline Systems</h4>
                      <ul style={{ margin: '0.5rem 0', paddingLeft: '1.5rem', color: '#2c3e50' }}>
                        <li><strong>Yes:</strong> +8 pts</li>
                        <li><strong>No:</strong> -5 pts</li>
                      </ul>
                    </div>

                  </div>

                  <div style={{ backgroundColor: '#f0f4ff', padding: '1.5rem', borderRadius: '8px', marginBottom: '2rem', borderLeft: '5px solid #007bff' }}>
                    <h3 style={{ marginTop: 0, marginBottom: '1rem', color: '#007bff', fontSize: '1.1rem', fontWeight: 700 }}>📈 Risk Level Interpretation</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
                      <div style={{ backgroundColor: '#d4edda', padding: '1rem', borderRadius: '6px', borderLeft: '4px solid #28a745' }}>
                        <strong style={{ color: '#155724' }}>80-100: 🟢 LOW RISK</strong>
                        <p style={{ margin: '0.3rem 0 0 0', color: '#155724', fontSize: '0.95rem' }}>Excellent readiness, well-built structure</p>
                      </div>
                      <div style={{ backgroundColor: '#fff3cd', padding: '1rem', borderRadius: '6px', borderLeft: '4px solid #ffc107' }}>
                        <strong style={{ color: '#856404' }}>60-79: 🟡 MODERATE RISK</strong>
                        <p style={{ margin: '0.3rem 0 0 0', color: '#856404', fontSize: '0.95rem' }}>Improvements recommended</p>
                      </div>
                      <div style={{ backgroundColor: '#f8d7da', padding: '1rem', borderRadius: '6px', borderLeft: '4px solid #dc3545' }}>
                        <strong style={{ color: '#721c24' }}>40-59: 🔴 HIGH RISK</strong>
                        <p style={{ margin: '0.3rem 0 0 0', color: '#721c24', fontSize: '0.95rem' }}>Retrofitting advised</p>
                      </div>
                      <div style={{ backgroundColor: '#f5c6cb', padding: '1rem', borderRadius: '6px', borderLeft: '4px solid #bd2130' }}>
                        <strong style={{ color: '#721c24' }}>0-39: 🔴🔴 VERY HIGH RISK</strong>
                        <p style={{ margin: '0.3rem 0 0 0', color: '#721c24', fontSize: '0.95rem' }}>Urgent action needed</p>
                      </div>
                    </div>
                  </div>

                  <div style={{ backgroundColor: '#f1f3f5', padding: '1.5rem', borderRadius: '8px', marginBottom: '2rem', borderLeft: '5px solid #6c757d' }}>
                    <h3 style={{ marginTop: 0, color: '#495057', fontSize: '1.1rem', fontWeight: 700 }}>🎯 How It Works</h3>
                    <ol style={{ margin: '0.5rem 0', paddingLeft: '1.5rem', color: '#2c3e50', lineHeight: 1.9 }}>
                      <li>Start with a <strong>base score of 100</strong> (perfect building)</li>
                      <li><strong>Apply penalties</strong> for risk factors (age, poor drainage, seismic zone, etc.)</li>
                      <li><strong>Apply bonuses</strong> for protective factors (good foundation, lifelines, etc.)</li>
                      <li><strong>Constrain</strong> final score between 0-100</li>
                      <li><strong>Generate recommendations</strong> addressing your specific vulnerabilities</li>
                    </ol>
                  </div>

                  <div style={{ backgroundColor: '#e7f5ff', padding: '1.5rem', borderRadius: '8px', borderLeft: '5px solid #007bff', borderRight: '5px solid #0056b3' }}>
                    <p style={{ margin: 0, color: '#004085', fontSize: '0.95rem', lineHeight: 1.8 }}>
                      <strong>⚠️ Important Disclaimer:</strong> This calculator provides a preliminary assessment based on general civil engineering principles. For <strong>critical infrastructure</strong> or <strong>high-risk structures</strong>, always consult with qualified structural engineers and follow local building authorities' guidelines. This tool does not replace professional engineering evaluation.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )
    }

    if (activeSection === 'retrofit') {
      return (
        <div className="panel section-panel section-retrofit">
          <div className="retrofit-title-row">
            <h2>🏠 Retrofit Guide</h2>
          </div>

          <div className="retrofit-main-card">
            <div className="inline-controls retrofit-construction-control">
              <label>
                Construction Type
                <select value={structureType} onChange={(event) => setStructureType(event.target.value)}>
                  <option>Masonry House</option>
                  <option>RC Frame</option>
                  <option>School Block</option>
                  <option>Bridge Approach</option>
                </select>
              </label>
            </div>

            <div className="retrofit-model-output retrofit-location-card">
              <h3>Location for Labor/Material Rates</h3>
              <div className="retrofit-action-row retrofit-location-actions" role="group" aria-label="Retrofit location mode">
                <button
                  type="button"
                  className="retrofit-btn retrofit-btn-primary"
                  onClick={() => {
                    setRetrofitLocationMode('auto')
                    requestCurrentUserLocation()
                  }}
                  disabled={isDetectingLocation}
                >
                  {isDetectingLocation ? '📡 Detecting Location...' : '📍 Use My Location'}
                </button>
                <button type="button" className="retrofit-btn retrofit-btn-secondary" onClick={() => setRetrofitLocationMode('manual')}>
                  📍 Enter Location Manually
                </button>
              </div>
              {retrofitLocationMode === 'manual' ? (
                <div className="inline-controls retrofit-manual-controls">
                  <label>
                    Province (Pakistan)
                    <select
                      value={retrofitManualProvince}
                      onChange={(event) => {
                        const province = event.target.value
                        setRetrofitManualProvince(province)
                        setRetrofitManualCity((pakistanCitiesByProvince[province] ?? [])[0] ?? '')
                      }}
                    >
                      {Object.keys(provinceRisk).map((province) => (
                        <option key={province}>{province}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    City / District (Pakistan)
                    <select value={retrofitManualCity} onChange={(event) => setRetrofitManualCity(event.target.value)}>
                      {availableRetrofitManualCities.map((city) => (
                        <option key={city}>{city}</option>
                      ))}
                    </select>
                  </label>
                </div>
              ) : (
                <p className="retrofit-location-target">
                  Auto Location Target: <strong>{selectedProvince}</strong> / <strong>{retrofitCity || 'Nearest city'}</strong>
                  {detectedUserLocation && (
                    <>
                      {' '}
                      (GPS: {detectedUserLocation.lat.toFixed(4)}, {detectedUserLocation.lng.toFixed(4)})
                    </>
                  )}
                </p>
              )}
              {locationAccessMsg && <p className="retrofit-location-msg">{locationAccessMsg}</p>}
            </div>

            <label className="retrofit-upload-label">
              Upload Defect Photos in Series (Image 1, 2, 3...)
              <input
                ref={retrofitUploadInputRef}
                className="retrofit-upload-input"
                type="file"
                accept="image/*"
                multiple
                onChange={(event) => {
                  handleRetrofitSeriesUpload(event.target.files)
                  event.currentTarget.value = ''
                }}
              />
            </label>

            {retrofitImageSeriesFiles.length > 0 && (
              <p className="retrofit-selected-photos">
                Selected Photos: <strong>{retrofitImageSeriesFiles.length}</strong>
              </p>
            )}

            <div className="retrofit-action-row retrofit-action-row-main" role="group" aria-label="Retrofit estimate actions">
              <button
                className="retrofit-btn retrofit-btn-primary"
                onClick={() => void generateRetrofitGuidanceFromSeries()}
                disabled={isGeneratingRetrofitGuidance}
              >
                {isGeneratingRetrofitGuidance
                  ? '🔄 Analyzing Images + Generating Guidance...'
                  : '🛠️ Retrofit Guidance'}
              </button>
              <button
                className="retrofit-btn retrofit-btn-secondary"
                onClick={openRetrofitCalculatorPage}
              >
                🧮 Calculate Retrofit Estimated Cost
              </button>
            </div>
          </div>

          {isCalculatingRetrofitEstimate && (
            <p>Deep analysis in progress: inspecting each image, deriving defect severity, and generating final cost estimate.</p>
          )}
          {retrofitError && <p>{retrofitError}</p>}

          {retrofitImageSeriesPreviewUrls.length > 0 && (
            <div className="retrofit-defect-list retrofit-upload-grid">
              {retrofitImageSeriesPreviewUrls.map((preview, index) => (
                <article
                  key={`${preview}-${index}`}
                  className="retrofit-defect-card retrofit-upload-card"
                  onClick={() => retrofitUploadInputRef.current?.click()}
                >
                  <h4>Image {index + 1}</h4>
                  <div className="retrofit-preview-wrap">
                    <img src={preview} alt={`Retrofit upload ${index + 1}`} className="retrofit-preview" />
                  </div>
                  <p>
                    <strong>Click this photo to add more images</strong>
                  </p>
                </article>
              ))}
            </div>
          )}

          {retrofitImageSeriesResults.length > 0 && (
            <div className="retrofit-model-output">
              <h3>Per-Image Cost Analysis</h3>
              <div className="retrofit-defect-list">
                {retrofitImageSeriesResults.map((item, index) => (
                  <article key={item.id} className="retrofit-defect-card">
                    <h4>
                      Image {index + 1}: {item.fileName}
                    </h4>
                    <p>
                      <strong>Summary:</strong> {item.summary}
                    </p>
                    <p>
                      <strong>Defects:</strong> {item.defectCount} | <strong>Severity Score:</strong> {item.severityScore}/100
                    </p>
                    <p>
                      <strong>Affected Area:</strong> {item.affectedAreaPercent}% | <strong>Visibility:</strong> {item.visibility}
                    </p>
                    <p>
                      <strong>Estimated Cost (image):</strong> PKR {Math.round(item.estimatedCost).toLocaleString()}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          )}

          {retrofitGuidanceResults.length > 0 && (
            <div className="retrofit-model-output">
              <h3>Retrofit Guidance (Image-Based)</h3>
              <div className="retrofit-defect-list">
                {retrofitGuidanceResults.map((item, index) => (
                  <article key={item.id} className="retrofit-defect-card">
                    <h4>
                      Image {index + 1}: {item.fileName}
                    </h4>
                    <p>
                      <strong>Summary:</strong> {item.summary}
                    </p>
                    <p>
                      <strong>Image Visibility:</strong> {item.visibility}
                    </p>
                    <p>
                      <strong>Damage Severity:</strong> {item.severityLevel}
                    </p>
                    <p>
                      <strong>Safety Note:</strong> {item.safetyNote}
                    </p>

                    <h4>1) Damage Classification</h4>
                    <ul>
                      {item.damageClassification.map((classification) => (
                        <li key={`${item.id}-classification-${classification}`}>{classification}</li>
                      ))}
                    </ul>

                    <h4>2) Probable Causes</h4>
                    <ul>
                      {item.probableCauses.map((cause) => (
                        <li key={`${item.id}-cause-${cause}`}>{cause}</li>
                      ))}
                    </ul>

                    <h4>3) Risk Assessment</h4>
                    <ul>
                      {item.riskAssessment.map((risk) => (
                        <li key={`${item.id}-risk-${risk}`}>{risk}</li>
                      ))}
                    </ul>

                    <h4>4) Step-by-Step Retrofit Measures</h4>
                    {item.retrofitMeasures.map((measure, measureIndex) => (
                      <div key={`${item.id}-measure-${measure.title}`}>
                        <p>
                          <strong>
                            {measureIndex + 1}. {measure.title}
                          </strong>
                        </p>
                        <p>
                          <strong>Applicability:</strong> {measure.applicability}
                        </p>
                        <p>
                          <strong>Implementation Steps:</strong>
                        </p>
                        <ul>
                          {measure.steps.map((step) => (
                            <li key={`${item.id}-${measure.title}-step-${step}`}>{step}</li>
                          ))}
                        </ul>
                        <p>
                          <strong>Required Materials:</strong>
                        </p>
                        <ul>
                          {measure.materials.map((material) => (
                            <li key={`${item.id}-${measure.title}-mat-${material}`}>{material}</li>
                          ))}
                        </ul>
                        <p>
                          <strong>Required Tools:</strong>
                        </p>
                        <ul>
                          {measure.tools.map((tool) => (
                            <li key={`${item.id}-${measure.title}-tool-${tool}`}>{tool}</li>
                          ))}
                        </ul>
                        <p>
                          <strong>Estimated Quantities:</strong>
                        </p>
                        <ul>
                          {measure.estimatedQuantities.map((quantity) => (
                            <li key={`${item.id}-${measure.title}-qty-${quantity}`}>{quantity}</li>
                          ))}
                        </ul>
                      </div>
                    ))}

                    <h4>5) Safety Precautions</h4>
                    <ul>
                      {item.safetyPrecautions.map((precaution) => (
                        <li key={`${item.id}-safety-${precaution}`}>{precaution}</li>
                      ))}
                    </ul>

                    <h4>6) Location-Based Cost Estimation</h4>
                    <p>
                      <strong>Region:</strong> {item.locationCostEstimate.city}, {item.locationCostEstimate.province}
                    </p>
                    <p>
                      <strong>Labor Baseline:</strong> PKR {item.locationCostEstimate.laborDailyPkr.toLocaleString()} / day
                    </p>
                    <p>
                      <strong>Material Index:</strong> {item.locationCostEstimate.materialIndex.toFixed(2)} | <strong>Logistics Index:</strong>{' '}
                      {item.locationCostEstimate.logisticsIndex.toFixed(2)}
                    </p>
                    <p>
                      <strong>Estimated Cost Range:</strong> PKR {item.locationCostEstimate.totalLowPkr.toLocaleString()} - PKR{' '}
                      {item.locationCostEstimate.totalHighPkr.toLocaleString()}
                    </p>
                    <ul>
                      {item.locationCostEstimate.lineItems.map((lineItem) => (
                        <li key={`${item.id}-cost-${lineItem}`}>{lineItem}</li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            </div>
          )}

          {retrofitFinalEstimate && (
            <div className="retrofit-model-output">
              <h3>Final Estimated Retrofit Cost</h3>
              <p>
                Estimate Source: <strong>{retrofitFinalEstimate.estimateSource}</strong>
                {retrofitFinalEstimate.estimateSource === 'ML Model' && ' (AI + ML triggered from multi-image analysis)'}
              </p>
              {retrofitFinalEstimate.mlModel && (
                <p>
                  ML Model: <strong>{retrofitFinalEstimate.mlModel}</strong>
                  {typeof retrofitFinalEstimate.mlConfidence === 'number' && (
                    <>
                      {' '}
                      | Confidence: <strong>{(retrofitFinalEstimate.mlConfidence * 100).toFixed(0)}%</strong>
                    </>
                  )}
                </p>
              )}
              <div className="retrofit-insights-grid">
                <p>
                  Photos Analyzed: <strong>{retrofitFinalEstimate.imageCount}</strong>
                </p>
                <p>
                  Inferred Area from Images: <strong>{retrofitFinalEstimate.totalAreaSqft.toLocaleString()} sq ft</strong>
                </p>
                <p>
                  Final Estimated Cost: <strong>PKR {Math.round(retrofitFinalEstimate.totalCost).toLocaleString()}</strong>
                </p>
                <p>
                  Estimated Range:{' '}
                  <strong>
                    PKR {Math.round(retrofitFinalEstimate.minTotalCost).toLocaleString()} - PKR{' '}
                    {Math.round(retrofitFinalEstimate.maxTotalCost).toLocaleString()}
                  </strong>
                </p>
                <p>
                  Effective Rate: <strong>PKR {Math.round(retrofitFinalEstimate.sqftRate).toLocaleString()}/sq ft</strong>
                </p>
                <p>
                  Scope: <strong>{retrofitFinalEstimate.scope}</strong>
                </p>
                <p>
                  Damage Level: <strong>{retrofitFinalEstimate.damageLevel}</strong>
                </p>
                <p>
                  Urgency: <strong>{retrofitFinalEstimate.urgencyLevel}</strong>
                </p>
                <p>
                  Avg Affected Area: <strong>{retrofitFinalEstimate.affectedAreaPercent}%</strong>
                </p>
                <p>
                  Location Cost Factor: <strong>{retrofitFinalEstimate.locationFactor.toFixed(2)}x</strong>
                </p>
                <p>
                  Estimated Duration: <strong>{retrofitFinalEstimate.durationWeeks} weeks</strong>
                </p>
              </div>
              {mlEstimate?.guidanceDetailed && mlEstimate.guidanceDetailed.length > 0 && (
                <div className="retrofit-defect-list">
                  {mlEstimate.guidanceDetailed.map((item) => (
                    <article key={`${item.priority}-${item.action}`} className="retrofit-defect-card">
                      <h4>
                        {item.priority} | {item.action}
                      </h4>
                      <p>
                        <strong>Rationale:</strong> {item.rationale}
                      </p>
                      <p>
                        <strong>Expected Impact:</strong> {item.estimatedImpact}
                      </p>
                    </article>
                  ))}
                </div>
              )}
              <button onClick={downloadRetrofitEstimate}>📥 Download Retrofit Estimate PDF</button>
            </div>
          )}

            </div>
          )
    }

    if (activeSection === 'warning') {
      const warningMapUpdatedAt = pmdLiveSnapshot ? new Date(pmdLiveSnapshot.updatedAt).toLocaleString() : 'Live map awaiting PMD sync'

      return (
        <div className="panel section-panel section-warning">
          <div className="warning-hero-card">
            <h2>{t.sections.warning}</h2>
            <p className="warning-hero-subtitle">Provide Real-Time Multi-Hazard Early Warning Updates for Pakistan — FMC-CDRI NEL</p>
            <div className="warning-actions-row warning-tabs-row">
              <button onClick={loadLiveAlerts} disabled={isLoadingAlerts}>
                {isLoadingAlerts ? '🔄 Refreshing Risk Alert Map...' : '🌐 Risk Alert Map View'}
              </button>
              <button onClick={loadPmdLive} disabled={isLoadingPmdLive}>
                {isLoadingPmdLive ? '🔄 Syncing FMC Details...' : '🧾 Details FMC Help'}
              </button>
              <button type="button" className="warning-search-btn" aria-label="Search warning updates">🔍</button>
            </div>
          </div>

          {alertError && <p className="warning-error-text">{alertError}</p>}
          {pmdLiveError && <p className="warning-error-text">{pmdLiveError}</p>}

          <div className="warning-map-panel">
            <div className="warning-map-head">
              <span className="warning-map-badge">FMC</span>
              <span>{warningMapUpdatedAt}</span>
            </div>
            <div className="warning-map-canvas">
              {pmdLiveSnapshot?.satellite.imageUrl ? (
                <a href={pmdLiveSnapshot.links.satellite} target="_blank" rel="noreferrer">
                  <img src={pmdLiveSnapshot.satellite.imageUrl} alt="Latest PMD satellite" className="warning-main-map" />
                </a>
              ) : (
                <p>Satellite image preview is not currently available. Tap Details FMC Help to sync PMD live map.</p>
              )}
            </div>
            {pmdLiveSnapshot && (
              <div className="warning-map-links">
                <a href={pmdLiveSnapshot.links.satellite} target="_blank" rel="noreferrer">
                  Open full satellite page
                </a>
                <a href={pmdLiveSnapshot.links.radar} target="_blank" rel="noreferrer">
                  Open PMD radar
                </a>
              </div>
            )}
          </div>

          <div className="warning-updates-card">
            <h3>PMD Updates</h3>
            {alertLog.length === 0 ? (
              <p>No alerts available yet.</p>
            ) : (
              <ul className="warning-updates-list">
                {alertLog.slice(0, 8).map((alert) => {
                  const published = alert.publishedAt ? ` • ${new Date(alert.publishedAt).toLocaleString()}` : ''
                  return (
                    <li key={alert.id}>
                      <strong>[{alert.source}]</strong>{' '}
                      {alert.source === 'PMD' && <span className="live-pmd-badge">LIVE PMD</span>}{' '}
                      <a href={alert.link} target="_blank" rel="noreferrer">
                        {alert.title}
                      </a>
                      {published}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="warning-whatnow-card">
            <h3>
              <button type="button" className="section-collapsible-toggle" onClick={() => togglePanel('warningWhatToDoNow')} aria-expanded={expandedPanels.warningWhatToDoNow}>
                <span>What To Do Now</span>
                <span>{expandedPanels.warningWhatToDoNow ? '▾' : '▸'}</span>
              </button>
            </h3>
            {expandedPanels.warningWhatToDoNow && (
              <div className="warning-toolkit-grid">
                <article className="warning-toolkit-column">
                  <h4>👜 Emergency Kit Checklist</h4>
                  <ul className="warning-toolkit-list warning-checklist-list">
                    {emergencyKitChecklistItems.map((item) => (
                      <li key={item}>
                        <label>
                          <input
                            type="checkbox"
                            checked={Boolean(emergencyKitChecks[item])}
                            onChange={(event) =>
                              setEmergencyKitChecks((previous) => ({
                                ...previous,
                                [item]: event.target.checked,
                              }))
                            }
                          />{' '}
                          {item}
                        </label>
                      </li>
                    ))}
                  </ul>
                </article>

                <article className="warning-toolkit-column">
                  <h4>
                    <button type="button" className="section-collapsible-toggle" onClick={() => togglePanel('warningEmergencyToolkit')} aria-expanded={expandedPanels.warningEmergencyToolkit}>
                      <span>🧰 Emergency Response Toolkit</span>
                      <span>{expandedPanels.warningEmergencyToolkit ? '▾' : '▸'}</span>
                    </button>
                  </h4>
                  {expandedPanels.warningEmergencyToolkit && (
                    <ul className="warning-toolkit-list">
                      <li>Move vulnerable people and critical records to safe elevation.</li>
                      <li>Follow district evacuation routes and keep emergency kits ready.</li>
                      <li>Use SMS-style alert channel for last-mile communication.</li>
                      <li>Switch off electricity and move to higher floor or designated shelter.</li>
                      <li>Drop, cover, and hold under sturdy furniture during tremors.</li>
                      {(nearestHospitalsByProvince[selectedProvince] ?? nearestHospitalsByProvince.Punjab)
                        .slice(0, 4)
                        .map((hospital) => (
                          <li key={hospital}>{hospital}</li>
                        ))}
                    </ul>
                  )}
                </article>
              </div>
            )}
          </div>

          {pmdLiveSnapshot ? (
            <div className="pmd-live-widget">
              <h3>
                <button type="button" className="section-collapsible-toggle" onClick={() => togglePanel('pmdLiveWeather')} aria-expanded={expandedPanels.pmdLiveWeather}>
                  <span>PMD Live City Weather</span>
                  <span>{expandedPanels.pmdLiveWeather ? '▾' : '▸'}</span>
                </button>
              </h3>
              {expandedPanels.pmdLiveWeather && (
                <>
                  {pmdLiveSnapshot.cities.length > 0 ? (
                    <div className="pmd-city-grid">
                      {pmdLiveSnapshot.cities.map((cityWeather) => (
                        <article key={cityWeather.city} className="pmd-city-card">
                          <strong>{cityWeather.city}</strong>
                          <span>{cityWeather.temperatureC}°C</span>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>Live city temperatures are temporarily unavailable from PMD. Satellite/radar links remain live.</p>
                  )}
                  {pmdLiveSnapshot.mode === 'rss-fallback' && (
                    <p className="pmd-live-meta">PMD web endpoints are slow/unreachable right now; showing CAP RSS fallback updates.</p>
                  )}
                  {pmdLiveSnapshot.warning && <p className="pmd-live-meta">{pmdLiveSnapshot.warning}</p>}
                  {pmdLiveSnapshot.latestAlerts && pmdLiveSnapshot.latestAlerts.length > 0 && (
                    <div className="pmd-media-card">
                      <h4>Latest PMD Updates (CAP)</h4>
                      <ul>
                        {pmdLiveSnapshot.latestAlerts.slice(0, 5).map((item) => (
                          <li key={item.id}>
                            <a href={item.link} target="_blank" rel="noreferrer">
                              {item.title}
                            </a>
                            {item.publishedAt ? ` • ${new Date(item.publishedAt).toLocaleString()}` : ''}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <p className="pmd-live-meta">Updated: {new Date(pmdLiveSnapshot.updatedAt).toLocaleString()}</p>

                  <div className="pmd-media-grid">
                    <article className="pmd-media-card">
                      <h4>PMD Satellite</h4>
                      {pmdLiveSnapshot.satellite.imageUrl ? (
                        <a href={pmdLiveSnapshot.links.satellite} target="_blank" rel="noreferrer">
                          <img src={pmdLiveSnapshot.satellite.imageUrl} alt="Latest PMD satellite" className="pmd-satellite-img" />
                        </a>
                      ) : (
                        <p>Satellite image preview is not currently available.</p>
                      )}
                    </article>

                    <article className="pmd-media-card">
                      <h4>PMD Radar</h4>
                      <a href={pmdLiveSnapshot.links.radar} target="_blank" rel="noreferrer">
                        Open latest radar imagery
                      </a>
                    </article>
                  </div>
                </>
              )}
            </div>
          ) : (
            <p className="pmd-live-meta">PMD live city weather is not available right now. Use “Details FMC Help” to refresh.</p>
          )}
            <h3>🌧️ Smart Drainage & Rain Alert Notification</h3>
            <p>Reference source: Pakistan Meteorological Department (PMD) live weather + CAP alerts.</p>
            <div className="inline-controls">
              <button type="button" onClick={runSmartDrainageAlertCheck}>
                Check Smart Drainage Alert
              </button>
              <button type="button" onClick={requestCurrentUserLocation} disabled={isDetectingLocation}>
                {isDetectingLocation ? 'Detecting GPS...' : 'Use My Location for Alerts'}
              </button>
            </div>
            {smartDrainageStatus && <p>{smartDrainageStatus}</p>}
            <ul>
              <li>Alternative route suggestion: prioritize raised roads and avoid low underpasses.</li>
              <li>Flooded road warning: do not cross standing water above wheel level.</li>
              <li>High-risk users receive recommended shelter move advice before severe rain.</li>
            </ul>
        </div>
      )
    }

    if (activeSection === 'learn') {
      return (
        <div className="panel section-panel section-learn">
          <div className="learn-title-wrap">
            <h2>🎓 Learn &amp; Train</h2>
            <p>Watch IAPD training videos directly in-app. Videos are stream-only, support fullscreen, and are kept for offline use on installed builds.</p>
          </div>

          {!isLearnVideoVisible && (
            <div className="card-grid learn-video-grid">
              {learnTrainingVideos.map((video) => (
                <article key={video.id} className="learn-video-card">
                  <h3>
                    <span className="learn-video-icon">{learnVideoIconById[video.id] ?? '🎬'}</span>
                    <span>{video.title}</span>
                  </h3>
                  <p>{video.summary}</p>
                  <button className="learn-watch-btn" onClick={() => openLearnVideoPlayer(video.fileName)}>▶️ Watch Video</button>
                </article>
              ))}
            </div>
          )}

          {isLearnVideoVisible && activeLearnVideo && (
            <div className="infra-video-panel learn-video-player-panel">
              <h3>Now Playing: {activeLearnVideo.title}</h3>
              <video
                key={`${activeLearnVideo.fileName}-${learnVideoSourceIndex}`}
                ref={learnVideoRef}
                className="infra-layout-video learn-training-video"
                controls
                autoPlay
                playsInline
                controlsList="nodownload noplaybackrate noremoteplayback"
                disablePictureInPicture
                onContextMenu={(event) => event.preventDefault()}
                onError={handleLearnVideoLoadError}
                preload="metadata"
              >
                <source src={activeLearnVideoSrc || learnVideoPlaybackSrc} type="video/mp4" />
                Your browser does not support the video tag.
              </video>
              <div className="learn-video-player-actions">
                <button onClick={() => setIsLearnVideoVisible(false)}>⬅ Back to All Videos</button>
                <button onClick={openLearnVideoFullscreen}>⛶ Full Screen</button>
                <button onClick={() => setIsLearnVideoVisible(false)}>⏹️ Hide Video</button>
              </div>
            </div>
          )}
        </div>
      )
    }

    if (activeSection === 'pgbc') {
      return (
        <div className="panel section-panel section-pgbc">
          <h2>{t.sections.pgbc}</h2>
          <div className="inline-controls">
            <a href={`${import.meta.env.BASE_URL}pgbc/index.html`} target="_blank" rel="noreferrer">
              Open PGBC in new tab
            </a>
          </div>
          <iframe
            title="PGBC Portal"
            className="pgbc-portal-frame"
            src={`${import.meta.env.BASE_URL}pgbc/index.html`}
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        </div>
      )
    }

    if (activeSection === 'materialHubs') {
      return (
        <div className="panel section-panel section-pgbc">
          <h2>{t.sections.materialHubs}</h2>
          <div className="inline-controls">
            <a href={`${import.meta.env.BASE_URL}material-hubs/`} target="_blank" rel="noreferrer">
              Open Material Hubs in new tab
            </a>
          </div>
          <iframe
            title="Material Hubs Portal"
            className="pgbc-portal-frame"
            src={`${import.meta.env.BASE_URL}material-hubs/`}
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        </div>
      )
    }

    if (activeSection === 'retrofitCalculator') {
      return (
        <div className="panel section-panel section-pgbc">
          <h2>{t.sections.retrofitCalculator}</h2>
          <div className="inline-controls">
            <a href={`${import.meta.env.BASE_URL}retrofit-calculator/`} target="_blank" rel="noreferrer">
              Open Retrofit Calculator in new tab
            </a>
          </div>
          <iframe
            title="Retrofit Calculator"
            className="pgbc-portal-frame"
            src={`${import.meta.env.BASE_URL}retrofit-calculator/`}
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        </div>
      )
    }

    if (activeSection === 'costEstimator') {
      const costEstimatorUrl = `${import.meta.env.BASE_URL}cost-estimator/?v=20260306-1`
      return (
        <div className="panel section-panel section-pgbc">
          <h2>{t.sections.costEstimator}</h2>
          <div className="inline-controls">
            <a href={costEstimatorUrl} target="_blank" rel="noreferrer">
              Open Cost Estimator in new tab
            </a>
          </div>
          <iframe
            title="Cost Estimator"
            className="pgbc-portal-frame"
            src={costEstimatorUrl}
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        </div>
      )
    }



    return (
      <div className="panel section-panel section-settings">
        <h2>{t.sections.settings}</h2>
        <label className="switch-row">
          {t.offline}
          <input
            type="checkbox"
            checked={isOfflineMode}
            onChange={(event) => {
              const next = event.target.checked
              setIsOfflineMode(next)
              savePreferences(next, isLightweight)
            }}
          />
        </label>
        <label className="switch-row">
          {t.lightweight}
          <input
            type="checkbox"
            checked={isLightweight}
            onChange={(event) => {
              const next = event.target.checked
              setIsLightweight(next)
              savePreferences(isOfflineMode, next)
            }}
          />
        </label>
        <p>Backend Mode: Firebase / Node or Django REST API compatible interface.</p>
        <p>Kiosk Mode: Solar-ready simplified layout for rural centers and field offices.</p>
        <div className="retrofit-model-output">
          <h3>🗂️ Community Issues Admin Dashboard</h3>
          <div className="inline-controls">
            <label>
              Admin Token
              <input
                type="password"
                value={communityAdminToken}
                onChange={(event) => setCommunityAdminToken(event.target.value)}
                placeholder="Enter shared admin token"
              />
            </label>
            <button type="button" onClick={() => void loadCommunityIssueReports()} disabled={isLoadingCommunityIssues}>
              {isLoadingCommunityIssues ? '🔄 Loading Issues...' : '🔄 Reload Issues'}
            </button>
            <button type="button" onClick={() => void syncInfraModelsGitHubNow()} disabled={isSyncingInfraModels || !communityAdminToken.trim()}>
              {isSyncingInfraModels ? '⬆️ Syncing Infra Models...' : '⬆️ Sync Shared Infra Models to GitHub'}
            </button>
          </div>
          <p>Status updates are admin-protected and require a valid shared token.</p>
          <p>Infra models generated in the app are saved server-side for cross-device access. Use sync to commit/push the shared storage file.</p>
          {infraModelsSyncMessage && <p>{infraModelsSyncMessage}</p>}
          {communityIssueReports.length === 0 ? (
            <p>No community issue submissions yet.</p>
          ) : (
            <div className="alerts">
              {communityIssueReports.slice(0, 25).map((issue) => (
                <div key={issue.id} style={{ marginBottom: 12 }}>
                  <p>
                    <strong>{issue.category}</strong> • {new Date(issue.submittedAt).toLocaleString()} •{' '}
                    {issue.province ?? 'Pakistan'}{issue.district ? ` / ${issue.district}` : ''}
                  </p>
                  <p>{issue.notes}</p>
                  <div className="inline-controls">
                    <label>
                      Status
                      <select
                        value={communityIssueStatusDrafts[issue.id] ?? (issue.status as CommunityIssueStatus) ?? 'Submitted'}
                        onChange={(event) =>
                          setCommunityIssueStatusDrafts((previous) => ({
                            ...previous,
                            [issue.id]: event.target.value as CommunityIssueStatus,
                          }))
                        }
                      >
                        {communityIssueStatusOptions.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => void saveCommunityIssueStatusUpdate(issue.id)}
                      disabled={isUpdatingCommunityIssueId === issue.id || !communityAdminToken.trim()}
                    >
                      {isUpdatingCommunityIssueId === issue.id ? '🔄 Updating...' : '✅ Update Status'}
                    </button>
                    {issue.imageUrl ? (
                      <a href={issue.imageUrl} target="_blank" rel="noreferrer">
                        View Photo
                      </a>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      className={`app-shell ${!isEmbeddedPortalSection ? 'resilience-bg-shell' : ''} ${isLightweight ? 'lightweight' : ''} ${isHomeView ? 'home-shell' : ''} ${isBestPracticesView || isLearnView ? 'best-practices-view' : ''} ${isRiskMapsView ? 'risk-maps-view' : ''} ${isReadinessView ? 'readiness-view' : ''} ${isWarningView ? 'warning-view' : ''}`}
      dir={isUrdu ? 'rtl' : 'ltr'}
    >
      <header className={`navbar ${isHomeView ? 'home-navbar' : ''} ${isBestPracticesView || isLearnView ? 'best-practices-navbar' : ''} ${isRiskMapsView ? 'risk-maps-navbar' : ''} ${isReadinessView ? 'readiness-navbar' : ''} ${isWarningView ? 'warning-navbar' : ''}`}>
        <div className="brand">
          <img src="/NDMA-logo.png" alt="NDMA Logo" className="ndma-logo" />
          <div className="logo-badge">{t.logoText}</div>
          {isHomeView || isBestPracticesView || isLearnView || isRiskMapsView || isWarningView ? (
            <div className="hero-title-wrap">
              <h1 className="hero-title">Resilience360°</h1>
              <p className="hero-subtitle">Infrastructure Safety &amp; Disaster Engineering Toolkit</p>
            </div>
          ) : (
            <h1>{t.appTitle}</h1>
          )}
        </div>
        <div className="nav-controls">
          <label>
            {t.language}
            <select value={language} onChange={(event) => setLanguage(event.target.value as Language)}>
              <option value="ur">🇵🇰 Urdu</option>
              <option value="en">🇬🇧 English</option>
            </select>
          </label>
          <button onClick={() => navigateToSection(null)}>{isHomeView ? '🏠 Pakistan Home' : `🏠 ${t.home}`}</button>
        </div>
      </header>

      <main>
        {!activeSection && (
          <>
            <section className="home-card-grid">
              {homeSectionKeys.map((key) => (
                <button
                  key={key}
                  className={`home-card ${homeCardMeta[key].tone}`}
                  onClick={() => {
                    if (key === 'riskMaps') {
                      const liveAlertsUrl = `${import.meta.env.BASE_URL}live-earthquake-alerts.html`
                      window.open(liveAlertsUrl, '_blank', 'noopener,noreferrer')
                      return
                    }
                    navigateToSection(key)
                  }}
                >
                  <span className="home-card-icon">{homeCardMeta[key].icon}</span>
                  <span className="home-card-copy">
                    <strong>{homeCardMeta[key].title}</strong>
                    <small>{homeCardMeta[key].subtitle}</small>
                  </span>
                </button>
              ))}
            </section>

            <section className="home-bottom-strip">
              <p>
                Building a <strong>Resilient Pakistan</strong> – Safer Infrastructure, Stronger Communities
              </p>
              <p style={{ margin: 0, fontSize: '0.82rem', opacity: 0.8 }}>Build Version: {BUILD_VERSION_LABEL}</p>
              <button onClick={() => navigateToSection('settings')}>⚙️ {t.sections.settings}</button>
            </section>
          </>
        )}
        {!isHomeView && (
          <div className={`section-back-row ${isBestPracticesView ? 'best-practices-back-row' : ''} ${isRiskMapsView ? 'risk-maps-back-row' : ''} ${isApplyRegionView ? 'apply-region-back-row' : ''} ${isLearnView ? 'learn-back-row' : ''} ${isWarningView ? 'warning-back-row' : ''}`}>
            <button className="section-back-btn" onClick={navigateBack}>
              {hasPreviousSection ? '⬅ Back' : '⬅ Back to Home'}
            </button>
          </div>
        )}
        {renderSection()}
      </main>
    </div>
  )
}

export default App
