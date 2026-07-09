import { createFileRoute } from '@tanstack/react-router'
import { Camera } from 'lucide-react'

export const Route = createFileRoute('/admin/cctv')({
  component: CctvAdmin,
})

function CctvAdmin() {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[.05] p-6">
      <Camera className="mb-4 size-7 text-[var(--primary)]" />
      <p className="text-sm font-semibold uppercase tracking-wider text-white/45">CCTV</p>
      <h1 className="mt-2 text-3xl font-black">Camera tools</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">This section is ready for the next CCTV controls and monitoring changes.</p>
    </div>
  )
}
