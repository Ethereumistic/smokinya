import { createFileRoute, Link } from '@tanstack/react-router'
import { Authenticated, Unauthenticated, useQuery } from 'convex/react'
import { api } from '../../../../convex/_generated/api'
import { Card, CardContent, CardHeader, CardTitle } from '#/components/ui/card'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'

export const Route = createFileRoute('/profile')({ component: Profile })

function Profile() { return <main className="mx-auto max-w-5xl p-4 sm:p-6"><Unauthenticated><Card><CardContent className="p-6">Please sign in on the home page.</CardContent></Card></Unauthenticated><Authenticated><ProfilePanel /></Authenticated></main> }
function ProfilePanel() { const me = useQuery((api as any).auth.me); const rows = useQuery((api as any).caravans.getMyBookings); if (!me) return <p>Loading…</p>; return <div className="space-y-5"><div className="flex items-center justify-between"><div><p className="text-xs uppercase tracking-[.24em] text-white/40">Account</p><h1 className="text-4xl font-black">Your profile</h1></div><Button asChild variant="outline"><Link to="/">Book caravan</Link></Button></div><Card><CardHeader><CardTitle>Contact information</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2"><Info label="Name" value={me.name || '—'} /><Info label="Email" value={me.email || '—'} /><Info label="Phone" value={me.phone || 'Not set'} /></CardContent></Card><Card><CardHeader><CardTitle>Your bookings</CardTitle></CardHeader><CardContent className="grid gap-2">{rows?.map((b: any) => <div key={b._id} className="rounded-2xl border border-white/10 bg-black/25 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><b>{b.arrivalDate} → {b.departureDate}</b><Badge>{b.status}</Badge></div>{b.customerNotes && <p className="mt-2 text-sm text-white/55">{b.customerNotes}</p>}</div>)}{rows && !rows.length && <p className="text-white/50">No bookings yet.</p>}</CardContent></Card></div> }
function Info({ label, value }: any) { return <div className="rounded-2xl bg-white/5 p-4"><p className="text-xs uppercase tracking-widest text-white/35">{label}</p><p className="mt-1 font-bold">{value}</p></div> }
