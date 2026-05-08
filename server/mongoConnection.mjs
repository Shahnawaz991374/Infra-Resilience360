/**
 * Centralized MongoDB (mongoose) lifecycle: logging, retries, and connection state.
 * The HTTP server always starts; this module reconnects in the background when possible.
 */
import mongoose from 'mongoose'

mongoose.set(
  'bufferTimeoutMS',
  Math.min(600_000, Math.max(1000, parseMs(process.env.MONGO_BUFFER_TIMEOUT_MS, 20_000))),
)

const READY_LABELS = ['disconnected', 'connected', 'connecting', 'disconnecting']

const parseMs = (raw, fallback) => {
  const n = Number.parseInt(String(raw ?? '').trim(), 10)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

let mongoUri = ''
let reconnectTimer = null
let connectInFlight = null
let consecutiveFailures = 0
let hasBeenConnected = false

const minRetryMs = () => parseMs(process.env.MONGO_RECONNECT_MIN_MS, 2000)
const maxRetryMs = () => parseMs(process.env.MONGO_RECONNECT_MAX_MS, 60_000)
const serverSelectionTimeoutMs = () => parseMs(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS, 15_000)
const maxMongoPoolSize = () => {
  const n = Number.parseInt(String(process.env.MONGO_MAX_POOL_SIZE ?? '40'), 10)
  if (!Number.isFinite(n)) return 40
  return Math.min(200, Math.max(5, n))
}

function nextBackoffMs() {
  const exp = Math.min(5, Math.max(0, consecutiveFailures - 1))
  const raw = minRetryMs() * Math.pow(2, exp)
  return Math.min(maxRetryMs(), Math.round(raw))
}

function clearReconnectTimer() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
}

function scheduleReconnect(reason) {
  if (!mongoUri) return
  clearReconnectTimer()
  const delay = nextBackoffMs()
  console.error(
    `[mongo] ${reason} — scheduling reconnect in ${delay}ms (consecutiveFailures=${consecutiveFailures}).`,
  )
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null
    void runConnect('scheduled-retry')
  }, delay)
}

async function runConnect(context) {
  if (!mongoUri) {
    return
  }
  if (mongoose.connection.readyState === 1) {
    consecutiveFailures = 0
    return
  }

  if (connectInFlight) {
    return connectInFlight
  }

  console.log(`[mongo] connecting… (context=${context}, attempt=${consecutiveFailures + 1})`)

  connectInFlight = (async () => {
    try {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: serverSelectionTimeoutMs(),
        maxPoolSize: maxMongoPoolSize(),
      })
      consecutiveFailures = 0
      console.log('[mongo] mongoose.connect() succeeded — database ready')
    } catch (err) {
      consecutiveFailures += 1
      console.error('[mongo] connection attempt failed:', err?.message || err)
      console.error('[mongo] full error:', err)
      scheduleReconnect(`connect() failed (${context})`)
    } finally {
      connectInFlight = null
    }
  })()

  return connectInFlight
}

function attachConnectionListeners() {
  mongoose.connection.on('connecting', () => {
    console.log('[mongo] status: connecting (driver)')
  })

  mongoose.connection.on('connected', () => {
    hasBeenConnected = true
    consecutiveFailures = 0
    console.log('[mongo] status: connected (driver)')
  })

  mongoose.connection.on('open', () => {
    console.log('[mongo] status: open — operations can run')
  })

  mongoose.connection.on('disconnected', () => {
    const rs = mongoose.connection.readyState
    console.error('[mongo] status: disconnected', {
      readyState: rs,
      label: READY_LABELS[rs] ?? rs,
      hadConnectedBefore: hasBeenConnected,
    })
    if (!mongoUri) {
      return
    }
    if (!hasBeenConnected) {
      console.log(
        '[mongo] disconnect event before first successful connect — reconnect is handled by connect() retry, not this handler.',
      )
      return
    }
    if (reconnectTimer || connectInFlight) {
      return
    }
    consecutiveFailures += 1
    scheduleReconnect('disconnected')
  })

  mongoose.connection.on('error', (err) => {
    console.error('[mongo] status: connection error (driver):', err?.message || err)
    console.error('[mongo] connection error detail:', err)
  })

  mongoose.connection.on('close', () => {
    console.error('[mongo] status: connection closed')
  })
}

let listenersAttached = false

/**
 * Start long-lived MongoDB connectivity for the given URI.
 * Safe to call once at process startup. Does not throw; logs all outcomes.
 */
export function initMongoConnection(uri) {
  mongoUri = String(uri ?? '').trim()
  if (!mongoUri) {
    console.error('[mongo] MONGODB_URI is not set — mongoose-backed routes will return errors until configured.')
    return
  }

  if (!listenersAttached) {
    listenersAttached = true
    attachConnectionListeners()
  }

  console.log('[mongo] initializing — first connection attempt')
  void runConnect('initial')
}

export function isMongoConnected() {
  return mongoose.connection.readyState === 1
}

/**
 * Wait until mongoose reports connected, or timeout. Call after `initMongoConnection(uri)`.
 * Returns false if URI missing or timeout (server may still start; routes guard on `isMongoConnected`).
 */
export async function waitForMongoReady(timeoutMs = 90_000) {
  if (!mongoUri) {
    console.warn('[mongo] waitForMongoReady: no MONGODB_URI — skipping wait')
    return false
  }
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (mongoose.connection.readyState === 1) {
      return true
    }
    await runConnect('wait-for-ready')
    if (mongoose.connection.readyState === 1) {
      return true
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  console.error('[mongo] waitForMongoReady: timed out before connected')
  return false
}

/**
 * Snapshot for logs and route guards (readyState matches mongoose: 0–3).
 */
export function getMongoConnectionState() {
  const rs = mongoose.connection.readyState
  return {
    connected: rs === 1,
    readyState: rs,
    label: READY_LABELS[rs] ?? `unknown(${rs})`,
    hasBeenConnected,
    consecutiveFailures,
  }
}
