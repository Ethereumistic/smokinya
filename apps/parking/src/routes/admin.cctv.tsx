import { createFileRoute } from '@tanstack/react-router'
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Mic, MicOff, RotateCw, Unplug, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Button } from '../components/ui/button'

export const Route = createFileRoute('/admin/cctv')({
  component: CctvAdmin,
})

type StreamQuality = 'main' | 'sub'
type Role = 'paystation' | 'operator'
type SignalType = 'offer' | 'answer' | 'candidate' | 'presence' | 'bye' | 'ping'
type SignalMessage = {
  type: SignalType | 'hello' | 'error' | 'pong'
  from?: string
  peers?: Partial<Record<Role, boolean>>
  payload?: any
  message?: string
}

const visibleChannels = [1, 4, 2, 3, 5]
const initialTileOrder = [...visibleChannels.map((channel) => `camera-${channel}`), 'intercom']
const roomId = 'parking-paystation'
const gatewayBase = (import.meta.env.VITE_CCTV_GATEWAY_URL || 'https://cctv.echoray.io').replace(/\/$/, '')

function streamName(channel: number, quality: StreamQuality) {
  return `smokinya_ch${channel}_${quality}`
}

function playerUrl(channel: number, quality: StreamQuality, reloadKey: number) {
  const url = new URL(`${gatewayBase}/webrtc.html`)
  url.searchParams.set('src', streamName(channel, quality))
  url.searchParams.set('media', 'video')
  url.searchParams.set('t', String(reloadKey))
  return url.toString()
}

function CctvAdmin() {
  const [quality, setQuality] = useState<StreamQuality>('sub')
  const [reloadKey, setReloadKey] = useState(Date.now())
  const [focusedChannel, setFocusedChannel] = useState<number | null>(null)
  const [tileOrder, setTileOrder] = useState(initialTileOrder)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    setTileOrder((tiles) => arrayMove(tiles, tiles.indexOf(String(active.id)), tiles.indexOf(String(over.id))))
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setFocusedChannel(null)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className="space-y-3">
      <section className="overflow-hidden rounded-xl border border-white/10 bg-black">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-zinc-950 p-3">
          <div className="flex rounded-lg border border-white/10 bg-black/40 p-1">
            {(['sub', 'main'] as const).map((item) => (
              <button
                key={item}
                type="button"
                className={`h-9 rounded-md px-3 text-sm font-bold capitalize transition ${
                  item === quality ? 'bg-white text-zinc-950' : 'text-white/55 hover:bg-white/10 hover:text-white'
                }`}
                onClick={() => {
                  setQuality(item)
                  setReloadKey(Date.now())
                }}
              >
                {item}
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setReloadKey(Date.now())}
            aria-label="Reconnect CCTV streams"
            title="Reconnect CCTV streams"
          >
            <RotateCw className="size-4" />
          </Button>
        </div>

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={tileOrder} strategy={rectSortingStrategy}>
            <div className="grid gap-2 bg-black p-2 lg:grid-cols-2">
              {tileOrder.map((tileId) => (
                <SortableCctvTile key={tileId} id={tileId}>
                  {tileId === 'intercom' ? (
                    <OperatorIntercomTile />
                  ) : (
                    <CameraTile
                      channel={Number(tileId.replace('camera-', ''))}
                      quality={quality}
                      reloadKey={reloadKey}
                      onFocus={() => setFocusedChannel(Number(tileId.replace('camera-', '')))}
                    />
                  )}
                </SortableCctvTile>
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </section>

      {focusedChannel && (
        <div
          className="fixed inset-0 z-50 bg-black/95 p-3 backdrop-blur-sm md:p-5"
          role="dialog"
          aria-modal="true"
          aria-label={`Camera ${focusedChannel} fullscreen view`}
        >
          <button
            type="button"
            className="absolute right-4 top-4 z-10 grid size-10 place-items-center rounded-lg border border-white/10 bg-black/70 text-white hover:bg-white/10"
            onClick={() => setFocusedChannel(null)}
            aria-label="Close focused camera"
          >
            <X className="size-5" />
          </button>
          <div className="h-full overflow-hidden bg-black" onDoubleClick={() => setFocusedChannel(null)}>
            <iframe
              key={`focused-${focusedChannel}-${quality}-${reloadKey}`}
              title={`Focused live CCTV camera ${focusedChannel}`}
              src={playerUrl(focusedChannel, quality, reloadKey)}
              className="h-full w-[calc(100%+18px)] max-w-none border-0"
              allow="autoplay; fullscreen; picture-in-picture"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      )}
    </div>
  )
}

function SortableCctvTile({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, isDragging, listeners, setNodeRef, transform, transition } = useSortable({ id })

  return (
    <div
      ref={setNodeRef}
      className={`relative w-full cursor-grab touch-none active:cursor-grabbing ${isDragging ? 'z-10 opacity-50' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
    >
      {children}
    </div>
  )
}

function CameraTile({
  channel,
  quality,
  reloadKey,
  onFocus,
}: {
  channel: number
  quality: StreamQuality
  reloadKey: number
  onFocus: () => void
}) {
  return (
    <button
      type="button"
      className="group relative block w-full aspect-video overflow-hidden bg-black outline-none ring-1 ring-white/10 transition hover:ring-emerald-300/50 focus-visible:ring-2 focus-visible:ring-emerald-300"
      onDoubleClick={onFocus}
      onClick={(event) => {
        if (event.detail === 2) onFocus()
      }}
      aria-label={`Camera ${channel}. Double-click to enlarge.`}
    >
      <iframe
        title={`Live CCTV camera ${channel}`}
        src={playerUrl(channel, quality, reloadKey)}
        className="pointer-events-none h-full w-[calc(100%+18px)] max-w-none border-0"
        allow="autoplay; fullscreen; picture-in-picture"
        referrerPolicy="no-referrer"
      />
      <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/55 px-2 py-1 text-xs font-bold text-white opacity-0 transition group-hover:opacity-100">
        Camera {channel}
      </span>
    </button>
  )
}

function OperatorIntercomTile() {
  const remoteVideo = useRef<HTMLVideoElement>(null)
  const pc = useRef<RTCPeerConnection | null>(null)
  const localStream = useRef<MediaStream | null>(null)
  const signalSocket = useRef<WebSocket | null>(null)
  const pendingCandidates = useRef<RTCIceCandidateInit[]>([])
  const currentCallId = useRef<string | null>(null)
  const peerId = useMemo(() => `operator-cctv-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`, [])
  const [started, setStarted] = useState(false)
  const [micMuted, setMicMuted] = useState(true)
  const [status, setStatus] = useState('Intercom idle')

  const send = (type: SignalType, payload: any = {}) => {
    const socket = signalSocket.current
    if (!socket || socket.readyState !== WebSocket.OPEN) return
    socket.send(JSON.stringify({ type, payload: { ...payload, role: 'operator', at: Date.now() } }))
  }

  async function connectSignaling() {
    if (signalSocket.current?.readyState === WebSocket.OPEN) return
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const url = new URL('/video-signal', `${protocol}//${window.location.host}`)
    url.searchParams.set('room', roomId)
    url.searchParams.set('role', 'operator')
    url.searchParams.set('peerId', peerId)
    const socket = new WebSocket(url)
    signalSocket.current = socket
    await new Promise<void>((resolve, reject) => {
      socket.onopen = () => {
        setStatus('Calling paystation')
        resolve()
      }
      socket.onerror = () => reject(new Error('Could not connect to intercom signaling'))
      socket.onmessage = (event) => handleSignalMessage(JSON.parse(event.data) as SignalMessage)
      socket.onclose = () => {
        if (signalSocket.current === socket) signalSocket.current = null
      }
    })
  }

  async function createConnection() {
    pc.current?.close()
    const conn = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] })
    pc.current = conn
    localStream.current?.getTracks().forEach((track) => conn.addTrack(track, localStream.current!))
    conn.addTransceiver('video', { direction: 'recvonly' })
    conn.ontrack = (event) => {
      if (!remoteVideo.current) return
      remoteVideo.current.srcObject = event.streams[0]
      void remoteVideo.current.play().catch(() => undefined)
    }
    conn.onconnectionstatechange = () => {
      if (conn.connectionState === 'connected') setStatus('Paystation connected')
      if (conn.connectionState === 'failed' || conn.connectionState === 'disconnected') setStatus('Intercom disconnected')
    }
    conn.onicecandidate = (event) => {
      if (!event.candidate || !currentCallId.current) return
      const candidate = event.candidate.toJSON()
      send('candidate', { candidate: candidate.candidate, sdpMid: candidate.sdpMid, sdpMLineIndex: candidate.sdpMLineIndex, usernameFragment: candidate.usernameFragment, callId: currentCallId.current })
    }
    return conn
  }

  async function start() {
    if (started) return
    setStarted(true)
    setStatus('Starting microphone')
    const stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: { echoCancellation: true, noiseSuppression: true } })
    stream.getAudioTracks().forEach((track) => { track.enabled = false })
    localStream.current = stream
    await connectSignaling()
    const conn = await createConnection()
    currentCallId.current = crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)
    const offer = await conn.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true })
    await conn.setLocalDescription(offer)
    send('offer', { type: offer.type, sdp: offer.sdp, callId: currentCallId.current })
  }

  function handleSignalMessage(msg: SignalMessage) {
    if (!pc.current || msg.from === peerId) return
    void (async () => {
      if (msg.type === 'answer' && msg.payload?.callId === currentCallId.current && pc.current?.signalingState === 'have-local-offer') {
        await pc.current.setRemoteDescription({ type: msg.payload.type, sdp: msg.payload.sdp })
        for (const candidate of pendingCandidates.current.splice(0)) await pc.current.addIceCandidate(new RTCIceCandidate(candidate))
      } else if (msg.type === 'candidate' && (!msg.payload?.callId || msg.payload.callId === currentCallId.current)) {
        const { callId: _callId, ...candidate } = msg.payload
        if (pc.current.remoteDescription) await pc.current.addIceCandidate(new RTCIceCandidate(candidate))
        else pendingCandidates.current.push(candidate)
      }
    })().catch((err) => setStatus(`Intercom error: ${err.message}`))
  }

  function toggleMic() {
    const next = !micMuted
    localStream.current?.getAudioTracks().forEach((track) => { track.enabled = !next })
    setMicMuted(next)
  }

  function disconnect() {
    send('bye', { callId: currentCallId.current })
    signalSocket.current?.close()
    signalSocket.current = null
    pc.current?.close()
    pc.current = null
    localStream.current?.getTracks().forEach((track) => track.stop())
    localStream.current = null
    currentCallId.current = null
    pendingCandidates.current = []
    if (remoteVideo.current) {
      remoteVideo.current.pause()
      remoteVideo.current.srcObject = null
    }
    setMicMuted(true)
    setStarted(false)
    setStatus('Intercom disconnected')
  }

  useEffect(() => () => {
    signalSocket.current?.close()
    pc.current?.close()
    localStream.current?.getTracks().forEach((track) => track.stop())
  }, [])

  return (
    <article className="relative w-full aspect-video overflow-hidden bg-black ring-1 ring-white/10">
      <video ref={remoteVideo} autoPlay playsInline className="h-full w-full bg-black object-cover" />
      {!started && (
        <div className="absolute inset-0 grid place-items-center bg-zinc-950">
          <Button onClick={() => void start().catch((err) => { setStarted(false); setStatus(err.message) })}>
            Connect intercom
          </Button>
        </div>
      )}
      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
        <span className="rounded bg-black/60 px-2 py-1 text-xs font-semibold text-white">{status}</span>
        {started && (
          <div className="flex gap-2">
            <Button size="sm" variant={micMuted ? 'outline' : 'default'} onClick={toggleMic}>
              {micMuted ? <MicOff className="mr-2 size-4" /> : <Mic className="mr-2 size-4" />}
              {micMuted ? 'Unmute' : 'Mute'}
            </Button>
            <Button size="sm" variant="destructive" onClick={disconnect}>
              <Unplug className="size-4" />
              Disconnect
            </Button>
          </div>
        )}
      </div>
    </article>
  )
}
