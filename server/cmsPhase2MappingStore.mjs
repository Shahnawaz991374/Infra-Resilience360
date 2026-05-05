import { CmsPhase2Mapping } from './models/CmsPhase2Mapping.js'
import { isMongoConnected } from './mongoConnection.mjs'

/**
 * Prefer Mongo `document` fields; keep catalog `elements` / `defaults` when stored is empty
 * so a partial admin edit does not wipe structure.
 */
function mergeSectionDoc(catalogDoc, storedDoc) {
  if (!storedDoc || typeof storedDoc !== 'object') return catalogDoc
  const merged = { ...catalogDoc, ...storedDoc }
  if (!Array.isArray(storedDoc.elements) || storedDoc.elements.length === 0) {
    merged.elements = catalogDoc.elements
  }
  if (storedDoc.defaults === undefined || storedDoc.defaults === null) {
    merged.defaults = catalogDoc.defaults
  }
  return merged
}

/**
 * Seed any missing mapping rows from the in-code catalog, then return sections merged from Mongo.
 */
export async function ensureAndLoadPhase2MappingSections(catalogSections) {
  if (!isMongoConnected() || !catalogSections || typeof catalogSections !== 'object') {
    return catalogSections
  }

  const keys = Object.keys(catalogSections)
  let rows = []
  try {
    rows = await CmsPhase2Mapping.find({ section: { $in: keys } }).lean()
  } catch (e) {
    console.error('[cms-phase2-mapping] load failed:', e)
    return catalogSections
  }

  const have = new Set(rows.map((r) => r.section))
  const missing = keys.filter((k) => !have.has(k))
  if (missing.length > 0) {
    try {
      await CmsPhase2Mapping.bulkWrite(
        missing.map((section) => ({
          updateOne: {
            filter: { section },
            update: { $setOnInsert: { section, document: catalogSections[section] } },
            upsert: true,
          },
        })),
        { ordered: false },
      )
    } catch (e) {
      console.error('[cms-phase2-mapping] bulk seed failed:', e)
    }
    try {
      rows = await CmsPhase2Mapping.find({ section: { $in: keys } }).lean()
    } catch (e) {
      console.error('[cms-phase2-mapping] reload after seed failed:', e)
      return catalogSections
    }
  }

  const by = new Map(rows.map((r) => [r.section, r.document]))
  const out = { ...catalogSections }
  for (const section of keys) {
    const stored = by.get(section)
    if (stored) {
      out[section] = mergeSectionDoc(catalogSections[section], stored)
    }
  }
  return out
}
