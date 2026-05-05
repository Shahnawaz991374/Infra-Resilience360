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

function getSocket(): Socket {
  if (!socket) {
    socket = io(String(RESOLVED_API_ORIGIN || API_BASE || window.location.origin).replace(/\/+$/, ''), {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    })
    socket.on('connect', () => {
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
      console.error('[realtime] socket connect error', error?.message || error)
    })
  }
  return socket
}

export function subscribeUiUpdated(handler: (payload: UiUpdatedPayload) => void): () => void {
  const s = getSocket()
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

