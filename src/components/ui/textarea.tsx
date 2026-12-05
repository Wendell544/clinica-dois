import * as React from 'react'
import { cn } from '@/lib/utils'

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'flex min-h-24 w-full rounded-xl border border-input bg-white/[0.03] px-4 py-3 text-[15px] text-porcelana shadow-inner shadow-black/20 transition-[color,box-shadow,border-color] outline-none placeholder:text-porcelana/35 disabled:cursor-not-allowed disabled:opacity-50',
        'focus-visible:border-champ/70 focus-visible:ring-[3px] focus-visible:ring-champ/20',
        'aria-invalid:border-destructive/70',
        className,
      )}
      {...props}
    />
  )
}

export { Textarea }
