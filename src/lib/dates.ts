import { CLINIC } from '@/lib/clinic'

/**
 * Datas são trafegadas como strings ISO "AAAA-MM-DD" (sem fuso) para evitar
 * erros de fuso horário. Toda aritmética é feita em UTC.
 */

const pad = (n: number) => String(n).padStart(2, '0')

export const toISODate = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`

export function parseISODate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return { y, m, d }
}

const toUTC = (iso: string) => {
  const { y, m, d } = parseISODate(iso)
  return new Date(Date.UTC(y, m - 1, d))
}

const fromUTC = (date: Date) => toISODate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())

export function addDays(iso: string, days: number) {
  const date = toUTC(iso)
  date.setUTCDate(date.getUTCDate() + days)
  return fromUTC(date)
}

/** 0 = domingo … 6 = sábado */
export const weekday = (iso: string) => toUTC(iso).getUTCDay()

export const diffDays = (a: string, b: string) => Math.round((toUTC(a).getTime() - toUTC(b).getTime()) / 86_400_000)

/** Data e hora atuais no fuso da clínica (America/Fortaleza, UTC-3). */
export function clinicNow() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: CLINIC.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date())
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00'
  const date = `${get('year')}-${get('month')}-${get('day')}`
  const hours = Number(get('hour'))
  const minutes = Number(get('minute'))
  return { date, minutes: hours * 60 + minutes, time: `${pad(hours)}:${pad(minutes)}` }
}

export const todayISO = () => clinicNow().date

/** Data ("AAAA-MM-DD") de um timestamp (created_at) no fuso da clínica. */
export function clinicDateOf(timestamp: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: CLINIC.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(timestamp))
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00'
  return `${get('year')}-${get('month')}-${get('day')}`
}

/** Segunda-feira da semana de uma data (agenda semanal) */
export const startOfWeek = (iso: string) => addDays(iso, -((weekday(iso) + 6) % 7))

export const timeToMinutes = (time: string) => {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + (m || 0)
}

const longFmt = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const mediumFmt = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'short', day: '2-digit', month: 'short' })
const shortFmt = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' })
const monthFmt = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', month: 'long', year: 'numeric' })

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** "Segunda-feira, 2 de dezembro de 2026" */
export const formatDateLong = (iso: string) => capitalize(longFmt.format(toUTC(iso)))
/** "seg., 02 de dez." */
export const formatDateMedium = (iso: string) => mediumFmt.format(toUTC(iso)).replace(/\./g, '')
/** "02/12/2026" */
export const formatDateShort = (iso: string) => shortFmt.format(toUTC(iso))
/** "Dezembro de 2026" */
export const formatMonth = (y: number, m: number) => capitalize(monthFmt.format(new Date(Date.UTC(y, m - 1, 1))))

/** Data/hora de um timestamp (created_at) no fuso da clínica. */
export function formatDateTime(timestamp: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: CLINIC.timezone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp))
}

/** Matriz de semanas (domingo → sábado) do mês, com `null` para dias fora do mês. */
export function monthMatrix(y: number, m: number) {
  const first = new Date(Date.UTC(y, m - 1, 1))
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const cells: (string | null)[] = Array.from({ length: first.getUTCDay() }, () => null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(toISODate(y, m, d))
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (string | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

export const WEEKDAY_INITIALS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
