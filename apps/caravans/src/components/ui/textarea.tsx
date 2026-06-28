import * as React from 'react'
import { cn } from '#/lib/utils'
export function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) { return <textarea className={cn('w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-white/30', className)} {...props} /> }
