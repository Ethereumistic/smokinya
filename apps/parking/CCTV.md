# Parking Admin CCTV Handoff

This document describes the current `/admin/cctv` implementation in the `apps/parking` app.

## Current State

`/admin/cctv` is a live CCTV viewer for the Smokinya parking admin area.

It does not fetch JPEG snapshots anymore. It uses a local go2rtc media gateway to convert the Dahua/XVR RTSP camera feeds into browser-playable WebRTC.

The working local URLs are:

- Parking app: `http://localhost:3000/admin/cctv`
- go2rtc gateway UI/API: `http://localhost:1984`
- go2rtc WebRTC media port: `8555`

## Architecture

The browser cannot play RTSP directly, so the flow is:

```text
Dahua/XVR recorder
  RTSP on 84.54.189.126:554
    -> go2rtc local gateway
      -> WebRTC player page
        -> /admin/cctv iframe in React
```

The React app embeds go2rtc's built-in WebRTC player:

```text
http://localhost:1984/webrtc.html?src=smokinya_ch1_main&media=video
```

The stream name changes when the admin chooses another channel or quality mode.

Examples:

- `smokinya_ch1_main`
- `smokinya_ch1_sub`
- `smokinya_ch8_main`
- `smokinya_ch8_sub`

## Important Files

- `apps/parking/src/routes/admin.cctv.tsx`
  - The `/admin/cctv` React route.
  - Renders the channel selector, quality selector, reconnect button, and iframe player.
  - Uses `VITE_CCTV_GATEWAY_URL` if provided, otherwise defaults to `http://localhost:1984`.

- `apps/parking/cctv/go2rtc.example.yaml`
  - Committable example go2rtc config.
  - Contains placeholder values: `USERNAME`, `PASSWORD`, `CAMERA_HOST`.

- `apps/parking/cctv/go2rtc.local.yaml`
  - Local-only real go2rtc config with recorder credentials.
  - Ignored by git.
  - This is where the RTSP URLs are configured.

- `apps/parking/scripts/start-cctv-gateway.ps1`
  - Windows helper script.
  - Downloads go2rtc into `apps/parking/.tools/go2rtc/` if missing.
  - Starts go2rtc with `cctv/go2rtc.local.yaml`.

- `apps/parking/docker-compose.cctv.yml`
  - Docker-based go2rtc setup.
  - Uses `alexxit/go2rtc:latest`.
  - Mounts `./cctv/go2rtc.local.yaml` read-only.

- `apps/parking/.env.example`
  - Documents `VITE_CCTV_GATEWAY_URL=http://localhost:1984`.

## Commands

Run from the repository root.

Start the parking app:

```powershell
vp run parking:dev
```

Start go2rtc locally on Windows without Docker:

```powershell
vp run parking:cctv:local
```

Start go2rtc with Docker, if Docker Desktop is running:

```powershell
vp run parking:cctv
```

Stop the Docker go2rtc service:

```powershell
vp run parking:cctv:stop
```

Build the parking app:

```powershell
vp run parking:build
```

## Stream Configuration

The recorder is a Dahua/XVR device reachable by RTSP.

The RTSP pattern is:

```text
rtsp://USERNAME:PASSWORD@CAMERA_HOST:554/cam/realmonitor?channel=CHANNEL&subtype=SUBTYPE
```

Where:

- `CHANNEL` is `1` through `8`.
- `subtype=0` is the main stream.
- `subtype=1` is the sub stream.

The current recorder main and sub streams were detected as HEVC/H.265. Because browser support for HEVC is uneven, each go2rtc stream includes both:

- A direct RTSP source.
- An FFmpeg-backed browser-compatible source targeting H.264/Opus.

Example from the local config:

```yaml
streams:
  smokinya_ch1_main:
    - "rtsp://USERNAME:PASSWORD@CAMERA_HOST:554/cam/realmonitor?channel=1&subtype=0"
    - "ffmpeg:rtsp://USERNAME:PASSWORD@CAMERA_HOST:554/cam/realmonitor?channel=1&subtype=0#video=h264#audio=opus"
```

## React Route Behavior

`apps/parking/src/routes/admin.cctv.tsx` keeps three key pieces of UI state:

- `channel`: selected camera channel, `1` through `8`.
- `quality`: selected stream quality, either `main` or `sub`.
- `reloadKey`: changes when the stream should reconnect.

It builds the stream name like this:

```ts
const streamName = `smokinya_ch${channel}_${quality}`
```

It builds the player URL like this:

```ts
const url = new URL(`${gatewayBase}/webrtc.html`)
url.searchParams.set('src', streamName)
url.searchParams.set('media', 'video')
```

The iframe receives that URL:

```tsx
<iframe src={playerUrl} />
```

## Security Notes

Do not put recorder credentials in React code, public env vars, Convex, or Cloudflare Worker env vars.

Recorder credentials belong only in:

```text
apps/parking/cctv/go2rtc.local.yaml
```

That file is ignored by git.

The browser only sees the go2rtc gateway URL and stream names, not RTSP credentials.

## Recording / Storage Policy

The current implementation is live-view only.

It does not intentionally save images or video:

- No JPEG snapshot endpoint is used.
- The old Worker snapshot proxy was removed.
- No Convex writes are made for CCTV media.
- No Cloudflare R2/KV/D1 storage is used.
- No local image/video files are written by the app.
- The Docker go2rtc volume is config-only and read-only.

Do not add recording, screenshots, frame capture, or cloud upload unless explicitly requested.

## Operational Checks

Check that the parking app is listening:

```powershell
Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -eq 3000 }
```

Check that go2rtc is listening:

```powershell
Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -in 1984,8555 }
```

Check the go2rtc player route:

```powershell
curl.exe -I "http://localhost:1984/webrtc.html?src=smokinya_ch1_main&media=video"
```

Expected result:

```text
HTTP/1.1 200 OK
```

## Known Constraints

- The `/admin/cctv` page depends on go2rtc being running.
- Docker Desktop may not be running, so `vp run parking:cctv:local` is the most reliable local Windows command.
- WebRTC needs port `8555`.
- Main stream is highest quality but may require transcoding because the recorder emits HEVC/H.265.
- Sub stream is lower resolution and useful for bandwidth or quick diagnostics.

## Good Next Steps

Potential future improvements:

- Add a dedicated gateway health endpoint that does not expose stream source URLs.
- Put auth or a reverse proxy in front of go2rtc before exposing beyond localhost.
- Replace the iframe with a custom WebRTC player if tighter UI control is needed.
- Add camera display names once the physical channel mapping is confirmed.
- Add layout modes: single camera, 2x2 grid, 3x3 grid, or fullscreen.
