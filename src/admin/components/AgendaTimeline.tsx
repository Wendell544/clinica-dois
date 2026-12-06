import { useMemo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CalendarPlus, Lock, Plus, StickyNote } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { WhatsAppIcon } from '@/components/brand/icons'
import { STATUS_DOT } from '@/admin/components/AdminUi'
import { WEEKDAY_SHORT, addDays, clinicNow, formatDateLong, timeToMinutes, weekday } from '@/lib/dates'
import { formatPhone, publicProcedureName } from '@/lib/format'
import { EASE_OUT_EXPO } from '@/lib/motion'
import { candidateSlots, formatSlot, isClosedDay, minutesToTime, type ScheduleSettings } from '@/lib/schedule'
import { APPOINTMENT_STATUSES, STATUS_LABEL, occupiesSlot, type Appointment, type AppointmentStatus, type BlockedSlot } from '@/lib/types'
import { patientWhatsAppUrl } from '@/lib/whatsapp'
import { cn } from '@/lib/utils'

type Props = {
  settings: ScheduleSettings
  today: string
  day: string
  onDayChange: (day: string) => void
  appointments: Appointment[]
  blocks: BlockedSlot[]
  onCreate: (date: string, time: string) => void
  onOpen: (appointment: Appointment) => void
  onStatus: (appointment: Appointment, status: AppointmentStatus) => void
  whatsappMessage: (appointment: Appointment) => string
}

/** Bloqueio que cobre o horário `time` (dia inteiro ou faixa) */
export function blockAt(blocks: BlockedSlot[], date: string, time: string) {
  return blocks.find(
    (b) => b.date === date && (b.start_time === null || (b.end_time !== null && time >= b.start_time && time < b.end_time)),
  )
}

/** Fim do atendimento ("HH:MM") */
export const endOf = (a: Pick<Appointment, 'time' | 'duration_min'>) => minutesToTime(timeToMinutes(a.time) + a.duration_min)

/**
 * Agenda do DIA: faixa de 14 dias + horários da clínica (do painel → Horários).
 * Horário livre → um toque abre o "novo agendamento" já com data e hora.
 * Mostra a duração de cada atendimento (os horários seguintes aparecem "em atendimento"),
 * bloqueios (hachurado), encaixes fora da grade e o marcador "Agora".
 */
export function AgendaTimeline({ settings, today, day, onDayChange, appointments, blocks, onCreate, onOpen, onStatus, whatsappMessage }: Props) {
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(today, i)), [today])
  const counts = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of appointments) if (occupiesSlot(a.status)) map.set(a.date, (map.get(a.date) ?? 0) + 1)
    return map
  }, [appointments])

  const dayAppointments = appointments.filter((a) => a.date === day)
  const active = dayAppointments.filter((a) => occupiesSlot(a.status))
  const dayBlocks = blocks.filter((b) => b.date === day)
  const wholeDay = dayBlocks.find((b) => b.start_time === null)
  const slots = candidateSlots(settings, day, settings.slotIntervalMin)
  const times = [...new Set([...slots, ...dayAppointments.map((a) => a.time)])].sort()
  const now = clinicNow()
  const nowTime = day === today ? now.time : null
  // horário "da vez": o último início que já passou (hoje)
  const currentTime = nowTime ? [...times].reverse().find((t) => t <= nowTime) ?? null : null
  const busySlots = slots.filter((t) => active.some((a) => a.time <= t && t < endOf(a))).length

  return (
    <div className="grid gap-5">
      {/* Faixa de dias */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="tablist" aria-label="Escolha o dia">
        {days.map((d) => {
          const selected = d === day
          const closed = isClosedDay(settings, d) || blocks.some((b) => b.date === d && b.start_time === null)
          const count = counts.get(d) ?? 0
          return (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-label={`${formatDateLong(d)}: ${count} agendamento(s)`}
              onClick={() => onDayChange(d)}
              className={cn(
                'relative isolate flex w-[4.25rem] shrink-0 flex-col items-center gap-1 rounded-2xl border px-2 py-3 transition-[border-color,color,scale] duration-500 ease-lux active:scale-95',
                selected ? 'border-transparent text-noite' : 'border-champ/15 text-porcelana/80 hover:border-champ/45',
                closed && !selected && 'opacity-50',
              )}
            >
              {selected && (
                <motion.span
                  layoutId="agenda-day"
                  className="absolute inset-0 -z-10 rounded-2xl bg-champ-gradient shadow-[0_10px_26px_-10px_rgb(214_181_130/0.9)]"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}
              <span className="text-[10px] font-bold uppercase tracking-[0.14em]">{d === today ? 'Hoje' : WEEKDAY_SHORT[weekday(d)]}</span>
              <span className="font-display text-2xl font-semibold leading-none">{Number(d.slice(8))}</span>
              <span className="flex h-2 items-center gap-0.5">
                {closed && count === 0 ? (
                  <span className="text-[9px] font-semibold uppercase">fech.</span>
                ) : (
                  Array.from({ length: Math.min(count, 4) }, (_, i) => (
                    <span key={i} className={cn('size-1.5 rounded-full', selected ? 'bg-noite' : 'bg-champ')} />
                  ))
                )}
              </span>
            </button>
          )
        })}
      </div>

      <div className="border-champ-gradient rounded-[1.5rem] bg-noite-800/50 p-3 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-1">
          <h2 className="font-display text-2xl font-semibold text-porcelana">{formatDateLong(day)}</h2>
          {wholeDay ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-destructive/35 bg-destructive/10 px-3 py-1 text-xs font-semibold text-destructive">
              <Lock className="size-3" />
              Dia bloqueado{wholeDay.reason ? ` · ${wholeDay.reason}` : ''}
            </span>
          ) : (
            slots.length > 0 && (
              <span className="text-xs text-muted-foreground">
                {busySlots} de {slots.length} horários ocupados
              </span>
            )
          )}
        </div>

        {times.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-champ/20 px-6 py-12 text-center">
            <p className="font-display text-2xl text-porcelana">Sem expediente neste dia</p>
            <p className="text-sm text-muted-foreground">Precisa atender alguém? Lance um encaixe com horário livre.</p>
            <Button size="sm" variant="outline" onClick={() => onCreate(day, '')}>
              <CalendarPlus />
              Lançar encaixe
            </Button>
          </div>
        ) : (
          <ol className="grid gap-2">
            {times.map((time) => {
              const items = dayAppointments.filter((a) => a.time === time)
              const startsHere = items.filter((a) => occupiesSlot(a.status))
              // atendimento que começou antes e ainda ocupa este horário
              const ongoing = startsHere.length ? undefined : active.find((a) => a.time < time && time < endOf(a))
              const block = blockAt(dayBlocks, day, time)
              const past = day < today || (day === today && time < now.time)
              const isNow = currentTime === time
              return (
                <li key={time} className="grid grid-cols-[3.25rem_1fr] items-start gap-3 sm:grid-cols-[4rem_1fr]">
                  <span className="flex flex-col items-end pt-2.5">
                    <span className={cn('font-display text-xl font-semibold leading-none', isNow ? 'text-champ-light' : past ? 'text-porcelana/30' : 'text-porcelana/75')}>
                      {formatSlot(time)}
                    </span>
                    {isNow && (
                      <span className="mt-1 inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.16em] text-champ">
                        <span className="relative flex size-1.5">
                          <span className="absolute inline-flex size-full animate-ping rounded-full bg-champ" />
                          <span className="relative inline-flex size-1.5 rounded-full bg-champ" />
                        </span>
                        Agora
                      </span>
                    )}
                  </span>
                  <div className={cn('grid gap-2', isNow && 'rounded-2xl ring-1 ring-champ/30 ring-offset-4 ring-offset-noite-800')}>
                    <AnimatePresence initial={false}>
                      {items.map((a) => (
                        <motion.div
                          key={a.id}
                          layout
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: -16 }}
                          transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
                          className={cn(
                            'lift group relative flex items-center gap-3 overflow-hidden rounded-xl border border-champ/15 bg-noite-800/85 py-2.5 pl-4 pr-2.5',
                            !occupiesSlot(a.status) && 'opacity-55',
                          )}
                        >
                          <span aria-hidden className={cn('absolute inset-y-0 left-0 w-1', STATUS_DOT[a.status])} />
                          <button
                            type="button"
                            onClick={() => onOpen(a)}
                            className="min-w-0 flex-1 text-left transition-[scale] duration-300 active:scale-[0.99]"
                            aria-label={`Abrir agendamento de ${a.patient_name}`}
                          >
                            <span className="block truncate text-[15px] font-bold text-porcelana">{a.patient_name}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {publicProcedureName(a.procedure_name)} · {formatSlot(a.time)}–{formatSlot(endOf(a))} · {formatPhone(a.phone)}
                            </span>
                            {a.notes && (
                              <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-porcelana/60">
                                <StickyNote className="size-3 shrink-0 text-champ/70" />
                                {a.notes}
                              </span>
                            )}
                          </button>
                          <Select value={a.status} onValueChange={(v) => onStatus(a, v as AppointmentStatus)}>
                            <SelectTrigger size="sm" className="h-8 w-[8.5rem] shrink-0 text-xs" aria-label={`Status de ${a.patient_name}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {APPOINTMENT_STATUSES.map((s) => (
                                <SelectItem key={s} value={s}>
                                  <span className={cn('size-2 rounded-full', STATUS_DOT[s])} />
                                  {STATUS_LABEL[s]}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button asChild size="icon-sm" variant="whatsapp" className="hidden shrink-0 sm:inline-flex" aria-label={`WhatsApp de ${a.patient_name}`}>
                            <a href={patientWhatsAppUrl(a.phone, whatsappMessage(a))} target="_blank" rel="noopener noreferrer">
                              <WhatsAppIcon className="size-4" />
                            </a>
                          </Button>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                    {startsHere.length === 0 &&
                      (ongoing ? (
                        <button
                          type="button"
                          onClick={() => onOpen(ongoing)}
                          className="flex items-center gap-2 rounded-xl border border-champ/10 bg-white/[0.02] px-4 py-2.5 text-left text-xs text-porcelana/50 transition-colors hover:text-porcelana/80"
                        >
                          <span className={cn('size-1.5 shrink-0 rounded-full', STATUS_DOT[ongoing.status])} />
                          <span className="truncate">
                            Em atendimento · {ongoing.patient_name} (até {formatSlot(endOf(ongoing))})
                          </span>
                        </button>
                      ) : block ? (
                        <div className="hatch flex items-center gap-2 rounded-xl border border-destructive/25 px-4 py-3 text-sm text-porcelana/60">
                          <Lock className="size-3.5 text-destructive" />
                          Bloqueado{block.reason ? ` · ${block.reason}` : ''}
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={past}
                          onClick={() => onCreate(day, time)}
                          className="group flex items-center justify-between rounded-xl border border-dashed border-champ/20 px-4 py-3 text-left text-sm text-porcelana/45 transition-[border-color,background-color,color,scale] duration-500 ease-lux hover:border-champ/60 hover:bg-champ/[0.06] hover:text-champ-light active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-champ/20 disabled:hover:bg-transparent disabled:hover:text-porcelana/45"
                        >
                          <span>{past ? 'Horário passado' : 'Livre — toque para agendar'}</span>
                          {!past && <Plus className="size-4 opacity-40 transition-[opacity,rotate] duration-500 ease-lux group-hover:rotate-90 group-hover:opacity-100" />}
                        </button>
                      ))}
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </div>
    </div>
  )
}
