import * as React from 'react'
import { cn } from '#/lib/utils'
export const Card = ({ className, ...p }: React.ComponentProps<'div'>) => <div className={cn('rounded-3xl border border-white/10 bg-white/[.06] shadow-2xl', className)} {...p} />
export const CardHeader = ({ className, ...p }: React.ComponentProps<'div'>) => <div className={cn('p-5 pb-2', className)} {...p} />
export const CardContent = ({ className, ...p }: React.ComponentProps<'div'>) => <div className={cn('p-5', className)} {...p} />
export const CardTitle = ({ className, ...p }: React.ComponentProps<'h3'>) => <h3 className={cn('text-xl font-black', className)} {...p} />
