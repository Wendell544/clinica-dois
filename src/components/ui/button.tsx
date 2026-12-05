import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  // Base: transições com a curva "expo out" (ease-lux) e clique com sensação de botão físico (scale 0.97)
  "relative inline-flex shrink-0 items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-full font-semibold tracking-wide outline-none select-none transition-[color,background-color,border-color,box-shadow,translate,scale,filter,opacity] duration-500 ease-lux active:scale-[0.97] active:duration-150 disabled:pointer-events-none disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-champ-gradient text-noite shadow-[0_1px_0_rgb(255_255_255/0.35)_inset,0_12px_32px_-12px_rgb(214_181_130/0.75)] hover:-translate-y-0.5 hover:shadow-[0_1px_0_rgb(255_255_255/0.4)_inset,0_22px_48px_-14px_rgb(214_181_130/0.95)] hover:brightness-[1.06] before:absolute before:inset-0 before:-translate-x-[120%] before:bg-[linear-gradient(110deg,transparent_25%,rgb(255_255_255/0.55)_50%,transparent_75%)] before:transition-transform before:duration-1000 before:ease-lux hover:before:translate-x-[120%]",
        outline:
          'border border-champ/45 bg-white/[0.03] text-porcelana backdrop-blur-md hover:-translate-y-0.5 hover:border-champ hover:bg-champ/10 hover:text-champ-light hover:shadow-champ-glow',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-noite-600',
        ghost: 'text-porcelana/80 hover:bg-white/[0.06] hover:text-porcelana',
        destructive: 'bg-destructive/90 text-white hover:bg-destructive',
        whatsapp:
          'bg-[#1fae5b] text-white shadow-[0_12px_30px_-14px_rgb(31_174_91/0.9)] hover:-translate-y-0.5 hover:bg-[#22c063] hover:shadow-[0_18px_40px_-14px_rgb(31_174_91/1)]',
        link: 'h-auto rounded-none px-0 text-champ underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-11 px-6 text-sm',
        sm: 'h-9 px-4 text-[13px]',
        lg: 'h-13 px-8 text-[15px]',
        icon: 'size-10',
        'icon-sm': 'size-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }

function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button'
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />
}

export { Button, buttonVariants }
