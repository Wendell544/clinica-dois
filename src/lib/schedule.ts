import { addDays, clinicNow, timeToMinutes, weekday } from '@/lib/dates'

/**
 * Regras de agenda — as MESMAS da função SQL `clinic_free_slots` (supabase/migrations).
 *
 * Os horários oferecidos no site são gerados assim, para cada dia:
 *   1. do início ao fim do expediente, de `slotIntervalMin` em `slotIntervalMin` minutos;
 *   2. o atendimento inteiro (início + duração do serviço) precisa caber no expediente
 *      e não pode encostar no intervalo de almoço;
 *   3. sai tudo o que já está ocupado (agendamentos ativos) ou bloqueado;
 *   4. nada no passado e nada antes da antecedência mínima (`minAdvanceMin`).
 *
 * O horário de funcionamento é editado no painel (/admin → Horários).
 */

export type DayHours = {
  /** 0 = domingo … 6 = sábado */
  weekday: number
  open: boolean
  /** "HH:MM" */
  start: string
  end: string
  /** Intervalo (almoço) — null = sem intervalo */
  breakStart: string | null
  breakEnd: string | null
}

export type ScheduleSettings = {
  /** De quanto em quanto tempo começa um horário (minutos) */
  slotIntervalMin: number
  /** Antecedência mínima para agendar pelo site (minutos) */
  minAdvanceMin: number
  /** Até quantos dias à frente o paciente pode agendar */
  bookingWindowDays: number
  /** Máximo de agendamentos futuros (pendentes/confirmados) por telefone, pelo site */
  maxFuturePerPhone: number
  /** Mostrar preços no agendamento */
  showPrices: boolean
  /** false enquanto a clínica não confirmar o horário no painel (o site mostra [PREENCHER]) */
  hoursConfirmed: boolean
  /** 7 dias, de domingo (0) a sábado (6) */
  days: DayHours[]
}

/** Faixa ocupada de um dia ("HH:MM" → "HH:MM"); "24:00" = até o fim do dia */
export type BusyRange = { start: string; end: string }

export const WEEKDAY_NAMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
export const WEEKDAY_NAMES_FULL = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
]

/**
 * Horário PROVISÓRIO, só para o agendamento funcionar até a clínica informar o real
 * (hoursConfirmed = false → o site mostra "[PREENCHER]" no lugar do horário).
 */
export const DEFAULT_SCHEDULE: ScheduleSettings = {
  slotIntervalMin: 30,
  minAdvanceMin: 120,
  bookingWindowDays: 60,
  maxFuturePerPhone: 2,
  showPrices: false,
  hoursConfirmed: false,
  days: [
    { weekday: 0, open: false, start: '08:00', end: '12:00', breakStart: null, breakEnd: null },
    ...[1, 2, 3, 4, 5].map((wd) => ({
      weekday: wd,
      open: true,
      start: '08:00',
      end: '18:00',
      breakStart: '12:00',
      breakEnd: '14:00',
    })),
    { weekday: 6, open: true, start: '08:00', end: '12:00', breakStart: null, breakEnd: null },
  ],
}

const pad = (n: number) => String(n).padStart(2, '0')
export const minutesToTime = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`

/** "08:00:00" → "08:00" */
export const normalizeTime = (value: string | null | undefined) => (value ? value.slice(0, 5) : '')

export const dayHours = (settings: ScheduleSettings, iso: string) =>
  settings.days.find((d) => d.weekday === weekday(iso)) ?? null

export const isClosedDay = (settings: ScheduleSettings, iso: string) => !dayHours(settings, iso)?.open

/** Todos os inícios possíveis num dia, para um serviço de `durationMin` minutos (sem olhar a agenda). */
export function candidateSlots(settings: ScheduleSettings, iso: string, durationMin: number): string[] {
  const day = dayHours(settings, iso)
  if (!day?.open) return []
  const start = timeToMinutes(day.start)
  const end = timeToMinutes(day.end)
  const step = Math.max(5, settings.slotIntervalMin)
  const dur = Math.max(5, durationMin)
  const bStart = day.breakStart ? timeToMinutes(day.breakStart) : null
  const bEnd = day.breakEnd ? timeToMinutes(day.breakEnd) : null
  const out: string[] = []
  for (let t = start; t + dur <= end; t += step) {
    if (bStart !== null && bEnd !== null && t < bEnd && t + dur > bStart) continue
    out.push(minutesToTime(t))
  }
  return out
}

const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) => aStart < bEnd && aEnd > bStart

/** Antecedência: minutos desde o "agora" da clínica até o início do horário (pode ser negativo). */
function minutesFromNow(iso: string, time: string, now = clinicNow()) {
  const days = Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${now.date}T00:00:00Z`)) / 86_400_000)
  return days * 1440 + timeToMinutes(time) - now.minutes
}

/** Horários livres de um dia: candidatos − ocupados/bloqueados − passado/antecedência. */
export function freeSlots(
  settings: ScheduleSettings,
  iso: string,
  durationMin: number,
  busy: BusyRange[],
  now = clinicNow(),
): string[] {
  const ranges = busy.map((b) => [timeToMinutes(b.start), b.end === '24:00' ? 1440 : timeToMinutes(b.end)] as const)
  return candidateSlots(settings, iso, durationMin).filter((slot) => {
    const s = timeToMinutes(slot)
    if (ranges.some(([bs, be]) => overlaps(s, s + durationMin, bs, be))) return false
    return minutesFromNow(iso, slot, now) >= settings.minAdvanceMin
  })
}

export function bookingRange(settings: ScheduleSettings, now = clinicNow()) {
  return { min: now.date, max: addDays(now.date, settings.bookingWindowDays) }
}

/** "08:00" → "08h" | "13:30" → "13h30" */
export const formatSlot = (time: string) => {
  const [h, m] = time.split(':')
  return m === '00' ? `${h}h` : `${h}h${m}`
}

/** "08h às 12h · 14h às 18h" */
export function dayHoursLabel(day: DayHours) {
  if (!day.open) return 'Fechado'
  if (day.breakStart && day.breakEnd)
    return `${formatSlot(day.start)} às ${formatSlot(day.breakStart)} · ${formatSlot(day.breakEnd)} às ${formatSlot(day.end)}`
  return `${formatSlot(day.start)} às ${formatSlot(day.end)}`
}

/** Agrupa dias seguidos com o mesmo horário: "Segunda a sexta — 08h às 12h · 14h às 18h" */
export function hoursSummary(settings: ScheduleSettings) {
  // ordem de exibição: segunda → domingo
  const order = [1, 2, 3, 4, 5, 6, 0]
  const groups: { days: number[]; value: string }[] = []
  for (const wd of order) {
    const day = settings.days.find((d) => d.weekday === wd)
    if (!day) continue
    const value = dayHoursLabel(day)
    const last = groups[groups.length - 1]
    if (last && last.value === value && order.indexOf(last.days[last.days.length - 1]) === order.indexOf(wd) - 1)
      last.days.push(wd)
    else groups.push({ days: [wd], value })
  }
  return groups.map((g) => {
    const first = WEEKDAY_NAMES[g.days[0]]
    const last = WEEKDAY_NAMES[g.days[g.days.length - 1]]
    const label = g.days.length === 1 ? first : g.days.length === 2 ? `${first} e ${last.toLowerCase()}` : `${first} a ${last.toLowerCase()}`
    return { days: g.days, label, value: g.value }
  })
}

/** A clínica está aberta agora? (considera o intervalo de almoço) */
export function openStatus(settings: ScheduleSettings, now = clinicNow()) {
  const day = settings.days.find((d) => d.weekday === weekday(now.date))
  if (day?.open) {
    const start = timeToMinutes(day.start)
    const end = timeToMinutes(day.end)
    const bS = day.breakStart ? timeToMinutes(day.breakStart) : null
    const bE = day.breakEnd ? timeToMinutes(day.breakEnd) : null
    const m = now.minutes
    if (m >= start && m < end) {
      if (bS !== null && bE !== null && m >= bS && m < bE)
        return { open: false, label: `Intervalo · volta às ${formatSlot(day.breakEnd!)}` }
      const until = bS !== null && m < bS ? day.breakStart! : day.end
      return { open: true, label: `Aberto agora · até ${formatSlot(until)}` }
    }
    if (m < start) return { open: false, label: `Fechado · abre hoje às ${formatSlot(day.start)}` }
  }
  return { open: false, label: 'Fechado agora' }
}

/** Validação do formulário de horários do painel. Devolve a mensagem do 1º erro, ou null. */
export function validateSchedule(settings: ScheduleSettings): string | null {
  if (settings.slotIntervalMin < 5 || settings.slotIntervalMin > 240) return 'O intervalo entre horários deve ficar entre 5 e 240 minutos.'
  if (settings.minAdvanceMin < 0 || settings.minAdvanceMin > 10080) return 'A antecedência mínima deve ficar entre 0 e 7 dias.'
  if (settings.bookingWindowDays < 1 || settings.bookingWindowDays > 365) return 'O prazo para agendar deve ficar entre 1 e 365 dias.'
  if (settings.maxFuturePerPhone < 1 || settings.maxFuturePerPhone > 10) return 'O limite por telefone deve ficar entre 1 e 10.'
  for (const d of settings.days) {
    if (!d.open) continue
    const name = WEEKDAY_NAMES_FULL[d.weekday]
    if (!d.start || !d.end || timeToMinutes(d.start) >= timeToMinutes(d.end)) return `${name}: o fim do expediente precisa ser depois do início.`
    if (Boolean(d.breakStart) !== Boolean(d.breakEnd)) return `${name}: preencha o início e o fim do intervalo (ou deixe os dois vazios).`
    if (d.breakStart && d.breakEnd) {
      const bs = timeToMinutes(d.breakStart)
      const be = timeToMinutes(d.breakEnd)
      if (bs >= be) return `${name}: o fim do intervalo precisa ser depois do início.`
      if (bs <= timeToMinutes(d.start) || be >= timeToMinutes(d.end)) return `${name}: o intervalo precisa ficar dentro do expediente.`
    }
  }
  return null
}
