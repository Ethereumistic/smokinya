import { createFileRoute } from '@tanstack/react-router'
import { Camera, ExternalLink, Maximize2, Radio, RotateCw, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '../components/ui/button'

export const Route = createFileRoute('/admin/cctv')({
  component: CctvAdmin,
})

const visibleChannels = [1, 2, 3, 4, 5]
const gatewayBase = (import.meta.env.VITE_CCTV_GATEWAY_URL || 'http://localhost:1984').replace(/\/$/, '')

type StreamQuality = 'main' | 'sub'

function playerUrl(channel: number, quality: StreamQuality, reloadKey: number) {
  const url = new URL(`${gatewayBase}/webrtc.html`)
  url.searchParams.set('src', `smokinya_ch${channel}_${quality}`)
  url.searchParams.set('media', 'video')
  url.searchParams.set('t', String(reloadKey))
  return url.toString()
}

function CctvAdmin() {
  const [quality, setQuality] = useState<StreamQuality>('sub')
  const [reloadKey, setReloadKey] = useState(Date.now())
  const [focusedChannel, setFocusedChannel] = useState<number | null>(null)
  const focusedUrl = useMemo(
    () => focusedChannel ? playerUrl(focusedChannel, quality, reloadKey) : '',
    [focusedChannel, quality, reloadKey],
  )

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setFocusedChannel(null)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl shadow-black/30">
        <div className="flex flex-col gap-4 border-b border-white/10 bg-white/[.04] p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-xl bg-emerald-400/15 text-emerald-300">
              <Camera className="size-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/45">CCTV live wall</p>
              <h1 className="text-2xl font-black">Parking cameras</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-white/10 bg-black/25 p-1">
              {(['sub', 'main'] as const).map((item) => (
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
              aria-label="Reconnect CCTV streams"
              title="Reconnect CCTV streams"
            >
              <RotateCw className="size-4" />
            </Button>
          </div>
        </div>

        <div className="grid gap-3 bg-black p-3 lg:grid-cols-2">
          {visibleChannels.map((channel) => (
            <CameraTile
              key={`${channel}-${quality}-${reloadKey}`}
              channel={channel}
              quality={quality}
              reloadKey={reloadKey}
              onFocus={() => setFocusedChannel(channel)}
            />
          ))}
        </div>

        <div className="flex flex-col gap-2 border-t border-white/10 bg-white/[.03] p-4 text-sm text-white/55 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2">
              <Radio className="size-4 text-emerald-300" />
              {visibleChannels.length} live streams
            </span>
            <span className="inline-flex items-center gap-2">
              <Maximize2 className="size-4 text-white/35" />
              Double-click a camera to enlarge
            </span>
          </div>
          <span className="break-all font-mono text-xs text-white/35">{gatewayBase}</span>
        </div>
      </section>

      {focusedChannel && (
        <div
          className="fixed inset-0 z-50 bg-black/95 p-3 backdrop-blur-sm md:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Camera ${focusedChannel} fullscreen view`}
          onDoubleClick={() => setFocusedChannel(null)}
        >
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/45">Focused camera</p>
              <h2 className="text-2xl font-black">Camera {focusedChannel}</h2>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" asChild title="Open stream in gateway">
                <a href={focusedUrl} target="_blank" rel="noreferrer" aria-label="Open stream in gateway">
                  <ExternalLink className="size-4" />
                </a>
              </Button>
              <Button variant="outline" size="icon" onClick={() => setFocusedChannel(null)} aria-label="Close focused camera">
                <X className="size-4" />
              </Button>
            </div>
          </div>
          <div className="h-[calc(100vh-6.5rem)] overflow-hidden rounded-xl border border-white/10 bg-black">
            <iframe
              key={`focused-${focusedChannel}-${quality}-${reloadKey}`}
              title={`Focused live CCTV camera ${focusedChannel}`}
              src={focusedUrl}
              className="h-full w-full border-0"
              allow="autoplay; fullscreen; picture-in-picture"
              referrerPolicy="no-referrer"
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
  const src = playerUrl(channel, quality, reloadKey)

  return (
    <article
      className="group overflow-hidden rounded-xl border border-white/10 bg-zinc-950"
      onDoubleClick={onFocus}
    >
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[.04] px-3 py-2">
        <div>
          <h2 className="text-sm font-bold">Camera {channel}</h2>
          <p className="text-xs uppercase tracking-wider text-white/35">{quality} stream</p>
        </div>
        <Button variant="ghost" size="icon" onClick={onFocus} aria-label={`Enlarge camera ${channel}`}>
          <Maximize2 className="size-4" />
        </Button>
      </div>
      <div className="aspect-video bg-black">
        <iframe
          title={`Live CCTV camera ${channel}`}
          src={src}
          className="h-full w-full border-0"
          allow="autoplay; fullscreen; picture-in-picture"
          referrerPolicy="no-referrer"
        />
      </div>
    </article>
  )
}
