import { convexAuth, getAuthUserId } from '@convex-dev/auth/server'
import { Password } from '@convex-dev/auth/providers/Password'
import { query } from './_generated/server'

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({ providers: [Password] })

function emails(name: string) { return (process.env[name] ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean) }
function has(email: string, name: string) { const list = emails(name); return list.length > 0 && list.includes(email) }

export const me = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    if (!userId) return null
    const user = await ctx.db.get(userId)
    if (!user) return null
    const email = (user.email ?? '').toLowerCase()
    const profile = await ctx.db.query('userProfiles').withIndex('by_user', (q) => q.eq('userId', userId)).unique()
    const permissions = {
      parkingAdmin: (profile?.permissions.parkingAdmin ?? false) || has(email, 'ADMIN_EMAIL_ALLOWLIST'),
      videoPaystation: (profile?.permissions.videoPaystation ?? false) || has(email, 'VIDEO_PAYSTATION_EMAILS'),
      videoOperator: (profile?.permissions.videoOperator ?? false) || has(email, 'VIDEO_OPERATOR_EMAILS'),
      caravanAdmin: (profile?.permissions.caravanAdmin ?? false) || has(email, 'CARAVAN_ADMIN_EMAILS'),
      caravanManager: (profile?.permissions.caravanManager ?? false) || has(email, 'CARAVAN_MANAGER_EMAILS'),
    }
    return { id: userId, email: user.email ?? null, name: user.name ?? profile?.displayName ?? null, phone: profile?.phone ?? null, isAdmin: permissions.parkingAdmin, permissions }
  },
})
