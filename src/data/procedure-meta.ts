import type { LucideIcon } from 'lucide-react'
import { Sparkle, Stethoscope } from 'lucide-react'
import { SERVICES } from '@/data/services'

export const normalizeText = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/** Ícone e frase curta de um serviço cadastrado no painel (agendamento online e comandas). */
export function procedureMeta(name: string): { icon: LucideIcon; hint: string; slug?: string } {
  const normalized = normalizeText(name)
  if (/avalia/.test(normalized))
    return { icon: Stethoscope, hint: 'Primeira conversa: exame e explicação das opções para o seu caso' }
  const service = SERVICES.find((s) => s.procedureMatch.test(normalized))
  return service ? { icon: service.icon, hint: service.short, slug: service.slug } : { icon: Sparkle, hint: 'Atendimento com hora marcada' }
}
