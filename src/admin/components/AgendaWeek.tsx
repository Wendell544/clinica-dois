import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { STATUS_DOT } from '@/admin/components/AdminUi'
import { blockAt, endOf } from '@/admin/components/AgendaTimeline'
import { WEEKDAY_SHORT, addDays, clinicNow, formatDateShort, timeToMinutes, weekday } from '@/lib/dates'
import { publicProcedureName } from '@/lib/format'
import { candidateSlots, dayHours, formatSlot, minutesToTime, type ScheduleSettings } from '@/lib/schedule'
import { STATUS_LABEL, occupiesSlot, type Appointment, type BlockedSlot } from '@/lib/types'
import { cn } from '@/lib/utils'

type Props = {
  settings: ScheduleSettings
  today: string
  /** primeiro dia da semana mostrada (segunda-feira) */
  weekStart: string
  onWeekChange: (weekStart: string) => void
  appointments: Appointment[]
  blocks: BlockedSlot[]
  onCreate: (date: string, time: string) => void
  onOpen: (appointment: Appointment) => void
}

/** altura de cada faixa de horário (px) */
const ROW = 46

/**
 * Agenda da SEMANA: 7 colunas (segunda → domingo) × horários. Cada atendimento ocupa a altura da
 * sua duração; horário livre dentro do expediente → um toque abre o "novo agendamento".
 * No celular a grade rola para o lado (a coluna das horas fica fixa).
 */
export function AgendaWeek({ settings, today, weekStart, onWeekChange, appointments, blocks, onCreate, onOpen }: Props) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])
  const step = Math.max(5, settings.slotIntervalMin)

  // faixa de horas: do primeiro início ao último fim entre os dias abertos (e os atendimentos fora dela)
  const { from, to } = useMemo(() => {
    let lo = Infinity
    let hi = -Infinity
    for (const d of settings.days) {
      if (!d.open) continue
      lo = Math.min(lo, timeToMinutes(d.start))
      hi = Math.max(hi, timeToMinutes(d.end))
    }
    for (const a of appointments) {
      if (!days.includes(a.date)) continue
      lo = Math.min(lo, timeToMinutes(a.time))
      hi = Math.max(hi, timeToMinutes(a.time) + a.duration_min)
    }
    if (!Number.isFinite(lo)) [lo, hi] = [8 * 60, 18 * 60]
    lo = Math.floor(lo / step) * step
    hi = Math.ceil(hi / step) * step
    return { from: lo, to: hi }
  }, [settings, appointments, days, step])

  const rows = useMemo(() => {
    const out: string[] = []
    for (let m = from; m < to; m += step) out.push(minutesToTime(m))
    return out
  }, [from, to, step])

  // Celular/tablet: a grade rola de lado. Abre já mostrando "hoje" e avisa que dá para deslizar.
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [canScroll, setCanScroll] = useState(false)
  useEffect(() => {
    const el = scrollerRef.current
    if (!el) return
    const update = () => setCanScroll(el.scrollWidth > el.clientWidth + 1)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const el = scrollerRef.current
    const grid = el?.firstElementChild as HTMLElement | null
    if (!el || !grid) return
    const index = Math.round((Date.parse(today) - Date.parse(weekStart)) / 86_400_000)
    const hoursWidth = el.querySelector<HTMLElement>('[data-hours-col]')?.offsetWidth ?? 0
    const dayWidth = (grid.offsetWidth - hoursWidth) / 7
    el.scrollLeft = index >= 0 && index < 7 ? index * dayWidth : 0
  }, [weekStart, today])

  const now = clinicNow()
  const height = rows.length * ROW
  const y = (time: string) => ((timeToMinutes(time) - from) / step) * ROW

  return (
    <div className="border-champ-gradient min-w-0 rounded-[1.5rem] bg-noite-800/50 p-3 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-1">
        <h2 className="font-display text-2xl font-semibold text-porcelana">
          {formatDateShort(days[0])} – {formatDateShort(days[6])}
        </h2>
        <div className="flex items-center gap-2">
          <Button size="icon-sm" variant="outline" aria-label="Semana anterior" onClick={() => onWeekChange(addDays(weekStart, -7))}>
            <ChevronLeft />
          </Button>
          <Button size="sm" variant="outline" onClick={() => onWeekChange(addDays(today, -((weekday(today) + 6) % 7)))}>
            Esta semana
          </Button>
          <Button size="icon-sm" variant="outline" aria-label="Próxima semana" onClick={() => onWeekChange(addDays(weekStart, 7))}>
            <ChevronRight />
          </Button>
        </div>
      </div>

      <div ref={scrollerRef} className="no-scrollbar -mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0">
        <div className="grid min-w-[46rem] grid-cols-[3.25rem_repeat(7,minmax(5.75rem,1fr))]">
          {/* cabeçalho */}
          <div data-hours-col className="sticky left-0 z-20 bg-noite-800/95" />
          {days.map((d) => (
            <div
              key={d}
              className={cn(
                'mx-0.5 mb-2 flex flex-col items-center rounded-xl py-1.5 text-center',
                d === today ? 'bg-champ-gradient text-noite' : 'text-porcelana/80',
              )}
            >
              <span className="text-[10px] font-bold uppercase tracking-[0.14em]">{d === today ? 'Hoje' : WEEKDAY_SHORT[weekday(d)]}</span>
              <span className="font-display text-xl font-semibold leading-none">{Number(d.slice(8))}</span>
            </div>
          ))}

          {/* horas */}
          <div className="sticky left-0 z-20 bg-noite-800/95" style={{ height }}>
            {rows.map((t) => (
              <span
                key={t}
                className="block pr-2 text-right font-display text-sm leading-none text-porcelana/55"
                style={{ height: ROW, paddingTop: 4 }}
              >
                {t.endsWith(':00') ? formatSlot(t) : ''}
              </span>
            ))}
          </div>

          {/* dias */}
          {days.map((d) => {
            const hours = dayHours(settings, d)
            const open = new Set(candidateSlots(settings, d, step))
            const dayApps = appointments.filter((a) => a.date === d)
            const busy = dayApps.filter((a) => occupiesSlot(a.status))
            const nowY = d === today && now.minutes >= from && now.minutes <= to ? ((now.minutes - from) / step) * ROW : null
            return (
              <div key={d} className="relative mx-0.5 border-l border-champ/10" style={{ height }}>
                {rows.map((t, i) => {
                  const block = blockAt(blocks, d, t)
                  const inHours = open.has(t)
                  const past = d < today || (d === today && t < now.time)
                  const taken = busy.some((a) => a.time <= t && t < endOf(a))
                  const free = inHours && !block && !taken && !past
                  return (
                    <button
                      key={t}
                      type="button"
                      tabIndex={free ? 0 : -1}
                      disabled={!free}
                      onClick={() => onCreate(d, t)}
                      aria-label={free ? `Agendar ${formatDateShort(d)} às ${formatSlot(t)}` : undefined}
                      className={cn(
                        'absolute inset-x-0 border-t text-[10px] transition-colors',
                        i % 2 === 0 ? 'border-champ/10' : 'border-champ/[0.05]',
                        !inHours && 'bg-black/25',
                        block && 'hatch',
                        free && 'hover:bg-champ/[0.08] focus-visible:bg-champ/[0.1] focus-visible:outline-none',
                        past && inHours && 'bg-black/10',
                      )}
                      style={{ top: i * ROW, height: ROW }}
                    />
                  )
                })}
                {!hours?.open && dayApps.length === 0 && (
                  <span className="pointer-events-none absolute inset-x-0 top-3 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-porcelana/35">
                    Fechado
                  </span>
                )}
                {blocks
                  .filter((b) => b.date === d && b.start_time === null)
                  .map((b) => (
                    <span key={b.id} className="pointer-events-none absolute inset-x-1 top-3 flex items-center justify-center gap-1 text-[10px] font-semibold text-destructive">
                      <Lock className="size-3" />
                      Bloqueado
                    </span>
                  ))}
                {dayApps.map((a) => {
                  const top = y(a.time)
                  const h = Math.max(ROW * 0.8, (a.duration_min / step) * ROW - 3)
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => onOpen(a)}
                      title={`${a.patient_name} · ${STATUS_LABEL[a.status]}`}
                      className={cn(
                        'absolute inset-x-1 z-10 overflow-hidden rounded-lg border border-champ/20 bg-noite-700/95 px-2 py-1 text-left shadow-[0_8px_20px_-12px_rgb(0_0_0/0.9)] transition-[scale,border-color] duration-300 hover:border-champ/60 active:scale-[0.98]',
                        !occupiesSlot(a.status) && 'opacity-50',
                      )}
                      style={{ top: top + 1, height: h }}
                    >
                      <span aria-hidden className={cn('absolute inset-y-0 left-0 w-1', STATUS_DOT[a.status])} />
                      <span className="block truncate text-[11px] font-bold leading-tight text-porcelana">{a.patient_name}</span>
                      <span className="block truncate text-[10px] leading-tight text-muted-foreground">
                        {formatSlot(a.time)} · {publicProcedureName(a.procedure_name)}
                      </span>
                    </button>
                  )
                })}
                {nowY !== null && (
                  <span aria-hidden className="pointer-events-none absolute inset-x-0 z-20 h-px bg-champ shadow-[0_0_8px_rgb(214_181_130/0.9)]" style={{ top: nowY }}>
                    <span className="absolute -left-1 -top-1 size-2 rounded-full bg-champ" />
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>
      <p className="mt-3 px-1 text-xs text-muted-foreground">
        {canScroll && 'Deslize para o lado para ver os outros dias. '}
        Faixas escuras: fora do expediente. Hachurado: bloqueado. Toque num horário livre para agendar.
      </p>
    </div>
  )
}
