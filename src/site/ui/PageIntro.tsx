import type { ReactNode } from 'react'
import { Reveal, SplitReveal } from '@/site/motion/reveal'
import { cn } from '@/lib/utils'

type Props = {
  label: string
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  compact?: boolean
  className?: string
}

/** Abertura das páginas internas: rótulo, título que sobe linha a linha e texto de apoio. */
export function PageIntro({ label, title, description, children, compact = false, className }: Props) {
  return (
    <section data-scene="intro" className={cn('relative isolate overflow-hidden bg-noite-900 text-porcelana', compact ? 'pb-10 pt-32 sm:pb-14 sm:pt-40' : 'pb-16 pt-36 sm:pb-24 sm:pt-48', className)}>
      <div aria-hidden className="page-intro-glow pointer-events-none absolute inset-0 -z-10" />
      <div className="site-container grid gap-8 lg:grid-cols-[1.45fr_1fr] lg:items-end lg:gap-16">
        <div>
          <Reveal trigger="enter" y={16} className="flex items-center gap-4">
            <span aria-hidden className="h-px w-10 bg-champ" />
            <span className="label-caps text-champ">{label}</span>
          </Reveal>
          <SplitReveal as="h1" trigger="enter" delay={0.1} className={cn('mt-7', compact ? 'display-m text-[clamp(2.4rem,5vw,4.6rem)]' : 'display-l')}>
            {title}
          </SplitReveal>
        </div>
        {(description || children) && (
          <Reveal trigger="enter" delay={0.45} y={24} className="max-w-md lg:justify-self-end">
            {description && <p className="text-porcelana/65 sm:text-lg">{description}</p>}
            {children}
          </Reveal>
        )}
      </div>
    </section>
  )
}
