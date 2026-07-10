import { Link, Outlet, createFileRoute, useRouterState } from '@tanstack/react-router'
import { Authenticated, Unauthenticated, useQuery } from 'convex/react'
import { useAuthActions } from '@convex-dev/auth/react'
import { CalendarRange, Camera, FileSliders, Settings } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { AppSidebar } from '../components/app-sidebar'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '../components/ui/breadcrumb'
import { Button } from '../components/ui/button'
import { Separator } from '../components/ui/separator'
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '../components/ui/sidebar'

export const Route = createFileRoute('/admin')({ component: Admin })

function Admin() {
  return (
    <>
      <Unauthenticated>
        <main className="mx-auto min-h-[calc(100vh-8rem)] max-w-md px-4 py-8">
          <SignIn />
        </main>
      </Unauthenticated>
      <Authenticated>
        <AdminGate />
      </Authenticated>
    </>
  )
}

function SignIn() {
  const { signIn } = useAuthActions()
  const [flow, setFlow] = useState<'signIn' | 'signUp'>('signIn')
  const [error, setError] = useState('')

  return (
    <section className="mx-auto max-w-md rounded-2xl border border-white/10 bg-white/[.06] p-6 shadow-2xl shadow-black/20">
      <div className="mb-6 flex items-center gap-3">
        <div className="grid size-11 place-items-center rounded-xl bg-[var(--primary)]">
          <Settings className="size-5" />
        </div>
        <div>
          <h1 className="text-2xl font-black">Admin</h1>
          <p className="text-sm text-white/55">Manage Parking Smokinya operations.</p>
        </div>
      </div>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault()
          setError('')
          const fd = new FormData(e.currentTarget)
          fd.set('flow', flow)
          try {
            await signIn('password', fd)
          } catch (err: any) {
            setError(err.message ?? 'Sign in failed')
          }
        }}
      >
        <input className="w-full rounded-xl border border-white/10 bg-black/25 px-3 py-3 outline-none focus:border-[var(--primary)]" name="email" type="email" placeholder="Email" required />
        <input className="w-full rounded-xl border border-white/10 bg-black/25 px-3 py-3 outline-none focus:border-[var(--primary)]" name="password" type="password" placeholder="Password" required />
        {error && <p className="text-sm text-red-300">{error}</p>}
        <Button className="w-full" size="lg">{flow === 'signIn' ? 'Sign in' : 'Create account'}</Button>
        <button type="button" className="w-full text-sm text-white/55 hover:text-white" onClick={() => setFlow(flow === 'signIn' ? 'signUp' : 'signIn')}>
          {flow === 'signIn' ? 'Need to create the allowlisted admin account?' : 'Already have an account?'}
        </button>
      </form>
    </section>
  )
}

function AdminGate() {
  const { signOut } = useAuthActions()
  const me = useQuery((api as any).auth.me)
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const pageTitle = getAdminPageTitle(pathname)

  if (me === undefined) return <p className="text-white/60">Loading...</p>
  if (!me?.isAdmin) {
    return (
      <section className="rounded-2xl border border-red-300/20 bg-red-300/10 p-6">
        <h1 className="text-2xl font-bold">Unauthorized</h1>
        <p className="text-white/65">Signed in as {me?.email ?? 'unknown'}, but this email is not in ADMIN_EMAIL_ALLOWLIST.</p>
        <Button className="mt-4" variant="outline" onClick={() => void signOut()}>Sign out</Button>
      </section>
    )
  }

  return (
    <SidebarProvider>
      <AppSidebar userEmail={me.email} onSignOut={() => void signOut()} />
      <SidebarInset>
        <header className="flex h-16 shrink-0 items-center gap-2 border-b border-border/60 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
          <div className="flex items-center gap-2 px-4">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem className="hidden md:block">
                  <BreadcrumbLink asChild>
                    <Link to="/admin">Admin</Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="hidden md:block" />
                <BreadcrumbItem>
                  <BreadcrumbPage>{pageTitle}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

function AdminDashboard() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-white/45">Admin dashboard</p>
        <h1 className="mt-2 text-3xl font-black">Operations overview</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">Use this area to manage pricing, CCTV workflows, and future parking operations tools.</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Link to="/admin/pricing" className="rounded-2xl border border-white/10 bg-white/[.05] p-5 transition hover:border-[var(--primary)] hover:bg-white/[.08]">
          <FileSliders className="mb-4 size-6 text-[var(--primary)]" />
          <h2 className="text-xl font-bold">Pricing config</h2>
          <p className="mt-2 text-sm leading-6 text-white/55">Edit draft parking rates, save changes, and publish when ready.</p>
        </Link>
        <Link to="/admin/cctv" className="rounded-2xl border border-white/10 bg-white/[.05] p-5 transition hover:border-[var(--primary)] hover:bg-white/[.08]">
          <Camera className="mb-4 size-6 text-[var(--primary)]" />
          <h2 className="text-xl font-bold">CCTV</h2>
          <p className="mt-2 text-sm leading-6 text-white/55">A dedicated workspace for camera and monitoring tools.</p>
        </Link>
        <Link to="/admin/vip" className="rounded-2xl border border-white/10 bg-white/[.05] p-5 transition hover:border-[var(--primary)] hover:bg-white/[.08]">
          <CalendarRange className="mb-4 size-6 text-[var(--primary)]" />
          <h2 className="text-xl font-bold">VIP calendar</h2>
          <p className="mt-2 text-sm leading-6 text-white/55">See VIP arrivals, departures, overlaps, and protected-space needs at a glance.</p>
        </Link>
      </div>
    </div>
  )
}

export { AdminDashboard }

function getAdminPageTitle(pathname: string) {
  if (pathname.startsWith('/admin/pricing')) return 'Pricing'
  if (pathname.startsWith('/admin/cctv')) return 'CCTV'
  if (pathname.startsWith('/admin/vip')) return 'VIP calendar'
  return 'Dashboard'
}
