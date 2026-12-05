import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import type { LucideIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { AnimatedCounter } from '@/components/effects/AnimatedCounter'
import { SpotlightCard } from '@/components/effects/Spotlight'
import { STATUS_LABEL, type AppointmentStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

export function AdminPageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-4xl font-semibold leading-tight text-porcelana sm:text-5xl">{title}</h1>
        {description && <p className="mt-1.5 text-[15px] text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  title,
  index = 0,
}: {
  icon: LucideIcon
  label: string
  value: ReactNode
  hint?: ReactNode
  /** texto completo do valor (ex.: valor exato quando o número aparece resumido) */
  title?: string
  index?: number
}) {
  // valores longos (ex.: "R$ 12.345,67") encolhem com a largura do cartão em vez de vazar
  const long = typeof value === 'string' && value.length > 7
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: index * 0.06, ease: [0.16, 1, 0.3, 1] }}
      className="lift rounded-2xl"
    >
      <SpotlightCard size={300} className="border-champ-gradient @container h-full overflow-hidden rounded-2xl bg-gradient-to-b from-noite-700/50 to-noite-850/80 p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground sm:tracking-[0.2em]">{label}</span>
        <Icon className="size-4 shrink-0 text-champ" />
      </div>
      <div
        title={title}
        className={cn(
          'mt-3 whitespace-nowrap font-display font-semibold leading-none text-porcelana',
          long ? 'text-[clamp(1.2rem,15cqi,2.25rem)]' : 'text-4xl',
        )}
      >
        {typeof value === 'number' ? <AnimatedCounter value={value} duration={1.2} /> : value}
      </div>
      {hint && <div className="mt-2 line-clamp-2 text-xs text-muted-foreground">{hint}</div>}
      </SpotlightCard>
    </motion.div>
  )
}

export function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-champ/20 px-6 py-14 text-center">
      <Icon className="size-10 text-champ/60" strokeWidth={1.3} />
      <p className="font-display text-2xl text-porcelana">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

const STATUS_VARIANT: Record<AppointmentStatus, 'warning' | 'info' | 'success' | 'destructive' | 'outline'> = {
  pendente: 'warning',
  confirmado: 'info',
  concluido: 'success',
  faltou: 'destructive',
  cancelado: 'outline',
}

/** cor de cada status (bolinha/barra): pendente âmbar · confirmado azul · concluído verde · faltou vermelho · cancelado cinza */
export const STATUS_DOT: Record<AppointmentStatus, string> = {
  pendente: 'bg-warning',
  confirmado: 'bg-info',
  concluido: 'bg-success',
  faltou: 'bg-destructive',
  cancelado: 'bg-porcelana/35',
}

export function StatusBadge({ status, className }: { status: AppointmentStatus; className?: string }) {
  return (
    <Badge variant={STATUS_VARIANT[status]} className={className}>
      <span className={cn('size-1.5 rounded-full', STATUS_DOT[status])} />
      {STATUS_LABEL[status]}
    </Badge>
  )
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn('border-champ-gradient rounded-[1.5rem] bg-gradient-to-b from-noite-700/40 to-noite-850/80 p-5 sm:p-7', className)}>
      {children}
    </div>
  )
}
