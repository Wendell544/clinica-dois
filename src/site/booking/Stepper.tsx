import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Indicador de etapas do agendamento. As barras crescem com transform (scaleX). */
export function Stepper({ steps, current, onStepClick }: { steps: string[]; current: number; onStepClick?: (index: number) => void }) {
  return (
    <div>
      {/* Celular: compacto */}
      <div className="sm:hidden">
        <div className="flex items-baseline justify-between">
          <span className="label-caps text-[0.62rem] text-champ">
            Passo {current + 1} de {steps.length}
          </span>
          <span className="font-display text-xl">{steps[current]}</span>
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-porcelana/10">
          <div
            className="h-full origin-left rounded-full bg-champ transition-transform duration-700 ease-[var(--ease-out-expo)]"
            style={{ transform: `scaleX(${(current + 1) / steps.length})` }}
          />
        </div>
      </div>

      {/* Computador */}
      <ol className="relative hidden items-start justify-between sm:flex" aria-label="Etapas do agendamento">
        <div aria-hidden className="absolute left-[18px] right-[18px] top-[18px] h-px bg-porcelana/12">
          <div
            className="h-full origin-left bg-champ transition-transform duration-700 ease-[var(--ease-out-expo)]"
            style={{ transform: `scaleX(${current / (steps.length - 1)})` }}
          />
        </div>
        {steps.map((label, i) => {
          const done = i < current
          const active = i === current
          const clickable = done && onStepClick
          return (
            <li key={label} className="relative flex w-20 flex-col items-center text-center first:items-start first:text-left last:items-end last:text-right">
              <button
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onStepClick(i)}
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'grid size-9 place-items-center rounded-full text-sm font-bold transition-[background-color,color,box-shadow,scale] duration-500 enabled:active:scale-90',
                  done && 'bg-champ text-noite-900',
                  active && 'bg-noite-800 text-champ-light shadow-[inset_0_0_0_1px_var(--champ),0_0_0_6px_rgb(214_181_130/0.12)]',
                  !done && !active && 'bg-noite-800 text-porcelana/40 shadow-[inset_0_0_0_1px_rgb(248_243_237/0.14)]',
                )}
              >
                {done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
              </button>
              <span className={cn('mt-2.5 whitespace-nowrap text-xs font-semibold', active ? 'text-porcelana' : done ? 'text-champ-light/80' : 'text-porcelana/40')}>
                {label}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
