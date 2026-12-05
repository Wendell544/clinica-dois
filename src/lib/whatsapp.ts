import { CLINIC, hasWhatsApp } from '@/lib/clinic'
import { formatDateLong } from '@/lib/dates'
import { onlyDigits, publicProcedureName } from '@/lib/format'
import { formatSlot } from '@/lib/schedule'

/**
 * Link para conversar com a clínica no WhatsApp, com mensagem pronta.
 * Enquanto o número da clínica não for informado (src/lib/clinic.ts), o link abre o WhatsApp
 * com a mensagem pronta para a pessoa escolher o contato.
 */
export function clinicWhatsAppUrl(message = 'Olá! Gostaria de agendar uma avaliação na Sorrir.com.') {
  const text = encodeURIComponent(message)
  return hasWhatsApp() ? `https://wa.me/${CLINIC.whatsappNumber}?text=${text}` : `https://wa.me/?text=${text}`
}

/** Resumo do agendamento feito no site, para o paciente enviar à clínica. */
export function bookingSummaryMessage(b: { name: string; service: string; date: string; time: string; notes?: string | null }) {
  return [
    'Olá! Acabei de solicitar um agendamento pelo site da Sorrir.com:',
    '',
    `Serviço: ${b.service}`,
    `Data: ${formatDateLong(b.date)}`,
    `Horário: ${formatSlot(b.time)}`,
    `Nome: ${b.name}`,
    ...(b.notes ? [`Observação: ${b.notes}`] : []),
    '',
    'Fico no aguardo da confirmação. Obrigado(a)!',
  ].join('\n')
}

/** Link para a clínica conversar com o paciente (usado no painel). */
export function patientWhatsAppUrl(phone: string, message?: string) {
  let digits = onlyDigits(phone)
  if (digits.length <= 11) digits = `55${digits}`
  const text = message ? `?text=${encodeURIComponent(message)}` : ''
  return `https://wa.me/${digits}${text}`
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? ''
/** nome do serviço como o paciente conhece (sem "(elemento)", "(arcada)"…) */
const service = (a: { procedure_name: string }) => publicProcedureName(a.procedure_name).toLowerCase()

type AppointmentInfo = { patient_name: string; procedure_name: string; date: string; time: string }

/** Mensagem pronta de confirmação (painel → agendamento → WhatsApp). */
export function confirmationMessage(a: AppointmentInfo) {
  return [
    `Olá, ${firstName(a.patient_name)}! Aqui é da ${CLINIC.fullName}.`,
    `Seu horário de ${service(a)} está confirmado para ${formatDateLong(a.date).toLowerCase()}, às ${formatSlot(a.time)}.`,
    `Endereço: ${CLINIC.address}, ${CLINIC.cityState}.`,
    'Se precisar remarcar, é só responder esta mensagem.',
  ].join('\n')
}

/** Mensagem pronta de lembrete (na véspera diz "amanhã"). */
export function reminderMessage(a: AppointmentInfo, today: string, tomorrow: string) {
  const when =
    a.date === today ? 'hoje' : a.date === tomorrow ? 'amanhã' : `no dia ${formatDateLong(a.date).toLowerCase()}`
  return [
    `Olá, ${firstName(a.patient_name)}! Passando para lembrar do seu horário de ${service(a)} ${when}, às ${formatSlot(a.time)}, na ${CLINIC.name}.`,
    'Podemos confirmar a sua presença?',
  ].join('\n')
}

/** Começo de conversa com o paciente (ficha/lista de pacientes). */
export function greetingMessage(name: string) {
  return `Olá, ${firstName(name)}! Aqui é da ${CLINIC.fullName}. `
}

/** Paciente faltou ou cancelou: convite para remarcar. */
export function rescheduleMessage(a: AppointmentInfo) {
  return [
    `Olá, ${firstName(a.patient_name)}! Aqui é da ${CLINIC.fullName}.`,
    `Vimos que o seu horário de ${service(a)} (${formatDateLong(a.date).toLowerCase()}, às ${formatSlot(a.time)}) não aconteceu.`,
    'Quer escolher um novo dia e horário? É só responder esta mensagem.',
  ].join('\n')
}

/** Depois do atendimento: agradecimento simples (sem promessas de resultado). */
export function thanksMessage(a: AppointmentInfo) {
  return [
    `Olá, ${firstName(a.patient_name)}! Aqui é da ${CLINIC.fullName}.`,
    'Obrigado pela visita! Se tiver qualquer dúvida sobre o seu tratamento, é só chamar por aqui.',
  ].join('\n')
}

/**
 * A mensagem que faz sentido para o status do agendamento (botão de WhatsApp da agenda):
 * pendente → confirmação · confirmado → lembrete · faltou/cancelado → remarcar · concluído → agradecimento.
 */
export function appointmentMessage(a: AppointmentInfo & { status: string }, today: string, tomorrow: string) {
  if (a.status === 'pendente') return confirmationMessage(a)
  if (a.status === 'confirmado') return reminderMessage(a, today, tomorrow)
  if (a.status === 'concluido') return thanksMessage(a)
  return rescheduleMessage(a)
}
