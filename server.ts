import type { ServerWebSocket } from 'bun'
import { isPoint, normalizeName, type Snapshot } from './src/protocol'

const maxConnections = 64
const loginTimeoutMs = 10_000
const maxMessagesPerSecond = 20

const defaultOrigins = [5173, 4173].flatMap((port) =>
  ['localhost', '127.0.0.1', '[::1]'].map((host) => `http://${host}:${port}`),
)

function parseOrigins(value: string | undefined): string[] {
  if (value === undefined) return defaultOrigins
  return value.split(',').map((item) => {
    const origin = item.trim()
    const url = URL.parse(origin)
    if (!url || !['http:', 'https:'].includes(url.protocol) || url.origin !== origin) {
      throw new Error(
        'ALLOWED_ORIGINS must contain exact HTTP(S) origins with no path or trailing slash',
      )
    }
    return origin
  })
}

function parsePort(value: string | undefined): number {
  if (value === undefined) return 4000
  if (!/^\d{1,5}$/.test(value) || Number(value) > 65_535) {
    throw new Error('PORT must be an integer between 0 and 65535')
  }
  return Number(value)
}

type PeerData = {
  username?: string
  closing?: boolean
  loginTimer?: ReturnType<typeof setTimeout>
  counterStarted?: number
  counter?: number
}

type Peer = ServerWebSocket<PeerData>

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

export function startPokerServer({
  port = 4000,
  origins = defaultOrigins,
}: { port?: number; origins?: string[] } = {}) {
  const allowedOrigins = new Set(origins)
  const participants = new Map<string, Peer>()
  const selections = new Map<string, number>()

  function close(peer: Peer, code: number, reason: string) {
    // Ignore any frames already in flight while the close handshake completes.
    if (peer.data.closing) return
    peer.data.closing = true
    peer.close(code, reason)
  }

  function broadcast(message: Snapshot) {
    const payload = JSON.stringify(message)
    for (const participant of participants.values()) {
      if (participant.data.closing) continue
      if (participant.send(payload) <= 0) close(participant, 1013, 'Connection too slow')
    }
  }

  function broadcastUsers() {
    broadcast({ type: 'active-users', data: [...participants.keys()] })
  }

  function broadcastSelections() {
    broadcast({
      type: 'update-selections',
      data: Array.from(selections, ([username, value]) => ({ username, value })),
    })
  }

  return Bun.serve<PeerData>({
    hostname: '127.0.0.1',
    port,
    fetch(request, server) {
      if (new URL(request.url).pathname !== '/ws') {
        return new Response('Not found', { status: 404 })
      }
      if (request.method !== 'GET' || request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
        return new Response('WebSocket upgrade required', { status: 426 })
      }
      const origin = request.headers.get('origin')
      if (origin === null || !allowedOrigins.has(origin)) {
        return new Response('Origin not allowed', { status: 403 })
      }
      if (server.pendingWebSockets >= maxConnections) {
        return new Response('Room is at capacity', { status: 503 })
      }
      if (server.upgrade(request, { data: {} })) return
      return new Response('Invalid WebSocket upgrade', { status: 400 })
    },
    websocket: {
      maxPayloadLength: 2 * 1024,
      backpressureLimit: 128 * 1024,
      closeOnBackpressureLimit: true,
      perMessageDeflate: false,
      idleTimeout: 60,
      sendPings: true,
      open(peer) {
        peer.data.loginTimer = setTimeout(() => close(peer, 1013, 'Login timed out'), loginTimeoutMs)
        peer.data.loginTimer.unref()
      },
      message(peer, raw) {
        if (peer.data.closing) return
        const now = performance.now()
        const session = peer.data
        if (session.counterStarted === undefined || now - session.counterStarted >= 1_000) {
          session.counterStarted = now
          session.counter = 1
        } else {
          session.counter = (session.counter ?? 0) + 1
          if (session.counter > maxMessagesPerSecond) {
            close(peer, 1013, 'Too many messages')
            return
          }
        }

        let message: Record<string, unknown> | undefined
        if (typeof raw === 'string') {
          try {
            message = record(JSON.parse(raw))
          } catch {
            // Invalid protocol messages are rejected without terminating the process.
          }
        }
        if (!message) {
          close(peer, 4400, 'Invalid message')
          return
        }

        const payload = record(message.data)
        if (session.username === undefined) {
          const username = message.type === 'login' ? normalizeName(payload?.username) : null
          if (!username) {
            close(peer, 4400, 'Invalid login')
            return
          }
          if (participants.has(username)) {
            close(peer, 4409, 'Name is in use')
            return
          }
          clearTimeout(session.loginTimer)
          session.username = username
          participants.set(username, peer)
          broadcastUsers()
          broadcastSelections()
          return
        }

        switch (message.type) {
          case 'select-number':
            if (!isPoint(payload?.value)) {
              close(peer, 4400, 'Invalid estimate')
              return
            }
            selections.set(session.username, payload.value)
            broadcastSelections()
            return
          case 'clear-selections':
            selections.clear()
            broadcastSelections()
            return
          case 'logout':
            close(peer, 1000, 'Left room')
            return
          default:
            close(peer, 4400, 'Invalid message')
        }
      },
      close(peer) {
        const { loginTimer, username } = peer.data
        clearTimeout(loginTimer)
        if (username === undefined || participants.get(username) !== peer) return
        participants.delete(username)
        selections.delete(username)
        broadcastUsers()
        broadcastSelections()
      },
    },
  })
}

if (import.meta.main) {
  const server = startPokerServer({
    port: parsePort(process.env.PORT),
    origins: parseOrigins(process.env.ALLOWED_ORIGINS),
  })
  console.log(`Pon WebSocket server listening on ${server.url}`)
}
