# Caravans Echoray

Private caravan booking app for `caravans.echoray.io`.

Stack: TanStack Start, React, TanStack Router, Tailwind CSS, shadcn-style UI components, Convex Auth/DB, Cloudflare Workers.

## Development

```bash
npm install
npm run dev
```

## Convex

This app must use the same Convex deployment as `parking.echoray.io`.
Do not create a separate Convex project/database.

Required env:

```bash
CONVEX_DEPLOYMENT=
VITE_CONVEX_URL=
CARAVAN_ADMIN_EMAILS=
CARAVAN_MANAGER_EMAILS=
```

Seed the two caravans from `/admin` after signing in with an allowlisted admin/manager.

## Build and deploy

```bash
npm run build
npx wrangler deploy
```

Worker name: `caravans`.
