export const INFRA_MODELS_IMAGE_BASE =
  'https://pak-population-data.s3.amazonaws.com/resilience360/infra-models/model%20pictures/'
export const INFRA_MODELS_PDF_BASE =
  'https://pak-population-data.s3.amazonaws.com/resilience360/infra-models/model%20pdfs/'
export const INFRA_MODELS_OFFICIAL_VIDEO_URL =
  'https://pak-population-data.s3.amazonaws.com/resilience360/infra-models/official-video.mp4'

export type InfraModelCatalogEntry = {
  id: string
  title: string
  description: string
  features: string[]
  advantagesPakistan: string[]
  assetStem: string
  imageUrl: string
  pdfUrl: string
}

function slugifyModelTitle(title: string): string {
  return String(title || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function buildImageUrl(assetStem: string): string {
  return `${INFRA_MODELS_IMAGE_BASE}${encodeURIComponent(assetStem)}.jpg`
}

function buildPdfUrl(assetStem: string): string {
  return `${INFRA_MODELS_PDF_BASE}${encodeURIComponent(assetStem)}.pdf`
}

function modelEntry(
  id: string,
  title: string,
  description: string,
  features: string[],
  advantagesPakistan: string[],
): InfraModelCatalogEntry {
  const assetStem = slugifyModelTitle(title)
  return {
    id,
    title,
    description,
    features,
    advantagesPakistan,
    assetStem,
    imageUrl: buildImageUrl(assetStem),
    pdfUrl: buildPdfUrl(assetStem),
  }
}

export const INFRA_MODELS: InfraModelCatalogEntry[] = [
  modelEntry(
    'bamboo-frame-wattle-daub',
    'Bamboo Frame with Wattle and Daub',
    'Traditional bamboo framing with wattle-daub infill for resilient, low-cost housing.',
    ['Lightweight structural response', 'Locally buildable construction method', 'Repair-friendly envelope'],
    ['Suitable for rural adoption', 'Affordable upgrade path', 'Uses local skills and materials'],
  ),
  modelEntry(
    'cement-bamboo-frame-structure',
    'Cement Bamboo Frame Structure',
    'Hybrid bamboo-cement framed structure for improved durability and weather resistance.',
    ['Hybrid frame system', 'Improved moisture resistance', 'Fast assembly workflow'],
    ['Low-to-mid cost implementation', 'Good climate adaptability', 'Scalable for district housing programs'],
  ),
  modelEntry(
    'confined-concrete-block-masonry-structure',
    'Confined Concrete Block Masonry Structure',
    'Concrete block walls with confinement members for improved seismic behavior.',
    ['Confined masonry detailing', 'Enhanced lateral stability', 'Durable wall system'],
    ['Supports safer peri-urban construction', 'Good service life', 'Aligned with resilient retrofit goals'],
  ),
  modelEntry(
    'earthbag-masonry-structure',
    'Earthbag Masonry Structure',
    'Compacted earthbag system for low-cost, thermally comfortable resilient structures.',
    ['Compacted earthen walling', 'Simple construction workflow', 'Thermally efficient massing'],
    ['Cost-effective in resource constrained areas', 'Community-build friendly', 'Climate responsive performance'],
  ),
  modelEntry(
    'elevated-flood-resilient-house-structure',
    'Elevated Flood Resilient House Structure',
    'Elevated housing model for flood-prone settlements with protected services.',
    ['Raised plinth strategy', 'Flood-adapted access paths', 'Utility protection layout'],
    ['Reduces flood damage', 'Improves re-occupancy speed', 'Highly relevant for riverine districts'],
  ),
  modelEntry(
    'floating-amphibious-structure',
    'Floating Amphibious Structure',
    'Amphibious housing concept designed to adapt to changing flood levels.',
    ['Buoyant adaptive base', 'Anchored guidance system', 'Flexible utility strategy'],
    ['Useful in recurring inundation belts', 'Supports adaptive resilience', 'Reduces prolonged displacement'],
  ),
  modelEntry(
    'fly-ash-masonry-structure',
    'Fly Ash Masonry Structure',
    'Fly-ash masonry alternative focused on efficient, lower-impact wall construction.',
    ['Consistent masonry units', 'Efficient material use', 'Standard construction compatibility'],
    ['Supports cleaner construction practice', 'Potentially lower cost variability', 'Scalable implementation'],
  ),
  modelEntry(
    'geogrid-reinforced-retaining-wall-structure',
    'Geogrid Reinforced Retaining Wall Structure',
    'Retaining wall system reinforced with geogrid for slope and embankment stability.',
    ['Reinforced soil layers', 'Improved slope performance', 'Drainage-integrated retaining approach'],
    ['Relevant for hilly corridors', 'Improves transport resilience', 'Reduces failure risk'],
  ),
  modelEntry(
    'interlocking-brick-masonry-structure',
    'Interlocking Brick Masonry Structure',
    'Interlocking brick masonry solution for faster assembly and improved block alignment.',
    ['Interlocking block system', 'Reduced mortar dependency', 'Fast construction sequence'],
    ['Suitable for rapid reconstruction', 'Lower execution complexity', 'Consistent wall quality'],
  ),
  modelEntry(
    'light-gauge-steel-house-structure',
    'Light Gauge Steel House Structure',
    'Light gauge steel framed housing for rapid and resilient deployment.',
    ['Factory-ready steel sections', 'Dry, fast assembly', 'Repeatable quality control'],
    ['Supports fast post-disaster housing', 'Reduced onsite time', 'Consistent structural performance'],
  ),
  modelEntry(
    'loh-kaat-timber-house-structure',
    'Loh-Kaat Timber House Structure',
    'Timber-focused vernacular structural system with improved resilient detailing.',
    ['Timber frame joints', 'Lower structural mass', 'Context-compatible envelope'],
    ['Builds on local tradition', 'Potentially better seismic response', 'Suitable for incremental upgrades'],
  ),
  modelEntry(
    'pre-fabricated-house-structure',
    'Pre-Fabricated House Structure',
    'Prefabricated modular housing model for rapid deployment and repeatable quality.',
    ['Modular prefabricated components', 'Reduced onsite complexity', 'Scalable layout strategy'],
    ['Ideal for rapid rehousing', 'Improves delivery speed', 'Supports phased settlement rebuilding'],
  ),
  modelEntry(
    'raised-plinth-flood-resilient-house',
    'Raised Plinth Flood Resilient House',
    'Raised plinth housing typology for frequent flood exposure zones.',
    ['Elevated foundation approach', 'Flood-safe ingress strategy', 'Protected critical services'],
    ['Reduces recurring inundation losses', 'Relevant in flood plains', 'Improves household safety'],
  ),
  modelEntry(
    'rat-trap-bond-masonry-structure',
    'Rat Trap Bond Masonry Structure',
    'Material-efficient rat-trap bond masonry model with cavity wall benefits.',
    ['Material-efficient walling', 'Reduced brick usage', 'Thermal cavity performance'],
    ['Lower walling costs', 'Climate responsive envelope', 'Suitable for widespread adoption'],
  ),
  modelEntry(
    'reinforced-adobe-brick-structure',
    'Reinforced Adobe Brick Structure',
    'Adobe brick system upgraded with reinforcement and confinement for resilience.',
    ['Reinforced earthen wall approach', 'Confinement detailing', 'Locally available materials'],
    ['Affordable rural option', 'Safer traditional construction', 'Improved earthen durability'],
  ),
  modelEntry(
    'timber-frame-lath-plaster',
    'Timber Frame with Lath and Plaster',
    'Light timber frame with lath-plaster infill for resilient lightweight construction.',
    ['Lightweight frame-infill system', 'Maintainable wall assembly', 'Repairable components'],
    ['Lower seismic inertial demand', 'Familiar local methods', 'Supports resilient upgrades'],
  ),
]

export const INFRA_MODELS_BY_ID: Record<string, InfraModelCatalogEntry> = Object.fromEntries(
  INFRA_MODELS.map((model) => [model.id, model]),
)
