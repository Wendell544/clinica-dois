import { CLINIC, hasWhatsApp } from '@/lib/clinic'

const pad = (n: number) => String(n).padStart(2, '0')

/** Converte data/hora local da clínica (UTC-3, sem horário de verão) para o formato UTC do iCalendar. */
function toUtcStamp(date: string, time: string, plusMinutes = 0) {
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d, hh + 3, mm + plusMinutes))
  return `${utc.getUTCFullYear()}${pad(utc.getUTCMonth() + 1)}${pad(utc.getUTCDate())}T${pad(utc.getUTCHours())}${pad(utc.getUTCMinutes())}00Z`
}

const escapeText = (value: string) => value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')

/** Gera e baixa um arquivo .ics para o paciente adicionar o horário à agenda do celular. */
export function downloadIcs({ title, date, time, durationMin = 30 }: { title: string; date: string; time: string; durationMin?: number }) {
  const now = new Date()
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`
  const location = `${CLINIC.fullName} – ${CLINIC.address}, ${CLINIC.cityState}`
  const contact = hasWhatsApp() ? `\nWhatsApp da clínica: ${CLINIC.whatsappDisplay}` : `\nInstagram da clínica: @${CLINIC.instagramHandle}`
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sorrir.com Odontologia//Agendamento//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${date}-${time.replace(':', '')}-${Math.random().toString(36).slice(2, 10)}@agendamento.sorrir-com`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${toUtcStamp(date, time)}`,
    `DTEND:${toUtcStamp(date, time, durationMin)}`,
    `SUMMARY:${escapeText(`${CLINIC.name} – ${title}`)}`,
    `LOCATION:${escapeText(location)}`,
    `DESCRIPTION:${escapeText(`Agendamento solicitado pelo site. Aguarde a confirmação da clínica.${contact}`)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(`Lembrete: seu horário na ${CLINIC.name}`)}`,
    'TRIGGER:-PT2H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `consulta-sorrir-com-${date}.ics`
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
