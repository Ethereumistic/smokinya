import { createFileRoute } from '@tanstack/react-router'
import { Mic, MicOff, RotateCw, X } from 'lucide-react'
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
const roomId = 'parking-paystation'

function streamName(channel: number, quality: StreamQuality) {
  return `smokinya_ch${channel}_${quality}`
}

function CctvAdmin() {
  const [quality, setQuality] = useState<StreamQuality>('sub')
  const [reloadKey, setReloadKey] = useState(Date.now())
  const [focusedChannel, setFocusedChannel] = useState<number | null>(null)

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

        <div className="grid gap-2 bg-black p-2 lg:grid-cols-2">
          {visibleChannels.map((channel) => (
            <CameraTile
              key={`${channel}-${quality}-${reloadKey}`}
              channel={channel}
              quality={quality}
              reloadKey={reloadKey}
              onFocus={() => setFocusedChannel(channel)}
            />
          ))}
          <OperatorIntercomTile />
        </div>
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
          <div className="h-full overflow-hidden rounded-xl bg-black" onDoubleClick={() => setFocusedChannel(null)}>
            <Go2RtcVideo
              stream={streamName(focusedChannel, quality)}
              reloadKey={reloadKey}
              className="h-full w-full bg-black object-contain"
            />
          </div>
        </div>
      )}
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
      className="group relative block aspect-video overflow-hidden rounded-lg bg-black outline-none ring-1 ring-white/10 transition hover:ring-emerald-300/50 focus-visible:ring-2 focus-visible:ring-emerald-300"
      onDoubleClick={onFocus}
      onClick={(event) => {
        if (event.detail === 2) onFocus()
      }}
      aria-label={`Camera ${channel}. Double-click to enlarge.`}
    >
      <Go2RtcVideo
        stream={streamName(channel, quality)}
        reloadKey={reloadKey}
        className="h-full w-full bg-black object-cover"
      />
      <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/55 px-2 py-1 text-xs font-bold text-white opacity-0 transition group-hover:opacity-100">
        Camera {channel}
      </span>
    </button>
  )
}

function Go2RtcVideo({ stream, reloadKey, className }: { stream: string; reloadKey: number; className: string }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    const pc = new RTCPeerConnection()

    async function connect() {
      try {
        setError('')
        pc.addTransceiver('video', { direction: 'recvonly' })
        pc.ontrack = (event) => {
          if (!videoRef.current || cancelled) return
          videoRef.current.srcObject = event.streams[0]
          void videoRef.current.play().catch(() => undefined)
        }

        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        await new Promise<void>((resolve) => {
          if (pc.iceGatheringState === 'complete') {
            resolve()
            return
          }
          pc.onicegatheringstatechange = () => {
            if (pc.iceGatheringState === 'complete') resolve()
          }
        })

        const response = await fetch(`/api/cctv/webrtc?src=${encodeURIComponent(stream)}`, {
          method: 'POST',
          headers: { 'content-type': 'application/sdp' },
          body: pc.localDescription?.sdp ?? offer.sdp,
        })

        if (!response.ok) throw new Error(`Stream ${stream} failed: ${response.status}`)
        const answer = await response.text()
        await pc.setRemoteDescription({ type: 'answer', sdp: answer })
      } catch (err: any) {
        if (!cancelled) setError(err.message ?? 'Stream failed')
      }
    }

    void connect()

    return () => {
      cancelled = true
      pc.close()
      if (videoRef.current) videoRef.current.srcObject = null
    }
  }, [stream, reloadKey])

  return (
    <div className="relative h-full w-full">
      <video ref={videoRef} autoPlay playsInline muted className={className} />
      {error && (
        <div className="absolute inset-0 grid place-items-center bg-black px-4 text-center text-xs font-semibold text-red-100">
          {error}
        </div>
      )}
    </div>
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

  useEffect(() => () => {
    send('bye', { callId: currentCallId.current })
    signalSocket.current?.close()
    pc.current?.close()
    localStream.current?.getTracks().forEach((track) => track.stop())
  }, [])

  return (
    <article className="relative aspect-video overflow-hidden rounded-lg bg-black ring-1 ring-white/10">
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
          <Button size="sm" variant={micMuted ? 'outline' : 'default'} onClick={toggleMic}>
            {micMuted ? <MicOff className="mr-2 size-4" /> : <Mic className="mr-2 size-4" />}
            {micMuted ? 'Unmute' : 'Mute'}
          </Button>
        )}
      </div>
    </article>
  )
}
