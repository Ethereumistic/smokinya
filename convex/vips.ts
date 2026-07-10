import { getAuthUserId } from '@convex-dev/auth/server'
import { mutation, query } from './_generated/server'
import { v } from 'convex/values'

async function requireAdmin(ctx: any) {
  const userId = await getAuthUserId(ctx)
  if (!userId) throw new Error('Not authenticated')
  const user = await ctx.db.get(userId)
  const email = (user?.email ?? '').toLowerCase()
  const allowlist = (process.env.ADMIN_EMAIL_ALLOWLIST ?? '').split(',').map((item: string) => item.trim().toLowerCase()).filter(Boolean)
  if (!email || !allowlist.includes(email)) throw new Error('Unauthorized')
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx)
    return await ctx.db.query('vipReservations').collect()
  },
})

export const create = mutation({
  args: {
    plate: v.string(), phone: v.optional(v.string()), name: v.optional(v.string()),
    arrivalDate: v.string(), departureDate: v.string(), price: v.number(), color: v.string(), emoji: v.string(),
    paymentStatus: v.optional(v.union(v.literal('paid'), v.literal('unpaid'))), parkingStatus: v.optional(v.union(v.literal('in'), v.literal('out'))),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    const plate = args.plate.trim().toUpperCase()
    if (!plate) throw new Error('Number plate is required')
    if (args.departureDate < args.arrivalDate) throw new Error('Departure must be after arrival')
    const now = Date.now()
    return await ctx.db.insert('vipReservations', {
      ...args, plate, phone: args.phone?.trim() || undefined, name: args.name?.trim() || undefined, paymentStatus: args.paymentStatus ?? 'unpaid', parkingStatus: args.parkingStatus ?? 'out', createdAt: now, updatedAt: now,
    })
  },
})

export const update = mutation({
  args: {
    id: v.id('vipReservations'), plate: v.string(), phone: v.optional(v.string()), name: v.optional(v.string()),
    arrivalDate: v.string(), departureDate: v.string(), price: v.number(), color: v.string(), emoji: v.string(),
    paymentStatus: v.optional(v.union(v.literal('paid'), v.literal('unpaid'))), parkingStatus: v.optional(v.union(v.literal('in'), v.literal('out'))),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    const plate = args.plate.trim().toUpperCase()
    if (!plate) throw new Error('Number plate is required')
    if (args.departureDate < args.arrivalDate) throw new Error('Departure must be after arrival')
    const { id, ...values } = args
    await ctx.db.patch(id, { ...values, plate, phone: args.phone?.trim() || undefined, name: args.name?.trim() || undefined, updatedAt: Date.now() })
  },
})

export const setStatus = mutation({
  args: { id: v.id('vipReservations'), paymentStatus: v.optional(v.union(v.literal('paid'), v.literal('unpaid'))), parkingStatus: v.optional(v.union(v.literal('in'), v.literal('out'))) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    const { id, ...status } = args
    await ctx.db.patch(id, { ...status, updatedAt: Date.now() })
  },
})

export const remove = mutation({
  args: { id: v.id('vipReservations') },
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    await ctx.db.delete(args.id)
  },
})
