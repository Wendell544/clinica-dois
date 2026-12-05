import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { WEEKDAY_INITIALS, WEEKDAY_SHORT, formatDateLong, formatMonth, monthMatrix, parseISODate, toISODate } from '@/lib/dates'
import { cn } from '@/lib/utils'

type BookingCalendarProps = {
  value: string | null
  onChange: (date: string) => void
  min: string
  max: string
  /** Retorna true para dias que não podem ser escolhidos */
  isDisabled: (date: string) => boolean
  /** Avisado quando o mês exibido muda (para buscar dias lotados) */
  onMonthChange?: (year: number, month: number) => void
  loading?: boolean
  today: string
  /** Mês exibido inicialmente (qualquer data dentro dele) */
  initialView?: string
}

/** Calendário mensal sob medida para o agendamento (domingo fechado, dias lotados desativados). */
export function BookingCalendar({
  value,
  onChange,
  min,
  max,
  isDisabled,
  onMonthChange,
  loading,
  today,
  initialView,
}: BookingCalendarProps) {
  const initial = parseISODate(value ?? initialView ?? min)
  const [view, setView] = useState({ y: initial.y, m: initial.m })
  const [direction, setDirection] = useState(0)
  const weeks = useMemo(() => monthMatrix(view.y, view.m), [view])

  const minMonth = parseISODate(min)
  const maxMonth = parseISODate(max)
  const canPrev = view.y > minMonth.y || (view.y === minMonth.y && view.m > minMonth.m)
  const canNext = view.y < maxMonth.y || (view.y === maxMonth.y && view.m < maxMonth.m)

  function go(delta: number) {
    const date = new Date(Date.UTC(view.y, view.m - 1 + delta, 1))
    const next = { y: date.getUTCFullYear(), m: date.getUTCMonth() + 1 }
    setDirection(delta)
    setView(next)
    onMonthChange?.(next.y, next.m)
  }

  return (
    <div className="select-none">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={!canPrev}
          aria-label="Mês anterior"
          className="grid size-10 place-items-center rounded-full text-porcelana shadow-[inset_0_0_0_1px_rgb(248_243_237/0.18)] transition-[box-shadow,color,scale] duration-300 hover:text-champ-light hover:shadow-[inset_0_0_0_1px_var(--champ)] active:scale-90 disabled:pointer-events-none disabled:opacity-30"
        >
          <ChevronLeft className="size-5" />
        </button>
        <div className="relative h-8 flex-1 overflow-hidden text-center">
          {/* o mês entra deslizando na direção da navegação (animação CSS, só transform/opacity) */}
          <p
            key={`${view.y}-${view.m}`}
            className="month-swap font-display text-2xl"
            data-dir={direction >= 0 ? 'next' : 'prev'}
            aria-live="polite"
          >
            {formatMonth(view.y, view.m)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => go(1)}
          disabled={!canNext}
          aria-label="Próximo mês"
          className="grid size-10 place-items-center rounded-full text-porcelana shadow-[inset_0_0_0_1px_rgb(248_243_237/0.18)] transition-[box-shadow,color,scale] duration-300 hover:text-champ-light hover:shadow-[inset_0_0_0_1px_var(--champ)] active:scale-90 disabled:pointer-events-none disabled:opacity-30"
        >
          <ChevronRight className="size-5" />
        </button>
      </div>

      <div className="mt-5 grid grid-cols-7 gap-1 text-center" aria-hidden>
        {WEEKDAY_INITIALS.map((d, i) => (
          <span key={i} className={cn('py-2 text-[11px] font-bold uppercase tracking-[0.15em]', i === 0 ? 'text-porcelana/25' : 'text-champ')}>
            {d}
          </span>
        ))}
      </div>

      <div className={cn('grid gap-1 transition-opacity', loading && 'opacity-60')} role="grid" aria-label="Escolha a data">
        {weeks.map((week, wi) => (
          <div key={wi} role="row" className="grid grid-cols-7 gap-1">
            {week.map((date, di) => {
              if (!date) return <span key={di} role="gridcell" />
              const outOfRange = date < min || date > max
              const disabled = outOfRange || isDisabled(date)
              const selected = date === value
              const isToday = date === today
              const day = Number(date.slice(8, 10))
              return (
                <span key={date} role="gridcell">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onChange(date)}
                    aria-pressed={selected}
                    aria-label={`${formatDateLong(date)}${disabled ? ' — indisponível' : ''}`}
                    title={disabled ? `${WEEKDAY_SHORT[di]} — indisponível` : undefined}
                    className={cn(
                      'relative mx-auto grid aspect-square w-full max-w-[52px] place-items-center rounded-full text-[15px] font-semibold transition-[background-color,color,scale] duration-500 ease-[var(--ease-out-expo)] enabled:active:scale-90',
                      selected
                        ? 'bg-champ text-noite-900'
                        : disabled
                          ? 'cursor-not-allowed text-porcelana/20 line-through decoration-porcelana/20'
                          : 'text-porcelana hover:bg-champ/15 hover:text-champ-light',
                    )}
                  >
                    {day}
                    {isToday && !selected && (
                      <span className="absolute bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-champ" />
                    )}
                  </button>
                </span>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

export const monthBounds = (y: number, m: number) => ({
  from: toISODate(y, m, 1),
  to: toISODate(y, m, new Date(Date.UTC(y, m, 0)).getUTCDate()),
})
