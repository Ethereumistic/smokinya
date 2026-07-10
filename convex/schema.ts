import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
import { authTables } from '@convex-dev/auth/server'

const bookingStatus = v.union(v.literal('pending'), v.literal('approved'), v.literal('rejected'), v.literal('cancelled'), v.literal('blocked'))

export default defineSchema({
  ...authTables,
  parkingConfigs: defineTable({
    key: v.string(),
    status: v.union(v.literal('draft'), v.literal('published')),
    version: v.number(),
    config: v.any(),
    updatedBy: v.optional(v.string()),
    updatedAt: v.number(),
    publishedAt: v.optional(v.number()),
  }).index('by_key_status', ['key', 'status']).index('by_status_version', ['status', 'version']),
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
  }).index('by_user', ['userId']).index('by_email', ['email']),
  caravans: defineTable({
    slug: v.string(), name: v.string(), colorName: v.string(), theme: v.union(v.literal('blue'), v.literal('yellow')), accentClass: v.string(),
    description: v.optional(v.string()), capacity: v.optional(v.number()), amenities: v.optional(v.array(v.string())), photos: v.optional(v.array(v.string())), heroImage: v.optional(v.string()),
    active: v.boolean(), sortOrder: v.number(), createdAt: v.number(), updatedAt: v.number(),
  }).index('by_slug', ['slug']).index('by_active_sort', ['active', 'sortOrder']),
  caravanBookings: defineTable({
    caravanId: v.id('caravans'), userId: v.optional(v.id('users')), status: bookingStatus,
    arrivalDate: v.string(), departureDate: v.string(), arrivalTime: v.optional(v.string()), departureTime: v.optional(v.string()),
    guestName: v.string(), guestEmail: v.string(), guestPhone: v.optional(v.string()), guestCount: v.optional(v.number()), customerNotes: v.optional(v.string()), adminNotes: v.optional(v.string()),
    approvedBy: v.optional(v.id('users')), approvedAt: v.optional(v.number()), rejectedBy: v.optional(v.id('users')), rejectedAt: v.optional(v.number()), cancelledBy: v.optional(v.id('users')), cancelledAt: v.optional(v.number()), lastEditedBy: v.optional(v.id('users')),
    createdAt: v.number(), updatedAt: v.number(),
  }).index('by_caravan_arrival', ['caravanId', 'arrivalDate']).index('by_caravan_status_arrival', ['caravanId', 'status', 'arrivalDate']).index('by_user_created', ['userId', 'createdAt']).index('by_status_created', ['status', 'createdAt']),
  caravanSettings: defineTable({ key: v.string(), value: v.any(), updatedBy: v.optional(v.id('users')), updatedAt: v.number() }).index('by_key', ['key']),
  vipReservations: defineTable({
    plate: v.string(),
    phone: v.optional(v.string()),
    name: v.optional(v.string()),
    arrivalDate: v.string(),
    departureDate: v.string(),
    price: v.number(),
    color: v.string(),
    emoji: v.string(),
    paymentStatus: v.optional(v.union(v.literal('paid'), v.literal('unpaid'))),
    parkingStatus: v.optional(v.union(v.literal('in'), v.literal('out'))),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index('by_arrival', ['arrivalDate']),
})
