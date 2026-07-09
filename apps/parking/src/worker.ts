import app from '@tanstack/react-start/server-entry'
import { DurableObject } from 'cloudflare:workers'

type Env = {
  VIDEO_SIGNAL_ROOM: DurableObjectNamespace<VideoSignalRoom>
  CCTV_GATEWAY_URL?: string
}

type SignalRole = 'operator' | 'paystation'

type SignalMessage = {
  type: 'hello' | 'offer' | 'answer' | 'candidate' | 'presence' | 'bye' | 'ping' | 'pong'
  from?: string
  to?: SignalRole
  role?: SignalRole
  payload?: unknown
}

const roles = new Set<SignalRole>(['operator', 'paystation'])
const PRESENCE_TTL_MS = 35_000

function isRole(value: string | null): value is SignalRole {
  return value === 'operator' || value === 'paystation'
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

async function proxyCctvWebRtc(request: Request, env: Env, requestUrl: URL) {
  if (request.method !== 'POST') return json({ error: 'Expected POST' }, 405)

  const src = requestUrl.searchParams.get('src')
  const gatewayUrl = env.CCTV_GATEWAY_URL
  if (!src) return json({ error: 'Missing stream src' }, 400)
  if (!gatewayUrl) return json({ error: 'CCTV_GATEWAY_URL is required.' }, 500)

  const target = new URL('/api/webrtc', gatewayUrl)
  target.searchParams.set('src', src)

  const response = await fetch(target, {
    method: 'POST',
    headers: { 'content-type': 'application/sdp' },
    body: await request.text(),
  })

  return new Response(response.body, {
    status: response.status,
    headers: {
      'cache-control': 'no-store',
      'content-type': response.headers.get('content-type') || 'application/sdp',
    },
  })
}

export class VideoSignalRoom extends DurableObject<Env> {
  async fetch(request: Request) {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return json({ error: 'Expected WebSocket upgrade' }, 426)
    }

    const url = new URL(request.url)
    const role = url.searchParams.get('role')
    const peerId = url.searchParams.get('peerId') || crypto.randomUUID()

    if (!isRole(role)) {
      return json({ error: 'Invalid video role' }, 400)
    }

    const pair = new WebSocketPair()
    const [client, server] = Object.values(pair)
    this.ctx.acceptWebSocket(server, [role, peerId])

    server.serializeAttachment({ role, peerId, lastSeen: Date.now() })
    server.send(JSON.stringify({
      type: 'hello',
      role,
      peerId,
      peers: this.connectedRoles(),
      at: Date.now(),
    }))
    this.broadcastPresence()

    return new Response(null, { status: 101, webSocket: client })
  }

  async webSocketMessage(ws: WebSocket, message: ArrayBuffer | string) {
    const attachment = ws.deserializeAttachment() as { role?: SignalRole; peerId?: string; lastSeen?: number } | undefined
    const role = attachment?.role
    const peerId = attachment?.peerId

    if (!role || !peerId || typeof message !== 'string') return

    let parsed: SignalMessage
    try {
      parsed = JSON.parse(message) as SignalMessage
    } catch {
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid JSON' }))
      return
    }

    ws.serializeAttachment({ role, peerId, lastSeen: Date.now() })

    if (parsed.type === 'ping') {
      ws.send(JSON.stringify({ type: 'pong', peers: this.connectedRoles(), at: Date.now() }))
      return
    }

    if (parsed.type === 'presence') {
      this.broadcastPresence()
      return
    }

    const outgoing = JSON.stringify({
      ...parsed,
      from: peerId,
      role,
      at: Date.now(),
    })
    const target = parsed.to && roles.has(parsed.to) ? parsed.to : this.oppositeRole(role)

    for (const peer of this.ctx.getWebSockets(target)) {
      if (peer !== ws) peer.send(outgoing)
    }
  }

  async webSocketClose() {
    this.broadcastPresence()
  }

  async webSocketError() {
    this.broadcastPresence()
  }

  private oppositeRole(role: SignalRole): SignalRole {
    return role === 'operator' ? 'paystation' : 'operator'
  }

  private connectedRoles() {
    const fresh = (role: SignalRole) => this.ctx.getWebSockets(role).some((ws) => {
      const attachment = ws.deserializeAttachment() as { lastSeen?: number } | undefined
      return Date.now() - (attachment?.lastSeen ?? 0) <= PRESENCE_TTL_MS
    })

    return {
      operator: fresh('operator'),
      paystation: fresh('paystation'),
    }
  }

  private broadcastPresence() {
    const message = JSON.stringify({
      type: 'presence',
      peers: this.connectedRoles(),
      at: Date.now(),
    })

    for (const ws of this.ctx.getWebSockets()) {
      ws.send(message)
    }
  }
}

export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url)

    if (url.pathname === '/video-signal') {
      const roomId = url.searchParams.get('room') || 'parking-paystation'
      const stub = env.VIDEO_SIGNAL_ROOM.getByName(roomId)
      return stub.fetch(request)
    }

    if (url.pathname === '/api/cctv/webrtc') {
      return proxyCctvWebRtc(request, env, url)
    }

    return app.fetch(request)
  },
}
