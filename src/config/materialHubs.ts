export const RESILIENCE360_BASE = 'https://pak-population-data.s3.amazonaws.com/resilience360'
export const MATERIAL_HUBS_BASE = `${RESILIENCE360_BASE}/material-hubs`

export type MaterialHubAsset = {
  id: string
  title: string
  description: string
  imageUrl: string
}

function s3MaterialHubUrl(relativePath: string): string {
  const parts = String(relativePath || '')
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
  return `${MATERIAL_HUBS_BASE}/${parts.join('/')}`
}

function materialAsset(id: string, title: string, description: string, relativePath: string): MaterialHubAsset {
  return { id, title, description, imageUrl: s3MaterialHubUrl(relativePath) }
}

export const MATERIAL_HUB_LOCATIONS: MaterialHubAsset[] = [
  materialAsset('gilgit', 'Gilgit Hub', 'Northern logistics and resilient materials distribution point.', 'assets/hubs/gilgit.jpg'),
  materialAsset('muzaffargarh', 'Muzaffargarh Hub', 'Central flood-response and reconstruction supply hub.', 'assets/hubs/muzaffargarh.jpg'),
  materialAsset('sukkur', 'Sukkur Hub', 'Sindh-region emergency stock and dispatch center.', 'assets/hubs/sukkur.jpg'),
]

export const MATERIAL_HUB_MATERIALS: MaterialHubAsset[] = [
  materialAsset('bamboo', 'Bamboo', 'Lightweight structural framing material.', 'assets/materials/bamboo.jpg'),
  materialAsset('wooden-stick-chick-mat', 'Wooden Stick Chick Mat', 'Traditional paneling and envelope material.', 'assets/materials/wooden-stick-chick-mat.jpg'),
  materialAsset('polythene-sheet', 'Polythene Sheet', 'Waterproofing and temporary shelter layer.', 'assets/materials/polythene-sheet.jpg'),
  materialAsset('cotton-rope', 'Cotton Rope', 'Lashing and fixing support for rapid assembly.', 'assets/materials/cotton-rope.jpg'),
  materialAsset('steel-girder', 'Steel Girder', 'Primary structural support member.', 'assets/materials/steel-girder.jpg'),
  materialAsset('cgi-sheet', 'CGI Sheet', 'Corrugated roofing and cladding element.', 'assets/materials/cgi-sheet.jpg'),
  materialAsset('wooden-plank', 'Wooden Plank', 'Decking and framing component.', 'assets/materials/wooden-plank.jpg'),
  materialAsset('eps-panel', 'EPS Panel', 'Insulated lightweight wall/roof panel.', 'assets/materials/eps-panel.jpg'),
  materialAsset('pallet', 'Pallet', 'Base platform for modular and raised layouts.', 'assets/materials/pallet.jpg'),
]

export const MATERIAL_HUB_GUIDES: MaterialHubAsset[] = [
  materialAsset('bamboo-installation-guide', 'Bamboo Installation Guide', 'Stepwise bamboo installation reference.', 'assets/guidance/bamboo-installation-guide.png'),
  materialAsset('cgi-sheet-roofing', 'CGI Sheet Roofing', 'CGI roofing installation guidance.', 'assets/guidance/cgi-sheet-roofing.png'),
  materialAsset('rope-tying-methods', 'Disaster-Resilient Rope Tying Methods', 'Rope tying patterns for resilient assembly.', 'assets/guidance/disaster-resilient-rope-tying-methods.png'),
  materialAsset('wooden-plank-assembly', 'Durable Wooden Plank Assembly Guide', 'Assembly sequence for wooden plank systems.', 'assets/guidance/durable-wooden-plank-assembly-guide.png'),
  materialAsset('eps-panel-fitting-guide', 'EPS Panel Fitting Guide', 'Best-practice EPS panel fitting method.', 'assets/guidance/eps-panel-fitting-guide.png'),
  materialAsset('pallet-handling-storage', 'Pallet Handling and Storage', 'Safe pallet handling and storage workflow.', 'assets/guidance/pallet-handling-and-storage.png'),
  materialAsset('polythene-sheet-installation', 'Polythene Sheet Installation Guide', 'Installation details for sheet waterproofing.', 'assets/guidance/polythene-sheet-installation-guide.png'),
  materialAsset('steel-girder-placement-guide', 'Steel Girder Placement Guide', 'Correct girder placement and support checks.', 'assets/guidance/steel-girder-placement-guide.png'),
  materialAsset('chick-mat-application', 'Wooden Stick Chick Mat Application', 'Field application procedure for chick mat.', 'assets/guidance/wooden-stick-chick-mat-application.png'),
]

export const MATERIAL_HUB_BRAND_ASSETS = {
  backgroundImageUrl: s3MaterialHubUrl('assets/images/material_hub_bg.png'),
  mapUrl: s3MaterialHubUrl('assets/graphs/pakistan-map.png'),
  logoUrl: s3MaterialHubUrl('assets/graphs/ndma-logo.png'),
}
