# PARKING.md — Parking Smokinya Website

## Production site

- Public domain: `https://parking.echoray.io`
- Current project folder: `/Websites/parking`
- Main purpose: public seaside parking price calculator plus private live video intercom between paystation and operators.

## Technology stack

- Framework: TanStack Start / React 19
- Router: TanStack Router file-based routes in `src/routes`
- Styling: Tailwind CSS v4 plus local UI components
- Backend/database/auth: Convex Cloud with `@convex-dev/auth`
- Deployment: Cloudflare Workers via Wrangler
- Package manager: npm

Important scripts:

```bash
npm run dev
npm run build
npm run deploy
npm run generate-routes
```

## Main routes

### `/`

Public calculator for Parking Smokinya.

Features:

- Bulgarian-language customer-facing calculator.
- Supports two pricing modes:
  - regular short parking
  - subscription/longer stay parking
- Uses date range calendar and arrival/departure times.
- Reads published parking configuration from Convex.
- Falls back to local fallback config if Convex data is still loading.
- Supports copyable URL search parameters for sharing calculator state.

Relevant files:

- `src/routes/index.tsx`
- `src/lib/parkingCalc.ts`
- `src/lib/parkingConfig.ts`
- `convex/parking.ts`
- `convex/schema.ts`

### `/admin`

Private pricing configuration admin.

Features:

- Password auth through Convex Auth.
- Allows allowlisted admins to create/edit/save/publish parking pricing JSON.
- Published config powers the public calculator.
- Draft config allows editing before publication.

Security:

- `convex/auth.ts` exposes `auth.me` and computes `isAdmin` from `ADMIN_EMAIL_ALLOWLIST`.
- `convex/parking.ts` has server-side `requireAdmin()` checks.
- Admin route frontend also checks `me.isAdmin`, but backend checks are the real protection.

Relevant environment variables:

- `ADMIN_EMAIL_ALLOWLIST`
- `VITE_CONVEX_URL`
- `CONVEX_DEPLOYMENT`

### `/video`

Private P2P video/audio intercom.

Use case:

- A Windows browser is open at the physical parking paystation.
- The paystation PC has USB camera, microphone, and AUX speakers.
- The paystation account joins `/video` as role `paystation`.
- Operators join `/video` from phone/PC as role `operator`.
- Operators can see/hear/talk to parking customers live.

Implementation:

- WebRTC peer connection in browser.
- Cloudflare Durable Object WebSocket room is used only for signaling:
  - offer
  - answer
  - ICE candidate
  - presence
  - bye
- Convex is not the media server; audio/video flows P2P through WebRTC.
- Convex does not store WebRTC signaling data.
- STUN server currently uses `stun:stun.l.google.com:19302`.

Role control:

- Paystation/operator roles are assigned by email allowlists.
- Frontend reads:
  - `VITE_PAYSTATION_EMAILS`
  - `VITE_OPERATOR_EMAILS`
Relevant files:

- `apps/parking/src/routes/video.tsx`
- `apps/parking/src/worker.ts`
- `apps/parking/wrangler.jsonc`

## Current Convex schema

Defined in `convex/schema.ts`.

Existing application-specific tables:

```ts
parkingConfigs
```

Plus auth tables from:

```ts
...authTables
```

### `parkingConfigs`

Stores versioned draft/published calculator config.

Important fields:

- `key`
- `status`: `draft` or `published`
- `version`
- `config`
- `updatedBy`
- `updatedAt`
- `publishedAt`

## Authentication model

The project uses Convex Auth password provider.

Current `auth.me` returns:

```ts
{
  id,
  email,
  name,
  isAdmin
}
```

`isAdmin` is based on whether the user's email is inside `ADMIN_EMAIL_ALLOWLIST`.

## Security notes for future work

The parking app and new caravan app may share the same Convex project/database/auth, but each backend function must enforce its own authorization server-side.

Do not rely only on frontend route hiding.

Parking-specific functions should continue requiring parking/admin permissions. Video functions should continue requiring video permissions. Caravan functions must not reuse overly broad parking admin checks unless that is intentionally desired.
