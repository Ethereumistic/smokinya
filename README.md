# Smokinya Monorepo

This repository contains the shared Convex backend and the two frontend apps that use it.

## Structure

```txt
convex/          Shared Convex backend. This is the only Convex source of truth.
apps/parking/   Parking calculator and video intercom app.
apps/caravans/  Caravan booking app.
```

## Important Convex Rule

Run Convex commands only from the repository root:

```bash
npm run convex:dev
npm run convex:deploy
npm run convex:codegen
```

Do not create or run separate `convex/` folders inside the apps. Both apps import the generated API from `../../../../convex/_generated/api`.

## App Commands

```bash
npm run parking:dev
npm run parking:build
npm run parking:deploy

npm run caravans:dev
npm run caravans:build
npm run caravans:deploy
```

## Video Signaling

The parking video route uses a Cloudflare Durable Object WebSocket relay at `/video-signal`.
WebRTC offers, answers, ICE candidates, and presence are not stored in Convex.
