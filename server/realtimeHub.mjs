import { Server } from 'socket.io'

let io = null

export function initRealtimeHub(httpServer) {
  io = new Server(httpServer, {
    path: '/socket.io',
    cors: {
      origin: true,
      credentials: true,
    },
  })

  io.on('connection', (socket) => {
    console.info('[realtime] client connected', socket.id)
    socket.on('disconnect', (reason) => {
      console.info('[realtime] client disconnected', socket.id, reason)
    })
  })

  return io
}

export function emitUiUpdated(meta = {}) {
  if (!io) return
  const page = String(meta.page || '').trim() || 'global'
  const section = String(meta.section || '').trim() || page || 'global'
  const payload = {
    page,
    section,
    source: typeof meta.source === 'string' ? meta.source : 'admin-save',
    timestamp: new Date().toISOString(),
  }
  if (!payload.timestamp || !payload.section) return
  io.emit('ui_updated', payload)
  /** Alias for CMS clients: same payload, explicit name. */
  io.emit('cms:update', payload)
}

