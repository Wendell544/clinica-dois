import { ImplantLine } from '@/components/brand/ImplantMark'

export function PageLoader({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div className="grid min-h-[60vh] place-items-center" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-4">
        <ImplantLine className="h-12 w-11 animate-pulse text-champ" strokeWidth={1.6} />
        <span className="text-xs font-semibold uppercase tracking-[0.3em] text-champ/80">{label}</span>
      </div>
    </div>
  )
}
