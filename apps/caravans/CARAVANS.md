# CARAVANS.md — Caravan Rental Website Specification

## Hard requirements

- Production domain: `https://caravans.echoray.io`
- Separate frontend/repo from parking, but same business.
- Reuse the same Convex Cloud database/deployment/auth as `parking.echoray.io`.
- Do **not** create a new Convex project/database.
- Framework/design stack must match parking:
  - TanStack Start
  - React
  - TanStack Router
  - Tailwind CSS
  - shadcn/ui components
  - Convex + `@convex-dev/auth`
  - Cloudflare Workers
- UI must use shadcn/ui and Tailwind CSS.
- `calendar.tsx` from shadcn/ui is a key component and must be used for booking date selection/availability display.
- The app is **not public**. Users must authenticate before accessing/fetching booking/calendar data on `/`.
- Default theme is dark, visually related to parking.
- Caravan accent colors:
  - Stich / Blue caravan: `blue-500`
  - Abigail / Yellow caravan: `yellow-600`
- Blue/yellow visual separation must be present everywhere: switch, calendar accents, cards, gallery, booking status/admin panels.

## Business context

There are two caravans rented at the seaside:

1. `Stich` — blue caravan, default accent `blue-500`
2. `Abigail` — yellow caravan, default accent `yellow-600`

The website is for a small trusted group, roughly 15–20 friends/users. They authenticate, choose a caravan, see availability, and request a booking interval.

The booking method is first-comes-first-served:

- When a user books an interval, it becomes reserved immediately enough that other normal users cannot book that same interval.
- Admin later reviews the booking, calls/messages the user if needed, adjusts dates if needed, and changes status.
- Example: user books blue caravan from July 1 to July 5. Admin decides blue caravan cannot be rented for only those first 5 days and asks user to extend to July 10. User agrees. Admin must be able to edit the booking interval from July 1–5 to July 1–10 and update status/notes.

## Authentication flow

Authentication is required before the user sees or fetches data on `/`.

Unauthenticated user entering `caravans.echoray.io` should see only an auth screen.

Signup fields:

- name: required
- email: required
- password: required
- phone: optional

Signin fields:

- email
- password

After auth, route `/` loads the actual booking interface.

Important:

- Do not fetch availability/bookings/caravan details for unauthenticated users.
- Backend Convex functions that return caravan/calendar/booking data must call `requireAuthenticated(ctx)` unless explicitly admin-only.
- Normal users can see availability/bookable ranges, but not private data of other users.
- Admins can see all bookings and customer contact info.

## Main user flow on `/`

The root route `/` is the main app, not a generic public landing page.

Authenticated normal user flow:

1. User opens `https://caravans.echoray.io`.
2. If not authenticated, user signs in or signs up.
3. After auth, user stays on `/` and sees the booking app.
4. At the top/hero area, user chooses caravan using a prominent switch/toggle:
   - Blue / Stich
   - Yellow / Abigail
5. Entire page color accent changes based on selected caravan:
   - Blue: `blue-500`
   - Yellow: `yellow-600`
6. User sees image gallery and selected caravan details.
7. User sees shadcn Calendar with unavailable/reserved dates visually marked.
8. User selects arrival/departure range.
9. User submits booking request.
10. If interval is available, booking is created as reserved/pending so other users cannot take the same interval.
11. User sees their booking status and can review their own bookings.

## Admin flow

Admin route: `/admin`

Admin must be authenticated and have caravan admin/manager permission.

Admin capabilities:

- View all bookings by caravan.
- Filter by caravan: Blue/Stich or Yellow/Abigail.
- Filter by status.
- See calendar overview with reserved/approved/blocked intervals.
- Approve a booking.
- Reject a booking.
- Cancel a booking.
- Change booking status.
- Edit/extend/shrink booking interval.
- Edit guest/customer fields if needed.
- Add admin notes.
- Create manual blocked intervals.
- Edit caravan details, photos, descriptions, amenities.

Critical admin edit requirement:

Admin must be able to modify dates after a booking is created. Any edit must re-run overlap validation server-side.

Example admin mutation:

```ts
adminUpdateBooking({
  bookingId,
  arrivalDate,
  departureDate,
  status,
  adminNotes,
})
```

## Routes

### `/`

Authenticated booking app.

If unauthenticated:

- Show auth/signin/signup screen only.
- Do not fetch calendar/booking data.

If authenticated:

- Display blue/yellow caravan switch.
- Display selected caravan hero/card.
- Display mesmerizing image/gallery component.
- Display shadcn Calendar for date range selection and unavailable dates.
- Display booking form.
- Display user's own current bookings/statuses.

### `/admin`

Authenticated caravan admin dashboard.

### Optional routes

These are allowed if helpful, but `/` remains the main booking flow:

- `/my-bookings`
- `/booking/$bookingId`
- `/gallery`

Avoid making public `/caravans` pages for v1 unless they still require auth.

## Booking statuses

Use this finite set:

```ts
'pending' | 'approved' | 'rejected' | 'cancelled' | 'blocked'
```

Meaning:

- `pending`: user requested/reserved interval, admin has not finalized yet
- `approved`: confirmed reservation
- `rejected`: admin declined request
- `cancelled`: booking cancelled after creation
- `blocked`: admin-created unavailable interval

Important first-comes-first-served rule:

For normal users, these statuses should block new booking requests:

```ts
['pending', 'approved', 'blocked']
```

This means when a friend submits a booking request, other friends cannot book that same interval while admin is deciding.

Admin can override/edit if needed, but admin edits must still show warnings and should prevent accidental overlap with other active reservations unless explicitly designed as an override.

## Date/time model

Use interval semantics:

- `arrivalDate`: `YYYY-MM-DD`
- `departureDate`: `YYYY-MM-DD`
- optional `arrivalTime`: e.g. `14:00`
- optional `departureTime`: e.g. `11:00`

Overlap rule:

```ts
existing.arrivalDate < requested.departureDate &&
requested.arrivalDate < existing.departureDate
```

This treats departure day as checkout day and allows one booking to depart the same day another arrives.

## Proposed Convex schema additions

Add these to the existing shared Convex schema while preserving parking/video/auth tables.

### `userProfiles`

Recommended for phone and permissions.

```ts
userProfiles: defineTable({
  userId: v.id('users'),
  email: v.string(),
  displayName: v.optional(v.string()),
  phone: v.optional(v.string()),
  permissions: v.object({
    parkingAdmin: v.optional(v.boolean()),
    videoPaystation: v.optional(v.boolean()),
    videoOperator: v.optional(v.boolean()),
    caravanAdmin: v.optional(v.boolean()),
    caravanManager: v.optional(v.boolean()),
  }),
  createdAt: v.number(),
  updatedAt: v.number(),
})
  .index('by_user', ['userId'])
  .index('by_email', ['email'])
```

### `caravans`

```ts
caravans: defineTable({
  slug: v.string(),
  name: v.string(),
  colorName: v.string(),
  theme: v.union(v.literal('blue'), v.literal('yellow')),
  accentClass: v.string(), // e.g. 'blue-500' or 'yellow-600'
  description: v.optional(v.string()),
  capacity: v.optional(v.number()),
  amenities: v.optional(v.array(v.string())),
  photos: v.optional(v.array(v.string())),
  heroImage: v.optional(v.string()),
  active: v.boolean(),
  sortOrder: v.number(),
  createdAt: v.number(),
  updatedAt: v.number(),
})
  .index('by_slug', ['slug'])
  .index('by_active_sort', ['active', 'sortOrder'])
```

Seed rows:

- `stich`, `Stich`, `Blue`, `blue`, `blue-500`
- `abigail`, `Abigail`, `Yellow`, `yellow`, `yellow-600`

### `caravanBookings`

```ts
caravanBookings: defineTable({
  caravanId: v.id('caravans'),
  userId: v.id('users'),
  status: v.union(
    v.literal('pending'),
    v.literal('approved'),
    v.literal('rejected'),
    v.literal('cancelled'),
    v.literal('blocked'),
  ),
  arrivalDate: v.string(),
  departureDate: v.string(),
  arrivalTime: v.optional(v.string()),
  departureTime: v.optional(v.string()),
  guestName: v.string(),
  guestEmail: v.string(),
  guestPhone: v.optional(v.string()),
  guestCount: v.optional(v.number()),
  customerNotes: v.optional(v.string()),
  adminNotes: v.optional(v.string()),
  approvedBy: v.optional(v.id('users')),
  approvedAt: v.optional(v.number()),
  rejectedBy: v.optional(v.id('users')),
  rejectedAt: v.optional(v.number()),
  cancelledBy: v.optional(v.id('users')),
  cancelledAt: v.optional(v.number()),
  lastEditedBy: v.optional(v.id('users')),
  createdAt: v.number(),
  updatedAt: v.number(),
})
  .index('by_caravan_arrival', ['caravanId', 'arrivalDate'])
  .index('by_caravan_status_arrival', ['caravanId', 'status', 'arrivalDate'])
  .index('by_user_created', ['userId', 'createdAt'])
  .index('by_status_created', ['status', 'createdAt'])
```

### `caravanSettings`

Optional.

```ts
caravanSettings: defineTable({
  key: v.string(),
  value: v.any(),
  updatedBy: v.optional(v.id('users')),
  updatedAt: v.number(),
})
  .index('by_key', ['key'])
```

## Required Convex functions

Create/maintain `convex/caravans.ts`.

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

All functions returning caravan/calendar/booking data require authentication. Admin functions require caravan admin/manager permission.

## UI/component requirements

Use shadcn/ui components wherever applicable:

- Calendar: required for booking range selection
- Button
- Card
- Tabs or Toggle Group/Switch for Blue/Yellow selection
- Dialog/Sheet for booking review or admin edits
- Input
- Textarea
- Badge
- Table for admin bookings
- Select for status/filter controls

Required custom components:

- `CaravanSwitch`: blue/yellow switch at `/`
- `CaravanHero`: selected caravan hero with accent color
- `CaravanGallery`: responsive mesmerizing image gallery
- `BookingCalendar`: wraps shadcn `Calendar`
- `BookingForm`
- `MyBookings`
- `AdminBookingTable`
- `AdminBookingEditor`

Images:

- Must support real caravan images added later.
- Use stock/placeholder images initially.
- Gallery must be responsive on phone/tablet/desktop.
- Use visually rich seaside/caravan imagery.

## Permission system

Because parking and caravans share one Convex database, permission segregation is critical.

Recommended permission names:

- `parkingAdmin`
- `videoPaystation`
- `videoOperator`
- `caravanAdmin`
- `caravanManager`

Rules:

- Caravan functions must not expose parking config or video signals.
- Parking/video functions must not expose caravan bookings.
- Normal authenticated caravan users can only see their own booking details plus general unavailable date ranges.
- Admins can see all customer contact data.
- All real authorization lives in Convex functions, not frontend only.

## Design direction

Dark, polished, seaside, premium-but-friendly.

Required:

- dark background like parking
- glassy cards/panels
- strong rounded corners
- responsive on all media devices
- mobile-first
- blue/yellow theme separation everywhere
- shadcn/ui + Tailwind CSS

Accent details:

- Stich: `blue-500`, blue gradients, cool sea highlights
- Abigail: `yellow-600`, amber gradients, sunny highlights

## Deployment target

Cloudflare Workers separate Worker:

```txt
caravans
```

Custom domain:

```txt
caravans.echoray.io
```

Env:

```txt
VITE_CONVEX_URL=<same as parking>
CONVEX_DEPLOYMENT=<same as parking>
```

## Non-goals for first version

- No online payments unless requested later.
- No new Convex database.
- No unauthenticated public availability/calendar access.
- No automatic final approval without admin review.
