# Repository Guidelines

## Project Structure & Module Organization

This is a `vp`-driven workspace monorepo. The shared Convex backend lives in `convex/` and is the only Convex source of truth. The frontend apps live in `apps/parking/` and `apps/caravans/`; each has its own `src/`, `public/`, `vite.config.ts`, and `wrangler.jsonc`.

Use `apps/*/src/routes/` for TanStack Router routes, `apps/*/src/components/` for React components, `apps/*/src/lib/` for utilities, and `apps/*/src/integrations/convex/` for Convex providers. Update generated files such as `convex/_generated/*` and `apps/*/src/routeTree.gen.ts` through tooling, not by hand.

## Build, Test, and Development Commands

Run commands from the repository root with `vp`.

- `vp run parking:dev` / `vp run caravans:dev`: start a Vite app on port 3000.
- `vp run parking:build` / `vp run caravans:build`: build one app.
- `vp run build`: build both apps.
- From `apps/parking/` or `apps/caravans/`, `vp run test`: run Vitest for that app.
- `vp run convex:dev`: start the shared Convex dev backend.
- `vp run convex:codegen`: refresh Convex generated types/API.
- `vp run parking:deploy` / `vp run caravans:deploy`: build and deploy with Wrangler.

Run Convex commands only from the root. Do not add separate `convex/` folders inside apps.

## Coding Style & Naming Conventions

Use TypeScript, React, and ESM. Follow the existing two-space indentation style. Name components in `PascalCase`, hooks as `useSomething`, and utilities in `camelCase`. Prefer the `#/*` app import alias for app-local imports. Keep shared backend logic in `convex/`.

## Testing Guidelines

Vitest is configured per app. Place tests near the code they cover using `*.test.ts` or `*.test.tsx`. Focus on `src/lib/`, route behavior, and Convex-facing boundaries. Run the relevant workspace test before opening a PR, and run `vp run build` when changes affect shared types, routing, or deployment.

## Commit & Pull Request Guidelines

The current history uses concise, imperative commit subjects, for example `Create shared Smokinya monorepo`. Keep commits focused and describe the user-visible change.

Pull requests should include a short summary, tests run, linked issue or context when available, and screenshots for UI changes. Mention environment or deployment changes, especially Convex schema updates, Wrangler config changes, or new secrets.

## Security & Configuration Tips

Use `.env.example` files as the source for required variable names. Keep secrets in local `.env.local` files or deployment secret stores; never commit real credentials. For Cloudflare changes, update the matching app's `wrangler.jsonc` and regenerate types with the app workspace `cf-typegen` script when bindings change.
