import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { AlertTriangle, CheckCircle2, Clock, CopyCheck, LoaderCircle, RotateCcw, Save, Settings2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AdminPageHeader, EmptyState, Panel } from '@/admin/components/AdminUi'
import { invalidateSchedule } from '@/hooks/useSchedule'
import { api } from '@/lib/api'
import { timeToMinutes } from '@/lib/dates'
import { toApiError } from '@/lib/errors'
import {
  WEEKDAY_NAMES_FULL,
  hoursSummary,
  minutesToTime,
  validateSchedule,
  type DayHours,
  type ScheduleSettings,
} from '@/lib/schedule'
import { cn } from '@/lib/utils'

/** ordem de exibição: segunda → domingo */
const ORDER = [1, 2, 3, 4, 5, 6, 0]

const INTERVALS = [10, 15, 20, 30, 40, 45, 60, 90]
const ADVANCE: [number, string][] = [
  [0, 'Sem antecedência'],
  [30, '30 minutos'],
  [60, '1 hora'],
  [120, '2 horas'],
  [180, '3 horas'],
  [240, '4 horas'],
  [720, '12 horas'],
  [1440, '1 dia'],
  [2880, '2 dias'],
]

const clone = (s: ScheduleSettings): ScheduleSettings => ({ ...s, days: s.days.map((d) => ({ ...d })) })

/** Sugestão de intervalo ao ligar: 12h–14h se couber; senão, uma hora no meio do expediente. */
function defaultBreak(d: DayHours): [string, string] {
  const s = timeToMinutes(d.start)
  const e = timeToMinutes(d.end)
  if (s < 12 * 60 && e > 14 * 60) return ['12:00', '14:00']
  const mid = Math.round((s + e) / 2 / 30) * 30
  return [minutesToTime(Math.max(s + 30, mid - 30)), minutesToTime(Math.min(e - 30, mid + 30))]
}

/**
 * Horários: expediente de cada dia (com intervalo) e regras do agendamento online.
 * Salvar publica o horário no site (rodapé, contato e agendamento) — enquanto isso não acontece,
 * o site mostra "[PREENCHER]" no lugar do horário.
 */
export default function Schedule() {
  const [saved, setSaved] = useState<ScheduleSettings | null>(null)
  const [draft, setDraft] = useState<ScheduleSettings | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    api
      .getSchedule()
      .then((s) => {
        if (!active) return
        setSaved(clone(s))
        setDraft(clone(s))
        setError(null)
      })
      .catch((err) => active && setError(toApiError(err).message))
    return () => {
      active = false
    }
  }, [])

  const retry = useCallback(() => {
    api
      .getSchedule()
      .then((s) => {
        setSaved(clone(s))
        setDraft(clone(s))
        setError(null)
      })
      .catch((err) => setError(toApiError(err).message))
  }, [])

  const dirty = useMemo(() => Boolean(saved && draft && JSON.stringify(saved) !== JSON.stringify(draft)), [saved, draft])
  const problem = draft ? validateSchedule(draft) : null
  const summary = useMemo(() => (draft ? hoursSummary(draft) : []), [draft])

  // Avisa antes de sair da página com alterações não salvas
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  function setRule<K extends keyof ScheduleSettings>(key: K, value: ScheduleSettings[K]) {
    setDraft((d) => (d ? { ...d, [key]: value } : d))
  }

  function setDay(weekday: number, patch: Partial<DayHours>) {
    setDraft((d) => (d ? { ...d, days: d.days.map((x) => (x.weekday === weekday ? { ...x, ...patch } : x)) } : d))
  }

  function toggleBreak(day: DayHours, on: boolean) {
    if (!on) return setDay(day.weekday, { breakStart: null, breakEnd: null })
    const [breakStart, breakEnd] = defaultBreak(day)
    setDay(day.weekday, { breakStart, breakEnd })
  }

  function copyToOpenDays(source: DayHours) {
    setDraft((d) =>
      d
        ? {
            ...d,
            days: d.days.map((x) =>
              x.open && x.weekday !== source.weekday
                ? { ...x, start: source.start, end: source.end, breakStart: source.breakStart, breakEnd: source.breakEnd }
                : x,
            ),
          }
        : d,
    )
    toast.success(`Horário de ${WEEKDAY_NAMES_FULL[source.weekday].toLowerCase()} copiado para os outros dias abertos.`, {
      description: 'Confira e salve para publicar.',
    })
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!draft) return
    const message = validateSchedule(draft)
    if (message) return toast.error(message)
    setSaving(true)
    try {
      await api.saveSchedule(draft)
      invalidateSchedule()
      const next = { ...clone(draft), hoursConfirmed: true }
      setSaved(next)
      setDraft(clone(next))
      toast.success('Horários salvos.', { description: 'O site já mostra o novo horário e só oferece estes horários no agendamento.' })
    } catch (err) {
      toast.error(toApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  if (error) {
    return (
      <div className="grid gap-8">
        <AdminPageHeader title="Horários" />
        <EmptyState icon={Clock} title="Não foi possível carregar" description={error} action={<Button onClick={retry}>Tentar novamente</Button>} />
      </div>
    )
  }

  if (!draft || !saved) {
    return (
      <div className="grid gap-8">
        <AdminPageHeader title="Horários" />
        <div className="grid gap-3">
          {Array.from({ length: 7 }, (_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      </div>
    )
  }

  const advanceOptions = ADVANCE.some(([v]) => v === draft.minAdvanceMin)
    ? ADVANCE
    : [...ADVANCE, [draft.minAdvanceMin, `${draft.minAdvanceMin} minutos`] as [number, string]].sort((a, b) => a[0] - b[0])
  const intervalOptions = INTERVALS.includes(draft.slotIntervalMin)
    ? INTERVALS
    : [...INTERVALS, draft.slotIntervalMin].sort((a, b) => a - b)
  const showBar = dirty || !saved.hoursConfirmed

  return (
    <form onSubmit={onSubmit} className="grid gap-8 pb-24">
      <AdminPageHeader
        title="Horários"
        description="Expediente de cada dia e regras do agendamento online. O site oferece só os horários que cabem aqui."
      />

      {saved.hoursConfirmed ? (
        <p className="flex items-start gap-3 rounded-2xl border border-success/25 bg-success/[0.07] p-4 text-sm text-porcelana/85">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
          Horário publicado no site. Mudanças valem para os próximos agendamentos — quem já agendou continua na agenda.
        </p>
      ) : (
        <p className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning/10 p-4 text-sm text-porcelana/90">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
          <span>
            <strong className="font-semibold text-warning">Horário ainda não confirmado.</strong> O site mostra “[PREENCHER]” no lugar do
            horário de funcionamento. Ajuste os dias abaixo com o horário real da clínica e salve para publicar.
          </span>
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Panel className="p-3 sm:p-5">
          <h2 className="px-2 pt-2 font-display text-2xl font-semibold text-porcelana">Expediente</h2>
          <ul className="mt-3 grid gap-2">
            {ORDER.map((wd) => {
              const day = draft.days.find((d) => d.weekday === wd)
              if (!day) return null
              const name = WEEKDAY_NAMES_FULL[wd]
              const hasBreak = Boolean(day.breakStart || day.breakEnd)
              return (
                <li
                  key={wd}
                  className={cn(
                    'grid gap-3 rounded-2xl border p-3 transition-colors sm:p-4',
                    day.open ? 'border-champ/15 bg-white/[0.03]' : 'border-transparent bg-black/15',
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <label className="flex cursor-pointer items-center gap-3">
                      <Switch checked={day.open} onCheckedChange={(open) => setDay(wd, { open })} aria-label={`${name}: aberto`} />
                      <span className={cn('text-[15px] font-bold', day.open ? 'text-porcelana' : 'text-porcelana/45')}>{name}</span>
                    </label>
                    {day.open ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-porcelana/60"
                        onClick={() => copyToOpenDays(day)}
                        title="Copiar este horário para os outros dias abertos"
                      >
                        <CopyCheck />
                        <span className="hidden sm:inline">Copiar para os outros dias</span>
                        <span className="sm:hidden">Copiar</span>
                      </Button>
                    ) : (
                      <span className="text-xs font-semibold uppercase tracking-[0.16em] text-porcelana/40">Fechado</span>
                    )}
                  </div>

                  <AnimatePresence initial={false}>
                    {day.open && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="grid gap-3 overflow-hidden p-0.5 md:grid-cols-2"
                      >
                        <fieldset className="grid gap-1.5">
                          <legend className="mb-1.5 flex h-6 items-center text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Atendimento</legend>
                          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                            <Input type="time" step={300} value={day.start} onChange={(e) => setDay(wd, { start: e.target.value })} aria-label={`${name}: início`} required />
                            <span className="text-sm text-muted-foreground">às</span>
                            <Input type="time" step={300} value={day.end} onChange={(e) => setDay(wd, { end: e.target.value })} aria-label={`${name}: fim`} required />
                          </div>
                        </fieldset>
                        <fieldset className="grid gap-1.5">
                          <legend className="mb-1.5 flex h-6 items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                            <Switch checked={hasBreak} onCheckedChange={(on) => toggleBreak(day, on)} aria-label={`${name}: intervalo`} className="scale-90" />
                            Intervalo
                          </legend>
                          {hasBreak ? (
                            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                              <Input
                                type="time"
                                step={300}
                                value={day.breakStart ?? ''}
                                onChange={(e) => setDay(wd, { breakStart: e.target.value || null })}
                                aria-label={`${name}: início do intervalo`}
                              />
                              <span className="text-sm text-muted-foreground">às</span>
                              <Input
                                type="time"
                                step={300}
                                value={day.breakEnd ?? ''}
                                onChange={(e) => setDay(wd, { breakEnd: e.target.value || null })}
                                aria-label={`${name}: fim do intervalo`}
                              />
                            </div>
                          ) : (
                            <p className="flex h-10 items-center text-sm text-porcelana/45">Sem intervalo</p>
                          )}
                        </fieldset>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              )
            })}
          </ul>
        </Panel>

        <div className="grid h-fit gap-6">
          <Panel>
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-porcelana">
              <Settings2 className="size-5 text-champ" />
              Agendamento online
            </h2>
            <div className="mt-5 grid gap-5">
              <div className="grid gap-2">
                <Label htmlFor="rule-interval">Horários a cada</Label>
                <Select value={String(draft.slotIntervalMin)} onValueChange={(v) => setRule('slotIntervalMin', Number(v))}>
                  <SelectTrigger id="rule-interval">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {intervalOptions.map((m) => (
                      <SelectItem key={m} value={String(m)}>
                        {m} minutos
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Ex.: a cada 30 minutos → 08h, 08h30, 09h… (cada serviço usa a sua duração).</p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="rule-advance">Antecedência mínima</Label>
                <Select value={String(draft.minAdvanceMin)} onValueChange={(v) => setRule('minAdvanceMin', Number(v))}>
                  <SelectTrigger id="rule-advance">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {advanceOptions.map(([v, label]) => (
                      <SelectItem key={v} value={String(v)}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">O site não oferece horários mais próximos que isso.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="rule-window">Agendar até (dias)</Label>
                  <Input
                    id="rule-window"
                    type="number"
                    min={1}
                    max={365}
                    value={draft.bookingWindowDays}
                    onChange={(e) => setRule('bookingWindowDays', Math.round(Number(e.target.value)))}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="rule-max">Por WhatsApp</Label>
                  <Input
                    id="rule-max"
                    type="number"
                    min={1}
                    max={10}
                    value={draft.maxFuturePerPhone}
                    onChange={(e) => setRule('maxFuturePerPhone', Math.round(Number(e.target.value)))}
                    required
                  />
                </div>
              </div>
              <p className="-mt-2 text-xs text-muted-foreground">
                “Agendar até”: quantos dias à frente o calendário do site abre. “Por WhatsApp”: quantos horários futuros um mesmo número pode
                reservar pelo site.
              </p>
            </div>
          </Panel>

          <Panel>
            <h2 className="font-display text-2xl font-semibold text-porcelana">Como aparece no site</h2>
            <ul className="mt-4 grid gap-2.5 text-sm">
              {summary.map((g) => (
                <li key={g.label} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 border-b border-champ/10 pb-2.5 last:border-0 last:pb-0">
                  <span className="font-semibold text-porcelana">{g.label}</span>
                  <span className={g.value === 'Fechado' ? 'text-porcelana/45' : 'text-porcelana/80'}>{g.value}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <AnimatePresence>
        {showBar && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="glass fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-champ/25 p-3 shadow-[0_20px_50px_-20px_rgb(0_0_0/0.9)] sm:inset-x-6 lg:bottom-6 lg:left-[calc(18rem+2.5rem)] lg:right-10"
            role="region"
            aria-label="Salvar horários"
          >
            <p className={cn('min-w-0 flex-1 text-sm', problem ? 'text-warning' : 'text-porcelana/80')} aria-live="polite">
              {problem ?? (dirty ? 'Alterações não salvas.' : 'Confira e salve para publicar o horário no site.')}
            </p>
            <div className="flex items-center gap-2">
              {dirty && (
                <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(clone(saved))}>
                  <RotateCcw />
                  Desfazer
                </Button>
              )}
              <Button type="submit" size="sm" disabled={saving || Boolean(problem)}>
                {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
                {saved.hoursConfirmed ? 'Salvar horários' : 'Salvar e publicar'}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  )
}
