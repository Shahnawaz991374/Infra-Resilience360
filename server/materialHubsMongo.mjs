/**
 * Material Hubs inventory — MongoDB only (`material_hubs`, `hub_material_entries`).
 * No Supabase, file store, or external mirroring.
 */
import { randomBytes } from 'node:crypto'
import mongoose from 'mongoose'
import { isMongoConnected } from './mongoConnection.mjs'

const HUBS = 'material_hubs'
const ENTRIES = 'hub_material_entries'

function stripMongoDoc(doc) {
  if (!doc || typeof doc !== 'object') return doc
  const { _id, ...rest } = doc
  return rest
}

function unwrapUpdated(result) {
  if (result == null) return null
  if (typeof result === 'object' && 'value' in result && result.value !== undefined) return result.value
  return result
}

function toPositiveNumber(value, fallback = 0) {
  const num = Number(value)
  if (!Number.isFinite(num)) return fallback
  return Math.max(0, num)
}

function computeHubMetricsFromEntries(entries) {
  if (!Array.isArray(entries) || entries.length === 0) {
    return { stock_percentage: 0, damage_percentage: 0, status: 'critical' }
  }

  const totalStock = entries.reduce((sum, entry) => sum + toPositiveNumber(entry?.percentage_remaining), 0)
  const totalDamaged = entries.reduce((sum, entry) => sum + toPositiveNumber(entry?.damaged), 0)
  const totalGross = entries.reduce(
    (sum, entry) => sum + toPositiveNumber(entry?.opening) + toPositiveNumber(entry?.received),
    0,
  )

  const stock_percentage = Math.round(totalStock / entries.length)
  const damage_percentage = totalGross > 0 ? Math.round((totalDamaged / totalGross) * 100) : 0
  const status =
    stock_percentage >= 75 && damage_percentage <= 10
      ? 'ready'
      : stock_percentage >= 50 && damage_percentage <= 20
        ? 'moderate'
        : 'critical'

  return { stock_percentage, damage_percentage, status }
}

function normalizeHubStatusForAdmin(value) {
  const normalized = String(value ?? '').trim().toLowerCase()
  return normalized === 'ready' || normalized === 'moderate' || normalized === 'critical' ? normalized : 'moderate'
}

let indexesEnsured = false

async function ensureIndexes() {
  if (indexesEnsured || mongoose.connection.readyState !== 1) return
  const db = mongoose.connection.db
  await Promise.all([
    db.collection(HUBS).createIndex({ id: 1 }, { unique: true }),
    db.collection(ENTRIES).createIndex({ id: 1 }, { unique: true }),
    db.collection(ENTRIES).createIndex({ hub_id: 1 }),
  ])
  indexesEnsured = true
}

export async function loadMaterialHubsAdminPayload() {
  if (!isMongoConnected()) {
    console.warn('[material-hubs] MongoDB not connected — returning empty hubs/entries (no external fallback)')
    return { hubs: [], entries: [] }
  }
  try {
    const db = mongoose.connection.db
    const [hubs, entries] = await Promise.all([
      db.collection(HUBS).find({}).sort({ name: 1 }).toArray(),
      db.collection(ENTRIES).find({}).sort({ name: 1 }).toArray(),
    ])
    const outHubs = hubs.map(stripMongoDoc)
    const outEntries = entries.map(stripMongoDoc)
    if (outHubs.length === 0 && outEntries.length === 0) {
      console.info('[material-hubs] MongoDB has no hub or entry documents yet')
    }
    return { hubs: outHubs, entries: outEntries }
  } catch (e) {
    console.error('[material-hubs] MongoDB read failed:', e)
    return { hubs: [], entries: [] }
  }
}

export async function refreshMaterialHubMetricsMongo(hubId) {
  if (!isMongoConnected() || !hubId) return
  await ensureIndexes()
  const db = mongoose.connection.db
  const hubEntries = await db.collection(ENTRIES).find({ hub_id: hubId }).toArray()
  const metrics = computeHubMetricsFromEntries(hubEntries.map(stripMongoDoc))
  const nowIso = new Date().toISOString()
  await db.collection(HUBS).updateOne({ id: hubId }, { $set: { ...metrics, updated_at: nowIso } })
}

export async function createMaterialHub(payload) {
  await ensureIndexes()
  const db = mongoose.connection.db
  const nowIso = new Date().toISOString()
  const id = `hub-${randomBytes(6).toString('hex')}`
  const doc = {
    id,
    ...payload,
    status: normalizeHubStatusForAdmin(payload.status),
    created_at: nowIso,
    updated_at: nowIso,
  }
  await db.collection(HUBS).insertOne(doc)
  return stripMongoDoc(doc)
}

export async function updateMaterialHub(hubId, patch) {
  await ensureIndexes()
  const db = mongoose.connection.db
  const nowIso = new Date().toISOString()
  const set = { ...patch, updated_at: nowIso }
  if (patch.status !== undefined) {
    set.status = normalizeHubStatusForAdmin(patch.status)
  }
  const result = await db.collection(HUBS).findOneAndUpdate({ id: hubId }, { $set: set }, { returnDocument: 'after' })
  const updated = unwrapUpdated(result)
  return updated ? stripMongoDoc(updated) : null
}

export async function deleteMaterialHub(hubId) {
  await ensureIndexes()
  const db = mongoose.connection.db
  await db.collection(ENTRIES).deleteMany({ hub_id: hubId })
  const res = await db.collection(HUBS).deleteOne({ id: hubId })
  return res.deletedCount > 0
}

export async function createMaterialEntry(payload) {
  await ensureIndexes()
  const db = mongoose.connection.db
  const nowIso = new Date().toISOString()
  const id = `entry-${randomBytes(6).toString('hex')}`
  const doc = {
    id,
    ...payload,
    created_at: nowIso,
    updated_at: nowIso,
  }
  await db.collection(ENTRIES).insertOne(doc)
  await refreshMaterialHubMetricsMongo(payload.hub_id)
  return stripMongoDoc(doc)
}

export async function getMaterialEntryById(entryId) {
  if (!isMongoConnected()) return null
  await ensureIndexes()
  const db = mongoose.connection.db
  const doc = await db.collection(ENTRIES).findOne({ id: entryId })
  return doc ? stripMongoDoc(doc) : null
}

export async function updateMaterialEntry(entryId, patch) {
  await ensureIndexes()
  const db = mongoose.connection.db
  const existing = await db.collection(ENTRIES).findOne({ id: entryId })
  if (!existing) return null
  const previousHubId = String(stripMongoDoc(existing).hub_id ?? '')
  const nowIso = new Date().toISOString()
  const set = { ...patch, updated_at: nowIso }
  const result = await db.collection(ENTRIES).findOneAndUpdate({ id: entryId }, { $set: set }, { returnDocument: 'after' })
  const updated = unwrapUpdated(result)
  const doc = updated ? stripMongoDoc(updated) : null
  if (!doc) return null
  await refreshMaterialHubMetricsMongo(previousHubId)
  const nextHubId = String(doc.hub_id ?? '')
  if (nextHubId && nextHubId !== previousHubId) {
    await refreshMaterialHubMetricsMongo(nextHubId)
  }
  return doc
}

export async function deleteMaterialEntry(entryId) {
  await ensureIndexes()
  const db = mongoose.connection.db
  const existing = await db.collection(ENTRIES).findOne({ id: entryId })
  if (!existing) return false
  const hubId = String(stripMongoDoc(existing).hub_id ?? '')
  await db.collection(ENTRIES).deleteOne({ id: entryId })
  await refreshMaterialHubMetricsMongo(hubId)
  return true
}
