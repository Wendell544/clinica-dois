import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, CalendarDays, CalendarX, Check, Clock, Info, LoaderCircle, Pencil, RefreshCw, Stethoscope, User } from 'lucide-react'
import { SiteLink } from '@/site/motion/PageTransition'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { WhatsAppIcon } from '@/components/brand/icons'
import { PageIntro } from '@/site/ui/PageIntro'
import { Button } from '@/site/ui/Button'
import { haptic } from '@/site/motion/gsap'
import { BookingCalendar, monthBounds } from '@/site/booking/BookingCalendar'
import { Stepper } from '@/site/booking/Stepper'
import { BookingSuccess, type BookingSummary } from '@/site/booking/BookingSuccess'
import { findService } from '@/data/services'
import { normalizeText, procedureMeta } from '@/data/procedure-meta'
import { useSeo } from '@/hooks/useSeo'
import { useSchedule } from '@/hooks/useSchedule'
import { api, isDemoMode } from '@/lib/api'
import { CLINIC } from '@/lib/clinic'
import { addDays, clinicNow, formatDateLong, formatDateMedium, parseISODate, timeToMinutes, weekday } from '@/lib/dates'
import { toApiError } from '@/lib/errors'
import { formatPhone, isValidPhone, publicProcedureName } from '@/lib/format'
import { DEFAULT_SCHEDULE, bookingRange, formatSlot, hoursSummary, isClosedDay, type ScheduleSettings } from '@/lib/schedule'
import type { Procedure } from '@/lib/types'
import { clinicWhatsAppUrl } from '@/lib/whatsapp'
import { cn } from '@/lib/utils'

const STEPS = ['Serviço', 'Data', 'Horário', 'Seus dados', 'Confirmação']
const NOTES_MAX = 500

type SlotOption = { date: string; time: string }

/** Próximos horários livres a partir de uma data/hora (a mesma data primeiro, depois os dias seguintes). */
async function findNextFree(settings: ScheduleSettings, procedureId: string, fromDate: string, afterTime: string, max = 3) {
  const found: SlotOption[] = []
  const { max: lastDay } = bookingRange(settings)
  for (let d = fromDate, tries = 0; d <= lastDay && tries < 21 && found.length < max; d = addDays(d, 1), tries++) {
    if (isClosedDay(settings, d)) continue
    const free = await api.getFreeSlots(d, procedureId)
    for (const time of free) {
      if (d === fromDate && time <= afterTime) continue
      found.push({ date: d, time })
      if (found.length >= max) break
    }
  }
  return found
}

export default function Booking() {
  useSeo('/agendar')
  const [searchParams] = useSearchParams()
  const preselectSlug = searchParams.get('servico')
  const loadedSchedule = useSchedule()
  const schedule = loadedSchedule ?? DEFAULT_SCHEDULE
  const range = useMemo(() => bookingRange(schedule), [schedule])
  const today = range.min
  /** Primeiro dia com atendimento: hoje (se ainda der tempo) ou o próximo dia aberto */
  const firstOpenDay = useMemo(() => {
    const now = clinicNow()
    for (let d = range.min; d <= range.max; d = addDays(d, 1)) {
      if (isClosedDay(schedule, d)) continue
      const day = schedule.days.find((x) => x.weekday === weekday(d))
      if (d === now.date && day && now.minutes + schedule.minAdvanceMin >= timeToMinutes(day.end)) continue
      return d
    }
    return range.min
  }, [range, schedule])

  // Procedimentos
  const [procedures, setProcedures] = useState<Procedure[] | null>(null)
  const [proceduresError, setProceduresError] = useState<string | null>(null)

  // Assistente
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState(1)
  const [procedureId, setProcedureId] = useState<string | null>(null)
  const [date, setDate] = useState<string | null>(null)
  const [time, setTime] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [consent, setConsent] = useState(false)
  /** Campo invisível anti-robô: pessoas não veem nem preenchem */
  const [trap, setTrap] = useState('')
  const [detailsTouched, setDetailsTouched] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [summary, setSummary] = useState<BookingSummary | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [suggestions, setSuggestions] = useState<SlotOption[] | null>(null)

  // Calendário (dias lotados/bloqueados)
  const [unavailable, setUnavailable] = useState<Set<string>>(new Set())
  const [calendarLoading, setCalendarLoading] = useState(false)
  const loadedMonths = useRef(new Set<string>())

  // Horários livres da data escolhida (calculados pelo banco)
  const [slots, setSlots] = useState<string[] | null>(null)
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [slotsError, setSlotsError] = useState<string | null>(null)
  const latestSlotsRequest = useRef<string | null>(null)

  const cardRef = useRef<HTMLDivElement>(null)
  const procedure = procedures?.find((p) => p.id === procedureId) ?? null

  async function loadUnavailable(y: number, m: number, forProcedure = procedureId) {
    if (!forProcedure) return
    const key = `${forProcedure}:${y}-${m}`
    if (loadedMonths.current.has(key)) return
    const { from, to } = monthBounds(y, m)
    const start = from < range.min ? range.min : from
    const end = to > range.max ? range.max : to
    if (start > end) return
    setCalendarLoading(true)
    try {
      const days = await api.getUnavailableDays(start, end, forProcedure)
      loadedMonths.current.add(key)
      setUnavailable((prev) => new Set([...prev, ...days]))
    } catch {
      /* sem a lista, o calendário segue funcionando; os horários são conferidos no passo seguinte */
    } finally {
      setCalendarLoading(false)
    }
  }

  async function loadSlots(day: string, forProcedure = procedureId) {
    if (!forProcedure) return
    latestSlotsRequest.current = day
    setSlotsLoading(true)
    setSlotsError(null)
    setSlots(null)
    try {
      const result = await api.getFreeSlots(day, forProcedure)
      if (latestSlotsRequest.current === day) setSlots(result)
    } catch (error) {
      if (latestSlotsRequest.current === day) setSlotsError(toApiError(error).message)
    } finally {
      if (latestSlotsRequest.current === day) setSlotsLoading(false)
    }
  }

  function retryProcedures() {
    setProceduresError(null)
    api
      .listActiveProcedures()
      .then(setProcedures)
      .catch((error) => setProceduresError(toApiError(error).message))
  }

  // Pré-seleciona o serviço vindo de /agendar?servico=slug
  const applyPreselection = useEffectEvent((list: Procedure[]) => {
    const service = preselectSlug ? findService(preselectSlug) : undefined
    if (!service) return
    const match = list.find((p) => service.procedureMatch.test(normalizeText(p.name)))
    if (!match) return
    setProcedureId(match.id)
    setStep(1)
    const { y, m } = parseISODate(firstOpenDay)
    void loadUnavailable(y, m, match.id)
  })

  // Carrega os procedimentos ao abrir a página
  useEffect(() => {
    let active = true
    api
      .listActiveProcedures()
      .then((list) => {
        if (!active) return
        setProcedures(list)
        applyPreselection(list)
      })
      .catch((error) => active && setProceduresError(toApiError(error).message))
    return () => {
      active = false
    }
  }, [])

  function goTo(target: number) {
    setDirection(target > step ? 1 : -1)
    setStep(target)
    const top = cardRef.current?.getBoundingClientRect().top ?? 0
    if (top < 0) cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    if (target === 1) {
      const base = parseISODate(date ?? firstOpenDay)
      void loadUnavailable(base.y, base.m)
    }
    if (target === 2 && date) void loadSlots(date)
  }

  function selectProcedure(id: string) {
    haptic(8)
    if (id !== procedureId) {
      // outra duração muda os horários possíveis: recomeça data e horário
      setDate(null)
      setTime(null)
      setSlots(null)
      setUnavailable(new Set())
      loadedMonths.current.clear()
    }
    setProcedureId(id)
    window.setTimeout(() => {
      setDirection(1)
      setStep(1)
      const { y, m } = parseISODate(firstOpenDay)
      void loadUnavailable(y, m, id)
    }, 180)
  }

  function selectDate(day: string) {
    haptic(8)
    setDate(day)
    setTime(null)
    setNotice(null)
    setSuggestions(null)
    setDirection(1)
    setStep(2)
    void loadSlots(day)
  }

  function selectTime(slot: string) {
    haptic(10)
    setTime(slot)
    setNotice(null)
    setSuggestions(null)
    window.setTimeout(() => goTo(3), 180)
  }

  /** Escolhe um dos próximos horários sugeridos depois de um conflito: os dados já preenchidos continuam */
  function pickSuggestion(option: SlotOption) {
    haptic(10)
    setDate(option.date)
    setTime(option.time)
    setNotice(null)
    setSuggestions(null)
    setDirection(1)
    setStep(detailsValid ? 4 : 3)
  }

  const nameError = name.trim().length < 3 ? 'Informe seu nome completo.' : null
  const phoneError = !isValidPhone(phone) ? 'Informe um WhatsApp válido com DDD.' : null
  const notesError = notes.length > NOTES_MAX ? `Máximo de ${NOTES_MAX} caracteres.` : null
  const consentError = !consent ? 'Para agendar, é preciso concordar com o uso dos seus dados para o atendimento.' : null
  const detailsValid = !nameError && !phoneError && !notesError && !consentError

  const canContinue = [Boolean(procedureId), Boolean(date), Boolean(time), detailsValid, true][step]

  function next() {
    if (step === 3 && !detailsValid) {
      setDetailsTouched(true)
      return
    }
    if (step < 4 && canContinue) goTo(step + 1)
  }

  async function submit() {
    if (!procedure || !date || !time || !detailsValid) return
    setSubmitting(true)
    const done = () => {
      setSummary({ procedureName: procedure.name, durationMin: procedure.duration_min, date, time, name, phone, notes })
      setUnavailable(new Set())
      loadedMonths.current.clear()
      haptic([12, 40, 18])
      cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    try {
      // robôs preenchem o campo invisível: a tela segue normalmente, mas nada é gravado
      if (trap.trim()) {
        done()
        return
      }
      await api.createAppointment({
        patient_name: name.trim(),
        phone,
        procedure_id: procedure.id,
        date,
        time,
        notes: notes.trim() || undefined,
        consent,
      })
      done()
      toast.success(isDemoMode ? 'Demonstração: agendamento salvo só neste navegador.' : 'Agendamento solicitado!')
    } catch (error) {
      const err = toApiError(error)
      if (err.code === 'slot_taken' || err.code === 'slot_unavailable') {
        // alguém reservou o mesmo horário segundos antes: avisa e sugere os próximos livres
        const taken = time
        setTime(null)
        setNotice(err.message)
        setSuggestions(null)
        setDirection(-1)
        setStep(2)
        void loadSlots(date)
        findNextFree(schedule, procedure.id, date, taken)
          .then(setSuggestions)
          .catch(() => setSuggestions([]))
      } else {
        toast.error(err.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  function reset() {
    setSummary(null)
    setStep(0)
    setDirection(-1)
    setProcedureId(null)
    setDate(null)
    setTime(null)
    setNotes('')
    setConsent(false)
    setDetailsTouched(false)
  }

  const available = slots ?? []
  const morning = available.filter((s) => s < '12:00')
  const afternoon = available.filter((s) => s >= '12:00')
  const hoursText = loadedSchedule?.hoursConfirmed
    ? hoursSummary(loadedSchedule)
        .filter((h) => h.value !== 'Fechado')
        .map((h) => `${h.label}: ${h.value}`)
        .join(' · ')
    : 'Os dias sem horário livre aparecem riscados.'

  return (
    <div data-page="/agendar">
      <PageIntro
        compact
        label="Agendamento online"
        title={
          <>
            Agende sua <em className="text-champ">avaliação.</em>
          </>
        }
        description="Escolha o serviço, a data e um horário livre. Em poucos passos o seu horário fica reservado e a equipe confirma com você."
      />

      <section data-scene="calm" className="relative bg-noite-900 pb-32 text-porcelana sm:pb-28">
        <div className="site-container grid items-start gap-6 lg:grid-cols-[1fr_340px]">
          <div ref={cardRef} className="relative scroll-mt-28 rounded-[1.75rem] bg-noite-800 p-5 shadow-[inset_0_0_0_1px_rgb(248_243_237/0.08)] sm:p-9">
            {summary ? (
              <BookingSuccess summary={summary} demo={isDemoMode} onReset={reset} />
            ) : (
              <>
                <Stepper steps={STEPS} current={step} onStepClick={goTo} />
                {isDemoMode && (
                  <p className="mt-5 flex items-center gap-2 rounded-xl bg-warning/[0.08] px-3 py-2 text-xs text-warning/90">
                    <Info className="size-3.5 shrink-0" />
                    Versão de demonstração: os agendamentos ficam salvos só neste navegador e não chegam à clínica.
                  </p>
                )}

                <div className="relative mt-8 min-h-[360px]">
                  {/* Cada passo entra deslizando na direção da navegação (CSS, só transform/opacity) */}
                  <div key={step} className="step-swap" data-dir={direction > 0 ? 'next' : 'prev'}>
                    {step === 0 && (
                      <StepShell title="Qual serviço você procura?" subtitle="Na dúvida, escolha Avaliação — é por onde todo tratamento começa.">
                        {proceduresError ? (
                          <ErrorBox message={proceduresError} onRetry={retryProcedures} />
                        ) : !procedures ? (
                          <div className="grid gap-3 sm:grid-cols-2">
                            {Array.from({ length: 6 }, (_, i) => (
                              <Skeleton key={i} className="h-[84px] rounded-2xl bg-porcelana/[0.05]" />
                            ))}
                          </div>
                        ) : (
                          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Serviços">
                            {procedures.map((p, i) => {
                              const meta = procedureMeta(p.name)
                              const Icon = meta.icon
                              const selected = p.id === procedureId
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  role="radio"
                                  aria-checked={selected}
                                  onClick={() => selectProcedure(p.id)}
                                  style={{ animationDelay: `${i * 40}ms` }}
                                  className={cn('option-card slot-in group flex items-center gap-4 rounded-2xl p-4 text-left', selected && 'is-selected')}
                                >
                                  <span className="option-card__icon grid size-12 shrink-0 place-items-center rounded-xl">
                                    <Icon className="size-5" strokeWidth={1.7} />
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span className="block font-display text-[1.35rem] leading-tight text-porcelana">{publicProcedureName(p.name)}</span>
                                    <span className="mt-0.5 block text-[13px] leading-snug text-porcelana/65">{meta.hint}</span>
                                  </span>
                                  <span className="option-card__check grid size-6 shrink-0 place-items-center rounded-full">
                                    {selected && <Check className="size-3.5" strokeWidth={3} />}
                                  </span>
                                </button>
                              )
                            })}
                          </div>
                        )}
                      </StepShell>
                    )}

                    {step === 1 && (
                      <StepShell title="Escolha a melhor data" subtitle={hoursText}>
                        <div className="mx-auto max-w-md">
                          <BookingCalendar
                            value={date}
                            onChange={selectDate}
                            min={range.min}
                            max={range.max}
                            today={today}
                            initialView={firstOpenDay}
                            loading={calendarLoading}
                            onMonthChange={(y, m) => void loadUnavailable(y, m)}
                            isDisabled={(d) => isClosedDay(schedule, d) || unavailable.has(d)}
                          />
                          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-porcelana/65">
                            <span className="inline-flex items-center gap-2">
                              <span className="size-3 rounded-full bg-champ" /> Selecionado
                            </span>
                            <span className="inline-flex items-center gap-2">
                              <span className="text-porcelana/35 line-through">12</span> Indisponível
                            </span>
                            <span className="inline-flex items-center gap-2">
                              <span className="size-1.5 rounded-full bg-champ" /> Hoje
                            </span>
                          </div>
                        </div>
                      </StepShell>
                    )}

                    {step === 2 && date && (
                      <StepShell
                        title="Escolha o horário"
                        subtitle={formatDateLong(date)}
                        action={
                          <button type="button" onClick={() => goTo(1)} className="link-u inline-flex items-center gap-2 text-sm font-semibold text-champ-light">
                            <CalendarDays className="size-4" />
                            Trocar data
                          </button>
                        }
                      >
                        {notice && (
                          <div className="mb-6 rounded-2xl bg-warning/10 p-4" role="alert">
                            <p className="flex items-start gap-2 text-sm font-semibold text-warning">
                              <Info className="mt-0.5 size-4 shrink-0" />
                              {notice}
                            </p>
                            {suggestions === null ? (
                              <p className="mt-3 pl-6 text-xs text-porcelana/65">Procurando os próximos horários livres…</p>
                            ) : suggestions.length > 0 ? (
                              <div className="mt-3 pl-6">
                                <p className="text-xs text-porcelana/75">Próximos horários livres:</p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {suggestions.map((o) => (
                                    <button
                                      key={`${o.date}-${o.time}`}
                                      type="button"
                                      onClick={() => pickSuggestion(o)}
                                      className="slot rounded-full px-4 py-2.5 text-sm font-bold"
                                    >
                                      {o.date === date ? formatSlot(o.time) : `${formatDateMedium(o.date)} · ${formatSlot(o.time)}`}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            ) : null}
                          </div>
                        )}
                        {slotsError ? (
                          <ErrorBox message={slotsError} onRetry={() => void loadSlots(date)} />
                        ) : slotsLoading || !slots ? (
                          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                            {Array.from({ length: 9 }, (_, i) => (
                              <Skeleton key={i} className="h-14 rounded-full bg-porcelana/[0.05]" />
                            ))}
                          </div>
                        ) : available.length === 0 ? (
                          <div className="flex flex-col items-center gap-4 rounded-2xl bg-porcelana/[0.03] px-6 py-10 text-center">
                            <CalendarX className="size-10 text-champ/70" strokeWidth={1.4} />
                            <p className="font-display text-2xl text-porcelana">Sem horários livres nesta data</p>
                            <p className="max-w-sm text-sm text-porcelana/65">Escolha outro dia ou fale com a equipe pelo WhatsApp para verificar um encaixe.</p>
                            <div className="flex flex-col gap-2 sm:flex-row">
                              <Button onClick={() => goTo(1)} icon={<CalendarDays className="size-4" />}>
                                Escolher outra data
                              </Button>
                              <Button href={clinicWhatsAppUrl()} variant="outline" icon={<WhatsAppIcon className="size-4" />}>
                                WhatsApp
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="grid gap-7">
                            {[
                              { label: 'Manhã', slots: morning },
                              { label: 'Tarde', slots: afternoon },
                            ]
                              .filter((g) => g.slots.length)
                              .map((group) => (
                                <div key={group.label}>
                                  <p className="label-caps mb-3 flex items-center gap-2 text-[0.62rem] text-champ">
                                    <Clock className="size-3.5" />
                                    {group.label}
                                  </p>
                                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-5" role="radiogroup" aria-label={`Horários — ${group.label}`}>
                                    {group.slots.map((slot, i) => {
                                      const selected = slot === time
                                      return (
                                        <button
                                          key={slot}
                                          type="button"
                                          role="radio"
                                          aria-checked={selected}
                                          onClick={() => selectTime(slot)}
                                          style={{ animationDelay: `${i * 35}ms` }}
                                          className={cn('slot slot-in h-14 rounded-full text-base font-bold tracking-wide', selected && 'is-selected')}
                                        >
                                          {formatSlot(slot)}
                                        </button>
                                      )
                                    })}
                                  </div>
                                </div>
                              ))}
                            <p className="text-xs text-porcelana/60">
                              Aparecem apenas os horários livres. Duração estimada: {procedure ? `${procedure.duration_min} min` : '—'}.
                            </p>
                          </div>
                        )}
                      </StepShell>
                    )}

                    {step === 3 && (
                      <StepShell title="Seus dados" subtitle="Seus dados são usados apenas para confirmar e organizar o seu atendimento.">
                        <form
                          className="grid gap-5"
                          onSubmit={(e) => {
                            e.preventDefault()
                            next()
                          }}
                          noValidate
                        >
                          <Field id="booking-name" label="Nome completo" error={detailsTouched ? nameError : null}>
                            <Input
                              id="booking-name"
                              value={name}
                              onChange={(e) => setName(e.target.value)}
                              onBlur={() => name && setDetailsTouched(true)}
                              placeholder="Nome e sobrenome"
                              autoComplete="name"
                              maxLength={120}
                              aria-invalid={detailsTouched && Boolean(nameError)}
                            />
                          </Field>
                          <Field id="booking-phone" label="WhatsApp (com DDD)" error={detailsTouched ? phoneError : null}>
                            <Input
                              id="booking-phone"
                              value={phone}
                              onChange={(e) => setPhone(formatPhone(e.target.value))}
                              placeholder="(83) 9 0000-0000"
                              inputMode="tel"
                              autoComplete="tel-national"
                              aria-invalid={detailsTouched && Boolean(phoneError)}
                            />
                          </Field>
                          <Field id="booking-notes" label="Observação (opcional)" error={notesError} hint={`${notes.length}/${NOTES_MAX}`}>
                            <Textarea
                              id="booking-notes"
                              value={notes}
                              onChange={(e) => setNotes(e.target.value)}
                              placeholder="Conte o que você sente ou deseja tratar, alergias ou outra informação importante."
                              rows={4}
                              maxLength={NOTES_MAX + 50}
                            />
                          </Field>
                          {/* anti-robô: fora da tela, sem foco e ignorado por leitores de tela */}
                          <div aria-hidden className="absolute -left-[9999px] top-0 h-px w-px overflow-hidden">
                            <label htmlFor="booking-company">Empresa (não preencha)</label>
                            <input
                              id="booking-company"
                              name="empresa"
                              type="text"
                              tabIndex={-1}
                              autoComplete="off"
                              value={trap}
                              onChange={(e) => setTrap(e.target.value)}
                            />
                          </div>
                          <div className="grid gap-2">
                            <label
                              htmlFor="booking-consent"
                              className="flex cursor-pointer items-start gap-3 rounded-2xl bg-porcelana/[0.03] p-4 text-sm leading-relaxed text-porcelana/80 shadow-[inset_0_0_0_1px_rgb(248_243_237/0.08)]"
                            >
                              <input
                                id="booking-consent"
                                type="checkbox"
                                checked={consent}
                                onChange={(e) => setConsent(e.target.checked)}
                                aria-invalid={detailsTouched && Boolean(consentError)}
                                aria-describedby={detailsTouched && consentError ? 'booking-consent-error' : undefined}
                                className="mt-0.5 size-5 shrink-0 accent-[var(--rubi)]"
                              />
                              <span>
                                Concordo com o uso do meu nome e WhatsApp pela {CLINIC.name} para confirmar e organizar o meu atendimento, conforme a{' '}
                                <SiteLink to="/privacidade" className="link-u font-semibold text-champ-light">
                                  Política de Privacidade
                                </SiteLink>
                                .
                              </span>
                            </label>
                            {detailsTouched && consentError && (
                              <p id="booking-consent-error" className="field-error text-sm text-destructive" role="alert">
                                {consentError}
                              </p>
                            )}
                          </div>
                          <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
                        </form>
                      </StepShell>
                    )}

                    {step === 4 && procedure && date && time && (
                      <StepShell title="Confira e confirme" subtitle="Revise as informações antes de confirmar o agendamento.">
                        <dl className="divide-y divide-porcelana/10 rounded-2xl bg-porcelana/[0.03] px-5 shadow-[inset_0_0_0_1px_rgb(248_243_237/0.08)]">
                          <ReviewRow icon={Stethoscope} label="Serviço" value={publicProcedureName(procedure.name)} onEdit={() => goTo(0)} />
                          <ReviewRow icon={CalendarDays} label="Data" value={formatDateLong(date)} onEdit={() => goTo(1)} />
                          <ReviewRow icon={Clock} label="Horário" value={formatSlot(time)} onEdit={() => goTo(2)} />
                          <ReviewRow
                            icon={User}
                            label="Paciente"
                            value={
                              <>
                                {name.trim()}
                                <span className="block text-sm font-normal text-porcelana/65">{phone}</span>
                              </>
                            }
                            onEdit={() => goTo(3)}
                          />
                          {notes.trim() && (
                            <div className="py-4 text-sm leading-relaxed text-porcelana/80">
                              <span className="label-caps mb-1 block text-[0.6rem] text-champ">Observação</span>
                              {notes.trim()}
                            </div>
                          )}
                        </dl>
                        <div className="mt-7">
                          <Button
                            onClick={submit}
                            disabled={submitting}
                            size="lg"
                            className="w-full justify-between"
                            icon={submitting ? <LoaderCircle className="size-4 animate-spin" /> : <Check className="size-4" />}
                          >
                            {submitting ? 'Confirmando…' : 'Confirmar agendamento'}
                          </Button>
                        </div>
                        <p className="mt-3 text-center text-xs text-porcelana/60">
                          {isDemoMode
                            ? 'Versão de demonstração: nada é enviado à clínica.'
                            : 'O horário fica reservado e a equipe confirma com você pelo WhatsApp.'}
                        </p>
                      </StepShell>
                    )}
                  </div>
                </div>

                {/* Navegação (computador) */}
                {step > 0 && step < 4 && (
                  <div className="mt-8 hidden items-center justify-between border-t border-porcelana/10 pt-6 sm:flex">
                    <button type="button" onClick={() => goTo(step - 1)} className="link-u inline-flex items-center gap-2 text-sm font-semibold text-porcelana/70 hover:text-porcelana">
                      <ArrowLeft className="size-4" />
                      Voltar
                    </button>
                    {step === 3 && (
                      <Button onClick={next} icon={<ArrowRight className="size-4" />}>
                        Revisar agendamento
                      </Button>
                    )}
                  </div>
                )}
                {step === 4 && (
                  <div className="mt-6 hidden sm:block">
                    <button type="button" onClick={() => goTo(3)} className="link-u inline-flex items-center gap-2 text-sm font-semibold text-porcelana/70 hover:text-porcelana">
                      <ArrowLeft className="size-4" />
                      Voltar
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Resumo lateral */}
          {!summary && (
            <aside className="sticky top-28 hidden lg:block">
              <div className="rounded-[1.75rem] bg-noite-800 p-7 shadow-[inset_0_0_0_1px_rgb(248_243_237/0.08)]">
                <p className="label-caps text-champ">Seu agendamento</p>
                <ul className="mt-6 grid gap-5">
                  <SummaryItem icon={Stethoscope} label="Serviço" value={procedure ? publicProcedureName(procedure.name) : null} />
                  <SummaryItem icon={CalendarDays} label="Data" value={date ? formatDateMedium(date) : null} />
                  <SummaryItem icon={Clock} label="Horário" value={time ? formatSlot(time) : null} />
                  <SummaryItem icon={User} label="Paciente" value={name.trim().length >= 3 ? name.trim() : null} />
                </ul>
              </div>
              <div className="mt-4 rounded-[1.5rem] p-6 shadow-[inset_0_0_0_1px_rgb(248_243_237/0.08)]">
                <p className="font-display text-xl text-porcelana">Prefere conversar?</p>
                <p className="mt-1 text-sm text-porcelana/65">A equipe também agenda pelo WhatsApp.</p>
                <div className="mt-4">
                  <Button href={clinicWhatsAppUrl()} variant="outline" icon={<WhatsAppIcon className="size-4" />}>
                    Chamar no WhatsApp
                  </Button>
                </div>
              </div>
            </aside>
          )}
        </div>
      </section>

      {/* Barra de ações fixa (celular) — fundo sólido, sem desfoque */}
      {!summary && step > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-porcelana/10 bg-noite-900/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => goTo(step - 1)}
              aria-label="Voltar"
              className="grid size-12 shrink-0 place-items-center rounded-full text-porcelana shadow-[inset_0_0_0_1px_rgb(248_243_237/0.2)] active:scale-95"
            >
              <ArrowLeft className="size-5" />
            </button>
            {step === 3 ? (
              <Button onClick={next} className="flex-1 justify-between" icon={<ArrowRight className="size-4" />}>
                Revisar agendamento
              </Button>
            ) : step === 4 ? (
              <Button
                onClick={submit}
                disabled={submitting}
                className="flex-1 justify-between"
                icon={submitting ? <LoaderCircle className="size-4 animate-spin" /> : <Check className="size-4" />}
              >
                {submitting ? 'Confirmando…' : 'Confirmar agendamento'}
              </Button>
            ) : (
              <p className="flex-1 truncate text-sm text-porcelana/65">{step === 1 ? 'Toque em uma data disponível' : 'Toque em um horário livre'}</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function StepShell({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl leading-tight text-porcelana sm:text-4xl">{title}</h2>
          {subtitle && <p className="mt-1.5 text-[15px] text-porcelana/65">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  )
}

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string | null; hint?: string; children: ReactNode }) {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        {hint && <span className="text-xs text-porcelana/60">{hint}</span>}
      </div>
      {children}
      {error && (
        <p className="field-error text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

function ReviewRow({
  icon: Icon,
  label,
  value,
  onEdit,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: ReactNode
  onEdit: () => void
}) {
  return (
    <div className="flex items-center gap-4 py-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-champ/10 text-champ">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <dt className="label-caps text-[0.6rem] text-champ">{label}</dt>
        <dd className="mt-0.5 text-[15px] font-semibold text-porcelana">{value}</dd>
      </div>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Alterar ${label.toLowerCase()}`}
        className="grid size-9 place-items-center rounded-full text-porcelana/50 transition-[background-color,color,scale] hover:bg-champ/10 hover:text-champ-light active:scale-90"
      >
        <Pencil className="size-4" />
      </button>
    </div>
  )
}

function SummaryItem({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string | null }) {
  return (
    <li className="flex items-center gap-4">
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl transition-colors duration-500', value ? 'bg-champ text-noite-900' : 'bg-porcelana/[0.05] text-champ/50')}>
        <Icon className="size-4" />
      </span>
      <span className="min-w-0">
        <span className="label-caps block text-[0.58rem] text-porcelana/55">{label}</span>
        <span className={cn('block truncate font-display text-lg', value ? 'text-porcelana' : 'text-porcelana/40')}>{value ?? 'A definir'}</span>
      </span>
    </li>
  )
}

function ErrorBox({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl bg-destructive/10 px-6 py-8 text-center">
      <p className="text-sm text-porcelana/90">{message}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button onClick={onRetry} variant="outline" icon={<RefreshCw className="size-4" />}>
          Tentar novamente
        </Button>
        <Button href={clinicWhatsAppUrl()} icon={<WhatsAppIcon className="size-4" />}>
          Agendar pelo WhatsApp
        </Button>
      </div>
    </div>
  )
}
