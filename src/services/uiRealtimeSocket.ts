import { io, type Socket } from 'socket.io-client'
import { RESOLVED_API_ORIGIN } from '../config/api'
import { API_BASE } from './apiBase'

export type UiUpdatedPayload = {
  page?: string
  section?: string
  source?: string
  timestamp?: string
}

let socket: Socket | null = null
let disableRealtimeUntil = 0
let connectErrorCount = 0
let warnedRealtimeDisabled = false

const REALTIME_DISABLE_MS = 5 * 60 * 1000
const REALTIME_MAX_CONNECT_ERRORS = 4
const RECONNECT_ATTEMPTS_BEFORE_DISABLE = 5

function shouldDisableRealtime(): boolean {
  return disableRealtimeUntil > Date.now()
}

function markRealtimeDisabled(reason: string) {
  disableRealtimeUntil = Date.now() + REALTIME_DISABLE_MS
  connectErrorCount = 0
  if (!warnedRealtimeDisabled) {
    warnedRealtimeDisabled = true
    console.warn(`[realtime] socket disabled temporarily (${reason}); using polling fallback`)
  }
  if (socket) {
    try {
      socket.removeAllListeners()
      socket.disconnect()
    } catch {
      /* ignore */
    }
    socket = null
  }
}

function getSocket(): Socket {
  if (shouldDisableRealtime()) {
    throw new Error('realtime_temporarily_disabled')
  }
  if (!socket) {
    socket = io(String(RESOLVED_API_ORIGIN || API_BASE || window.location.origin).replace(/\/+$/, ''), {
      path: '/socket.io',
      transports: ['polling'],
      upgrade: false,
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: RECONNECT_ATTEMPTS_BEFORE_DISABLE,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    })
    socket.on('connect', () => {
      connectErrorCount = 0
      warnedRealtimeDisabled = false
      console.info('[realtime] socket connected', socket?.id)
    })
    socket.on('disconnect', (reason: string) => {
      console.warn('[realtime] socket disconnected', reason)
    })
    socket.io.on('reconnect_attempt', (attempt: number) => {
      console.info('[realtime] socket reconnect attempt', attempt)
    })
    socket.io.on('reconnect', (attempt: number) => {
      console.info('[realtime] socket reconnected', attempt)
    })
    socket.on('connect_error', (error: Error) => {
      connectErrorCount += 1
      const msg = String(error?.message || error || '')
      if (connectErrorCount >= REALTIME_MAX_CONNECT_ERRORS) {
        markRealtimeDisabled(msg || 'connect_error')
        return
      }
      console.warn('[realtime] socket connect error', msg)
    })
    socket.io.on('reconnect_failed', () => {
      markRealtimeDisabled('reconnect_failed')
    })
  }
  return socket
}

export function subscribeUiUpdated(handler: (payload: UiUpdatedPayload) => void): () => void {
  let s: Socket
  try {
    s = getSocket()
  } catch {
    return () => {}
  }
  const wrapped = (payload: UiUpdatedPayload) => {
    handler(payload ?? {})
  }
  s.on('ui_updated', wrapped)
  s.on('cms:update', wrapped)
  return () => {
    s.off('ui_updated', wrapped)
    s.off('cms:update', wrapped)
  }
}

