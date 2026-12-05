import { useMemo, useState, type FormEvent } from 'react'
import { ArrowUpRight, MapPin, Phone } from 'lucide-react'
import { Reveal, SplitReveal } from '@/site/motion/reveal'
import { PageIntro } from '@/site/ui/PageIntro'
import { Button } from '@/site/ui/Button'
import { CopyButton } from '@/site/ui/CopyButton'
import { WhatsAppIcon, InstagramIcon } from '@/components/brand/icons'
import { SERVICES } from '@/data/services'
import { useSeo } from '@/hooks/useSeo'
import { useSchedule } from '@/hooks/useSchedule'
import { CLINIC, MAP_DIRECTIONS_URL, MAP_EMBED_URL, PREENCHER, fullAddress, hasWhatsApp } from '@/lib/clinic'
import { clinicNow, weekday } from '@/lib/dates'
import { WEEKDAY_NAMES_FULL, dayHoursLabel, openStatus } from '@/lib/schedule'
import { clinicWhatsAppUrl } from '@/lib/whatsapp'
import { cn } from '@/lib/utils'

/** Ordem de exibição dos dias: segunda → domingo */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]

/** Telefone para "Ligar": o fixo, se houver; senão o próprio WhatsApp */
const CALL_NUMBER = CLINIC.phoneNumber || CLINIC.whatsappNumber

export default function Contact() {
  useSeo('/contato')
  const schedule = useSchedule()
  const today = useMemo(() => weekday(clinicNow().date), [])
  const status = useMemo(() => (schedule?.hoursConfirmed ? openStatus(schedule) : null), [schedule])
  const whatsapp = hasWhatsApp()

  return (
    <div data-page="/contato">
      <PageIntro
        label="Contato"
        title={
          <>
            Vamos <em className="text-champ">conversar?</em>
          </>
        }
        description="Tire dúvidas, peça orientações ou agende sua avaliação. Fale com a equipe pelo WhatsApp ou venha até a clínica, no Centro de São Bento."
      />

      <section data-scene="drift" className="bg-noite-900 pb-24 text-porcelana sm:pb-36" aria-label="Canais de atendimento">
        <div className="site-container">
          <Reveal stagger={0.08} y={40} className="grid gap-4 lg:grid-cols-3">
            <article data-tilt="4" className="contact-card relative flex flex-col overflow-hidden rounded-[1.75rem] p-7 sm:p-10 lg:col-span-2">
              <p className="label-caps flex items-center gap-3 text-champ">
                <WhatsAppIcon className="size-4" /> WhatsApp
              </p>
              {whatsapp ? (
                <a
                  href={clinicWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 font-display text-[clamp(2.4rem,7vw,6rem)] leading-none tracking-[-0.02em] transition-colors hover:text-champ-light"
                >
                  {CLINIC.whatsappDisplay}
                </a>
              ) : (
                <p className="mt-6 font-display text-[clamp(2.2rem,6vw,5rem)] leading-none tracking-[-0.02em]">{PREENCHER}</p>
              )}
              <p className="mt-4 text-porcelana/70">Agendamentos, dúvidas e orientações — o jeito mais rápido de falar com a equipe.</p>
              <div className="mt-8 flex flex-wrap items-center gap-3 lg:mt-auto lg:pt-10">
                <Button href={clinicWhatsAppUrl()} icon={<WhatsAppIcon className="size-4" />} magnetic>
                  Conversar agora
                </Button>
                {whatsapp && <CopyButton value={CLINIC.whatsappDisplay} label="Copiar número" />}
                {CALL_NUMBER && (
                  <a
                    href={`tel:+${CALL_NUMBER}`}
                    className="inline-flex items-center gap-2 rounded-full bg-porcelana/[0.06] px-4 py-2.5 text-sm font-semibold transition-[background-color,scale] duration-300 hover:bg-porcelana/10 active:scale-95"
                  >
                    <Phone className="size-4" />
                    Ligar
                  </a>
                )}
              </div>
            </article>

            <article data-tilt="4" className="contact-card relative flex flex-col overflow-hidden rounded-[1.75rem] p-7 sm:p-10">
              <p className="label-caps flex items-center justify-between gap-3 text-champ">
                Horários
                {status && (
                  <span className={cn('inline-flex items-center gap-2 rounded-full px-3 py-1 text-[0.58rem]', status.open ? 'bg-success/15 text-success' : 'bg-porcelana/[0.06] text-porcelana/70')}>
                    <span className={cn('size-1.5 rounded-full', status.open ? 'bg-success' : 'bg-porcelana/40')} />
                    {status.open ? 'Aberto agora' : 'Fechado agora'}
                  </span>
                )}
              </p>
              <div aria-live="polite" className="mt-6">
                {!schedule ? (
                  <p className="px-3 py-3 text-porcelana/55">Carregando…</p>
                ) : !schedule.hoursConfirmed ? (
                  <p className="px-3 py-3 font-display text-3xl">{PREENCHER}</p>
                ) : (
                  <ul className="grid gap-0.5">
                    {WEEK_ORDER.map((wd) => {
                      const day = schedule.days.find((d) => d.weekday === wd)
                      if (!day) return null
                      const isToday = wd === today
                      return (
                        <li key={wd} className={cn('flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm', isToday && 'bg-porcelana/[0.06]')}>
                          <span className={isToday ? 'font-semibold text-porcelana' : 'text-porcelana/75'}>
                            {WEEKDAY_NAMES_FULL[wd]}
                            {isToday && <span className="label-caps ml-2 text-[0.55rem] text-champ">hoje</span>}
                          </span>
                          <span className={cn('text-right', isToday ? 'text-porcelana' : 'text-porcelana/60')}>{dayHoursLabel(day)}</span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
              {status && <p className="mt-auto pt-6 text-sm text-porcelana/60">{status.label}</p>}
            </article>

            <article data-tilt="4" className="contact-card relative flex flex-col overflow-hidden rounded-[1.75rem] p-7 sm:p-10">
              <p className="label-caps flex items-center gap-3 text-champ">
                <InstagramIcon className="size-4" /> Instagram
              </p>
              <a
                href={CLINIC.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 font-display text-[clamp(2rem,3.4vw,3rem)] leading-none transition-colors hover:text-champ-light"
              >
                @{CLINIC.instagramHandle}
              </a>
              <p className="mt-4 text-porcelana/70">Novidades, dicas de cuidado e o dia a dia da clínica.</p>
              <a href={CLINIC.instagramUrl} target="_blank" rel="noopener noreferrer" className="link-u mt-auto inline-flex items-center gap-2 pt-8 font-semibold text-champ-light">
                Ver no Instagram <ArrowUpRight className="size-4" />
              </a>
            </article>

            <article data-tilt="4" className="contact-card relative flex flex-col overflow-hidden rounded-[1.75rem] p-7 sm:p-10 lg:col-span-2">
              <p className="label-caps flex items-center gap-3 text-champ">
                <MapPin className="size-4" /> Onde estamos
              </p>
              <p className="mt-6 font-display text-[clamp(2rem,3.6vw,3.2rem)] leading-tight">{CLINIC.address}</p>
              <p className="mt-2 text-porcelana/70">
                {CLINIC.cityState}
                {CLINIC.postalCode ? ` · CEP ${CLINIC.postalCode}` : ''}
              </p>
              <div className="mt-8 flex flex-wrap gap-3 lg:mt-auto lg:pt-10">
                <Button href={MAP_DIRECTIONS_URL} variant="outline" magnetic>
                  Como chegar
                </Button>
              </div>
            </article>
          </Reveal>
        </div>
      </section>

      <MessageForm />
      <MapBlock />
    </div>
  )
}

/** Formulário rápido: monta a mensagem e abre o WhatsApp (nenhum dado fica salvo no site). */
function MessageForm() {
  const [name, setName] = useState('')
  const [topic, setTopic] = useState('')
  const [message, setMessage] = useState('')

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const text = [
      `Olá, ${CLINIC.name}! Meu nome é ${name.trim() || '(não informado)'}.`,
      topic ? `Tenho interesse em: ${topic}.` : null,
      message.trim() || null,
    ]
      .filter(Boolean)
      .join('\n')
    window.open(clinicWhatsAppUrl(text), '_blank', 'noopener,noreferrer')
  }

  const field = 'w-full rounded-2xl bg-carvao/[0.05] px-5 py-4 text-carvao outline-none ring-1 ring-carvao/15 transition-[box-shadow,background-color] placeholder:text-carvao/45 focus:bg-white focus:ring-2 focus:ring-vinho'

  return (
    <section data-scene-cover className="bg-porcelana py-24 text-carvao sm:py-36" aria-labelledby="mensagem-titulo">
      <div className="site-container grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        <div>
          <Reveal y={16} className="flex items-center gap-4">
            <span aria-hidden className="h-px w-10 bg-[var(--champ-ink)]" />
            <span className="label-caps text-[var(--champ-ink)]">Mensagem rápida</span>
          </Reveal>
          <SplitReveal id="mensagem-titulo" className="display-l mt-7">
            Conte o que você <em className="text-vinho">procura.</em>
          </SplitReveal>
          <Reveal y={20} className="mt-6 max-w-md text-carvao/75">
            <p>Escreva sua dúvida e toque em enviar: a mensagem abre pronta no WhatsApp da clínica. Nenhum dado fica salvo no site.</p>
          </Reveal>
        </div>
        <Reveal y={40}>
          <form onSubmit={onSubmit} className="grid gap-5">
            <label className="grid gap-2">
              <span className="text-sm font-semibold">Seu nome</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Como podemos chamar você?" autoComplete="name" maxLength={80} className={field} />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-semibold">Serviço de interesse</span>
              <select value={topic} onChange={(e) => setTopic(e.target.value)} className={cn(field, 'appearance-none')}>
                <option value="">Selecione (opcional)</option>
                {SERVICES.map((t) => (
                  <option key={t.slug} value={t.name}>
                    {t.name}
                  </option>
                ))}
                <option value="Avaliação">Avaliação</option>
              </select>
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-semibold">Mensagem</span>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={5}
                maxLength={600}
                placeholder="Escreva sua dúvida ou o melhor horário para você…"
                className={cn(field, 'resize-none')}
              />
            </label>
            <div className="pt-2">
              <Button type="submit" size="lg" icon={<WhatsAppIcon className="size-4" />}>
                Enviar pelo WhatsApp
              </Button>
            </div>
          </form>
        </Reveal>
      </div>
    </section>
  )
}

/** Mapa só carrega quando a pessoa pede: a página fica leve e nada é enviado ao Google antes disso. */
function MapBlock() {
  const [show, setShow] = useState(false)
  return (
    <section data-scene="field" className="bg-noite-900 py-24 text-porcelana sm:py-28" aria-label="Mapa">
      <div className="site-container">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-noite-800 sm:aspect-[16/7]">
          {show ? (
            // oxlint-disable-next-line react/iframe-missing-sandbox
            <iframe title={`Mapa — ${CLINIC.name}, ${CLINIC.cityState}`} src={MAP_EMBED_URL} className="absolute inset-0 h-full w-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          ) : (
            <div className="map-placeholder absolute inset-0 flex flex-col items-center justify-center gap-6 p-8 text-center">
              <MapPin className="size-10 text-champ" strokeWidth={1.4} />
              <p className="font-display text-[clamp(2rem,4vw,3.4rem)] leading-tight">{fullAddress()}</p>
              <div className="flex flex-wrap justify-center gap-3">
                <Button onClick={() => setShow(true)} magnetic>
                  Ver mapa
                </Button>
                <Button href={MAP_DIRECTIONS_URL} variant="outline" magnetic>
                  Como chegar
                </Button>
              </div>
              <p className="max-w-sm text-xs text-porcelana/55">O mapa do Google só é carregado quando você toca em “Ver mapa”.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
