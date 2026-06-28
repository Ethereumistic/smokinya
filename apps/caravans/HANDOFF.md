# HANDOFF.md — Build Handoff for Caravan Website

You are taking over a new project in:

```txt
/Websites/caravans
```

Read first:

1. `PARKING.md`
2. `CARAVANS.md`
3. This file

## Mission

Build `https://caravans.echoray.io` as a separate Cloudflare Workers app/repo, sharing the same Convex Cloud database/auth deployment as `https://parking.echoray.io`.

Do **not** create a new Convex project/database.

## Non-negotiable constraints

- Same stack style as parking: TanStack Start, React, TanStack Router, Convex, Cloudflare Workers.
- UI must use **shadcn/ui** and **Tailwind CSS**.
- shadcn `calendar.tsx` is required for booking date selection/availability.
- App is not public. `/` must require authentication before displaying or fetching caravan/calendar/booking data.
- Signup must collect:
  - name required
  - email required
  - password required
  - phone optional
- Root route `/` is the main authenticated booking app.
- User must choose Blue/Stich or Yellow/Abigail using a switch/toggle on `/`.
- Visual identity must be dark and separated by caravan color:
  - Blue/Stich: `blue-500`
  - Yellow/Abigail: `yellow-600`
- User booking request immediately reserves the interval from other normal users while pending.
- Admin must be able to edit/extend/shrink booking intervals and change status.
- Admin date edits must validate overlap server-side.
- Responsive design is required for phone/tablet/desktop.
- Add image/gallery components with placeholder/stock images until real caravan images are provided.

## Existing parking project summary

Parking project folder:

```txt
/Websites/parking
```

Existing stack:

- TanStack Start
- React 19
- TanStack Router
- Tailwind CSS v4
- Convex
- `@convex-dev/auth` password auth
- Cloudflare Workers via Wrangler

Existing Convex files:

```txt
convex/schema.ts
convex/auth.ts
convex/parking.ts
convex/caravans.ts
```

Existing shared schema includes:

- Convex auth tables
- `parkingConfigs`
- caravan profile, caravan, booking, and settings tables

WebRTC video signaling is handled by the parking app's Cloudflare Durable Object, not Convex.

## Repo setup

In `/Websites/smokinya`:

```bash
git init
git remote add origin <REMOTE_URL_FOR_MONOREPO>
```

If empty, scaffold or copy/adapt the parking project. Keep package versions close to parking.

Expected structure:

```txt
package.json
vite.config.ts
wrangler.jsonc
tsconfig.json
tsr.config.json
components.json
src/routes/__root.tsx
src/routes/index.tsx
src/routes/admin.tsx
src/styles.css
src/components/...
src/components/ui/calendar.tsx
src/integrations/convex/provider.tsx
convex/schema.ts
convex/auth.ts
convex/caravans.ts
```

## Cloudflare Workers

`wrangler.jsonc` should use Worker name `caravans`:

```jsonc
{
  "name": "caravans",
  "compatibility_date": "2025-09-02",
  "compatibility_flags": ["nodejs_compat"],
  "main": "@tanstack/react-start/server-entry",
  "observability": { "enabled": true },
  "upload_source_maps": true
}
```

Deploy:

```bash
npm run build
npx wrangler deploy
```

Attach custom domain:

```txt
caravans.echoray.io
```

## Environment

Use same Convex deployment as parking:

```txt
VITE_CONVEX_URL=<same as parking>
CONVEX_DEPLOYMENT=<same as parking>
```

Existing Convex envs may include:

```txt
ADMIN_EMAIL_ALLOWLIST
VIDEO_PAYSTATION_EMAILS
VIDEO_OPERATOR_EMAILS
```

Add or support:

```txt
CARAVAN_ADMIN_EMAILS
CARAVAN_MANAGER_EMAILS
```

## Auth implementation details

The root route `/` must gate everything:

- If unauthenticated: render only signin/signup UI.
- Do not call `listCaravans`, `listAvailability`, or booking queries until authenticated.
- If authenticated: render the caravan booking interface.

Signup must store/handle optional phone. Recommended approach:

- Use Convex Auth password provider for email/password/name.
- Store phone in `userProfiles` linked by `userId`.
- Provide `updateMyProfilePhone` or complete profile mutation after signup if needed.

Keep backward compatibility with parking's `auth.me`. If expanding it, keep `isAdmin` or update parking code.

Recommended returned shape:

```ts
{
  id,
  email,
  name,
  phone,
  isAdmin,
  permissions: {
    parkingAdmin: boolean,
    videoPaystation: boolean,
    videoOperator: boolean,
    caravanAdmin: boolean,
    caravanManager: boolean,
  }
}
```

## Convex schema work

Add caravan tables to shared schema. See `CARAVANS.md` for exact definitions.

Minimum v1:

- `userProfiles`
- `caravans`
- `caravanBookings`

Optional:

- `caravanSettings`

Important: preserve existing auth/parking/video tables.

## Required Convex functions

Create `convex/caravans.ts`.

Authenticated user functions:

- `listCaravans`
- `getCaravanBySlug`
- `listAvailability`
- `createBookingRequest`
- `getMyBookings`
- `getBooking`
- `updateMyProfilePhone`

Admin functions:

- `adminListBookings`
- `adminApproveBooking`
- `adminRejectBooking`
- `adminCancelBooking`
- `adminUpdateBooking`
- `adminCreateBlockedInterval`
- `adminUpdateCaravan`
- `adminUpsertSettings`
- `adminSeedCaravans`

Every function returning caravan/calendar/booking data must require authentication. Admin functions require caravan admin/manager permission.

## Permission helpers

Implement server-side helpers:

```ts
async function requireAuthenticated(ctx) {}
async function requireCaravanAdmin(ctx) {}
async function requireCaravanManager(ctx) {}
```

Do not rely only on frontend route checks.

Suggested initial permission source:

- `CARAVAN_ADMIN_EMAILS` for admin
- `CARAVAN_MANAGER_EMAILS` for manager
- optional `userProfiles.permissions` for long-term role management

## Booking rules

Normal user creation:

- User chooses caravan and interval.
- Server checks overlap for same caravan.
- Blocking statuses for normal users:

```ts
['pending', 'approved', 'blocked']
```

- If no overlap, create booking with status `pending`.
- Pending bookings must prevent other normal users from booking same interval.

Overlap condition:

```ts
existing.arrivalDate < requested.departureDate &&
requested.arrivalDate < existing.departureDate
```

Admin editing:

- Admin can change status.
- Admin can extend/shrink interval.
- Admin can edit customer fields/notes.
- Server must re-check overlap when interval/caravan/status changes.
- Admin should not accidentally create overlap with another pending/approved/blocked interval.

## Seed data

Seed two caravans:

```txt
Stich   / stich   / Blue   / blue   / blue-500
Abigail / abigail / Yellow / yellow / yellow-600
```

Add placeholder image URLs initially. Owner will replace them with real images later.

## Frontend requirements

### `/`

Unauthenticated:

- Auth card with signin/signup toggle.
- Signup fields: name, email, password, phone optional.

Authenticated:

- Dark theme shell.
- Prominent blue/yellow caravan switch.
- Selected caravan hero.
- Responsive mesmerizing gallery with stock/placeholder images.
- shadcn Calendar date range booking component.
- Unavailable/reserved dates visibly marked.
- Booking form.
- My bookings/status list.

### `/admin`

- Auth required.
- Caravan admin/manager required.
- Table/list of all bookings.
- Filters by caravan/status.
- Calendar overview if practical.
- Edit booking dialog/sheet.
- Approve/reject/cancel buttons.
- Change interval/status/admin notes.
- Manual blocked interval creation.

## shadcn/ui components to use

At minimum:

- `button`
- `card`
- `calendar`
- `input`
- `textarea`
- `badge`
- `table`
- `select`
- `dialog` or `sheet`
- `tabs`, `toggle-group`, or `switch` for caravan selection

Custom components to create:

```txt
CaravanSwitch
CaravanHero
CaravanGallery
BookingCalendar
BookingForm
MyBookings
AdminBookingTable
AdminBookingEditor
```

## Design requirements

- Dark background similar to parking.
- Glassy rounded panels.
- Premium seaside/caravan feel.
- Color theme changes based on selected caravan.
- Blue/Stich uses `blue-500`.
- Yellow/Abigail uses `yellow-600`.
- Fully responsive.
- Images/galleries should make the site feel fresh and cool.

## Safety checklist

Before deploy verify:

- [ ] Same Convex URL/deployment as parking.
- [ ] No new Convex DB/project.
- [ ] `/` does not fetch caravan data before auth.
- [ ] Signup supports name/email/password/optional phone.
- [ ] shadcn calendar is used.
- [ ] Pending bookings block normal users.
- [ ] Admin can edit/extend/shrink booking intervals.
- [ ] Admin edits validate overlap server-side.
- [ ] Normal user cannot see other users' private details.
- [ ] Caravan functions cannot access parking/video data unnecessarily.
- [ ] Parking/video functions preserved.
- [ ] Worker name `caravans`.
- [ ] Domain `caravans.echoray.io`.
- [ ] Responsive on mobile/tablet/desktop.

## Suggested build order

1. Scaffold/copy parking stack into `/Websites/caravans`.
2. Configure shadcn/ui and Tailwind.
3. Configure Wrangler Worker name `caravans`.
4. Connect same Convex deployment env.
5. Extend schema with `userProfiles`, `caravans`, `caravanBookings`.
6. Implement auth/profile support for optional phone.
7. Implement permission helpers.
8. Implement `convex/caravans.ts`.
9. Seed Stich and Abigail.
10. Build authenticated `/` flow.
11. Build image/gallery components.
12. Build admin dashboard and booking editor.
13. Test overlap, pending reservation, permissions.
14. Deploy to Cloudflare Workers.
