import { useRef } from 'react'
import { CalendarPlus, Info, RotateCcw } from 'lucide-react'
import { gsap, useGSAP, prefersReducedMotion } from '@/site/motion/gsap'
import { SiteLink } from '@/site/motion/PageTransition'
import { Button } from '@/site/ui/Button'
import { WhatsAppIcon } from '@/components/brand/icons'
import { formatDateLong } from '@/lib/dates'
import { formatPhone, publicProcedureName } from '@/lib/format'
import { downloadIcs } from '@/lib/ics'
import { formatSlot } from '@/lib/schedule'
import { bookingSummaryMessage, clinicWhatsAppUrl } from '@/lib/whatsapp'

export type BookingSummary = {
  procedureName: string
  durationMin: number
  date: string
  time: string
  name: string
  phone: string
  notes: string
}

/** Mensagem pronta (sem emojis) que o paciente envia à clínica pelo WhatsApp */
export function buildWhatsAppSummary(s: BookingSummary) {
  return bookingSummaryMessage({
    name: s.name.trim(),
    service: publicProcedureName(s.procedureName),
    date: s.date,
    time: s.time,
    notes: s.notes.trim() || null,
  })
}

const SPARKS = 14

/** Confirmação do agendamento: o "check" é desenhado, faíscas champanhe se espalham e o resumo sobe. */
export function BookingSuccess({ summary, demo, onReset }: { summary: BookingSummary; demo: boolean; onReset: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const rows = [
    ['Serviço', publicProcedureName(summary.procedureName)],
    ['Data', formatDateLong(summary.date)],
    ['Horário', formatSlot(summary.time)],
    ['Paciente', summary.name.trim()],
    ['WhatsApp', formatPhone(summary.phone)],
  ]

  useGSAP(
    () => {
      if (prefersReducedMotion()) return
      const q = gsap.utils.selector(ref)
      gsap.from(q('[data-rise]'), { opacity: 0, y: 26, duration: 1, stagger: 0.08, ease: 'expo.out', delay: 0.5 })
      gsap.fromTo(q('[data-ring]'), { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.1, ease: 'elastic.out(1, 0.55)' })
      // faíscas: cada uma voa numa direção e some (só transform/opacity)
      q('[data-spark]').forEach((el, i) => {
        const angle = (i / SPARKS) * Math.PI * 2 + Math.random() * 0.4
        const dist = 80 + Math.random() * 70
        gsap.fromTo(
          el,
          { x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 },
          { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, scale: 0.6 + Math.random() * 0.8, rotate: 120, opacity: 0, duration: 1.3, ease: 'expo.out', delay: 0.55 },
        )
      })
    },
    { scope: ref },
  )

  return (
    <div ref={ref} className="relative flex flex-col items-center text-center" role="status" aria-live="polite">
      <div className="relative grid size-28 place-items-center">
        <span data-ring aria-hidden className="absolute inset-0 rounded-full bg-champ/15" />
        {Array.from({ length: SPARKS }, (_, i) => (
          <svg key={i} data-spark aria-hidden viewBox="0 0 24 24" className="absolute left-1/2 top-1/2 -ml-2 -mt-2 size-4 text-champ-light opacity-0">
            <path d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0Z" fill="currentColor" />
          </svg>
        ))}
        <svg viewBox="0 0 52 52" className="success-check relative size-20" aria-hidden>
          <circle cx="26" cy="26" r="24" fill="none" stroke="#d6b582" strokeWidth="2" pathLength={1} />
          <path d="M15 27 l7 7 l15 -16" fill="none" stroke="#ead3aa" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
        </svg>
      </div>

      <h2 data-rise className="display-m mt-7">
        Agendamento <em className="text-champ">solicitado!</em>
      </h2>
      <p data-rise className="mt-3 max-w-md leading-relaxed text-porcelana/75">
        {demo
          ? 'Na versão de demonstração, o horário fica reservado só neste navegador.'
          : 'Seu horário ficou reservado e aguarda a confirmação da equipe. Para agilizar, envie o resumo pelo WhatsApp.'}
      </p>

      <dl data-rise className="mt-8 w-full max-w-md divide-y divide-porcelana/10 rounded-2xl bg-porcelana/[0.03] px-5 text-left shadow-[inset_0_0_0_1px_rgb(248_243_237/0.1)]">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-4 py-3.5">
            <dt className="label-caps text-[0.6rem] text-champ">{label}</dt>
            <dd className="text-right font-semibold text-porcelana">{value}</dd>
          </div>
        ))}
      </dl>

      {demo && (
        <p data-rise className="mt-5 flex max-w-md items-start gap-2 rounded-xl bg-warning/10 p-3 text-left text-xs leading-relaxed text-warning">
          <Info className="mt-0.5 size-4 shrink-0" />
          Versão de demonstração: este agendamento ficou salvo apenas neste navegador e não chega à clínica. Para marcar de verdade, envie a mensagem pelo WhatsApp.
        </p>
      )}

      <div data-rise className="mt-8 flex w-full max-w-md flex-col gap-3">
        <Button href={clinicWhatsAppUrl(buildWhatsAppSummary(summary))} size="lg" className="justify-between" icon={<WhatsAppIcon className="size-4" />}>
          Enviar resumo no WhatsApp
        </Button>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            className="inline-flex items-center justify-center gap-2 rounded-full px-4 py-3.5 text-sm font-semibold text-porcelana shadow-[inset_0_0_0_1px_rgb(248_243_237/0.2)] transition-[box-shadow,scale] hover:shadow-[inset_0_0_0_1px_var(--champ)] active:scale-[0.97]"
            onClick={() =>
              downloadIcs({
                title: publicProcedureName(summary.procedureName),
                date: summary.date,
                time: summary.time,
                durationMin: summary.durationMin,
              })
            }
          >
            <CalendarPlus className="size-4 text-champ" />
            Adicionar à agenda
          </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center justify-center gap-2 rounded-full px-4 py-3.5 text-sm font-semibold text-porcelana/80 transition-[background-color,scale] hover:bg-porcelana/[0.05] active:scale-[0.97]"
          >
            <RotateCcw className="size-4" />
            Novo agendamento
          </button>
        </div>
        <SiteLink to="/" className="link-u mx-auto mt-2 text-sm font-semibold text-champ-light">
          Voltar para o início
        </SiteLink>
      </div>
    </div>
  )
}
