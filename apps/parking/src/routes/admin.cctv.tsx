import { createFileRoute } from '@tanstack/react-router'
import { Camera, ExternalLink, Maximize2, Radio, RotateCw, ServerCrash } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '../components/ui/button'

export const Route = createFileRoute('/admin/cctv')({
  component: CctvAdmin,
})

const cameraChannels = [1, 2, 3, 4, 5, 6, 7, 8]
const gatewayBase = (import.meta.env.VITE_CCTV_GATEWAY_URL || 'http://localhost:1984').replace(/\/$/, '')

type GatewayStatus = 'checking' | 'online' | 'offline'
type StreamQuality = 'main' | 'sub'

function CctvAdmin() {
  const [channel, setChannel] = useState(1)
  const [quality, setQuality] = useState<StreamQuality>('main')
  const [reloadKey, setReloadKey] = useState(Date.now())
  const [gatewayStatus, setGatewayStatus] = useState<GatewayStatus>('checking')
  const streamName = `smokinya_ch${channel}_${quality}`
  const playerUrl = useMemo(() => {
    const url = new URL(`${gatewayBase}/webrtc.html`)
    url.searchParams.set('src', streamName)
    url.searchParams.set('media', 'video')
    return url.toString()
  }, [streamName])

  useEffect(() => {
    setGatewayStatus('checking')
    const timeout = window.setTimeout(() => setGatewayStatus('offline'), 5000)

    return () => window.clearTimeout(timeout)
  }, [streamName, reloadKey])

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl shadow-black/30">
        <div className="flex flex-col gap-4 border-b border-white/10 bg-white/[.04] p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-xl bg-emerald-400/15 text-emerald-300">
              <Camera className="size-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/45">CCTV live feed</p>
              <h1 className="text-2xl font-black">Camera {channel}</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-white/10 bg-black/25 p-1">
              {cameraChannels.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`grid size-9 place-items-center rounded-lg text-sm font-bold transition ${
                    item === channel ? 'bg-emerald-400 text-zinc-950' : 'text-white/55 hover:bg-white/10 hover:text-white'
                  }`}
                  onClick={() => {
                    setChannel(item)
                    setReloadKey(Date.now())
                  }}
                  aria-label={`Show CCTV camera ${item}`}
                >
                  {item}
                </button>
              ))}
            </div>

            <div className="flex rounded-xl border border-white/10 bg-black/25 p-1">
              {(['main', 'sub'] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`h-9 rounded-lg px-3 text-sm font-bold capitalize transition ${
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
              aria-label="Reconnect CCTV stream"
              title="Reconnect CCTV stream"
            >
              <RotateCw className="size-4" />
            </Button>
            <Button variant="outline" size="icon" asChild title="Open stream in gateway">
              <a href={playerUrl} target="_blank" rel="noreferrer" aria-label="Open stream in gateway">
                <ExternalLink className="size-4" />
              </a>
            </Button>
          </div>
        </div>

        <div className="relative aspect-video min-h-72 bg-black">
          {gatewayStatus === 'offline' && (
            <div className="absolute left-4 top-4 z-10 flex max-w-md items-center gap-3 rounded-xl border border-red-300/20 bg-black/80 p-3 text-sm text-white shadow-2xl">
              <ServerCrash className="size-5 shrink-0 text-red-300" />
              <span>Gateway health check failed. The embedded player may still connect if go2rtc allows iframe access.</span>
            </div>
          )}
          <iframe
            key={`${streamName}-${reloadKey}`}
            title={`Live CCTV camera ${channel}`}
            src={playerUrl}
            className="h-full w-full border-0"
            allow="autoplay; fullscreen; picture-in-picture"
            referrerPolicy="no-referrer"
            onLoad={() => setGatewayStatus('online')}
          />
        </div>

        <div className="flex flex-col gap-2 border-t border-white/10 bg-white/[.03] p-4 text-sm text-white/55 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2">
              <Radio className={`size-4 ${gatewayStatus === 'online' ? 'text-emerald-300' : 'text-white/35'}`} />
              {gatewayStatus === 'online' ? 'Gateway online' : gatewayStatus === 'checking' ? 'Checking gateway' : 'Gateway offline'}
            </span>
            <span className="inline-flex items-center gap-2">
              <Maximize2 className="size-4 text-white/35" />
              {quality === 'main' ? 'Main stream' : 'Sub stream'}
            </span>
          </div>
          <span className="break-all font-mono text-xs text-white/35">{streamName}</span>
        </div>
      </section>
    </div>
  )
}
