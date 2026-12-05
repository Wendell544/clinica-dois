import * as React from 'react'
import { cn } from '@/lib/utils'

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'flex h-11 w-full min-w-0 rounded-xl border border-input bg-white/[0.03] px-4 py-2 text-[15px] text-porcelana shadow-inner shadow-black/20 transition-[color,box-shadow,border-color] outline-none placeholder:text-porcelana/35 disabled:cursor-not-allowed disabled:opacity-50',
        'focus-visible:border-champ/70 focus-visible:ring-[3px] focus-visible:ring-champ/20',
        'aria-invalid:border-destructive/70 aria-invalid:ring-destructive/20',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
