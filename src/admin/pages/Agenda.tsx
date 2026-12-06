import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import {
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  CalendarRange,
  Clock,
  GanttChartSquare,
  Hourglass,
  List,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  StickyNote,
  Trash2,
  UserRound,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { WhatsAppIcon } from '@/components/brand/icons'
import { AdminPageHeader, EmptyState, StatCard, STATUS_DOT } from '@/admin/components/AdminUi'
import { AgendaTimeline } from '@/admin/components/AgendaTimeline'
import { AgendaWeek } from '@/admin/components/AgendaWeek'
import { AppointmentFormDialog } from '@/admin/components/AppointmentFormDialog'
import { useSchedule } from '@/hooks/useSchedule'
import { api } from '@/lib/api'
import { addDays, clinicNow, formatDateLong, formatDateShort, startOfWeek } from '@/lib/dates'
import { toApiError } from '@/lib/errors'
import { formatPhone, publicProcedureName } from '@/lib/format'
import { haptic } from '@/lib/motion'
import { DEFAULT_SCHEDULE, formatSlot, isClosedDay, type ScheduleSettings } from '@/lib/schedule'
import {
  APPOINTMENT_STATUSES,
  STATUS_LABEL,
  occupiesSlot,
  type Appointment,
  type AppointmentStatus,
  type BlockedSlot,
  type Procedure,
} from '@/lib/types'
import { appointmentMessage, patientWhatsAppUrl } from '@/lib/whatsapp'
import { cn } from '@/lib/utils'

type View = 'hoje' | 'semana' | 'todos'
type Layout = 'lista' | 'dia' | 'semana'
type DialogState = { open: boolean; appointment: Appointment | null; initial?: { date: string; time: string } | null }

const LAYOUT_KEY = 'sorrir-agenda-layout'
const UNDO_MS = 5000

const byDateTime = (a: Appointment, b: Appointment) => (a.date + a.time).localeCompare(b.date + b.time)

function readLayout(): Layout {
  try {
    const v = localStorage.getItem(LAYOUT_KEY)
    return v === 'dia' || v === 'semana' ? v : 'lista'
  } catch {
    return 'lista'
  }
}

/** Relógio da clínica que atualiza sozinho (fuso de São Bento – PB). */
function useClinicClock() {
  const [now, setNow] = useState(() => clinicNow())
  useEffect(() => {
    const id = window.setInterval(() => setNow(clinicNow()), 15000)
    return () => window.clearInterval(id)
  }, [])
  return now
}

/** Primeiro dia com expediente a partir de hoje (pula domingo/dia fechado) */
function firstOpenDayFrom(settings: ScheduleSettings, today: string) {
  for (let i = 0; i < 14; i++) if (!isClosedDay(settings, addDays(today, i))) return addDays(today, i)
  return today
}

export default function Agenda() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [layout, setLayout] = useState<Layout>(readLayout)
  const [view, setView] = useState<View>(() => (searchParams.get('busca') ? 'todos' : 'hoje'))
  const [search, setSearch] = useState(() => searchParams.get('busca') ?? '')
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | 'todos'>('todos')
  const [appointments, setAppointments] = useState<Appointment[] | null>(null)
  const [blocks, setBlocks] = useState<BlockedSlot[]>([])
  const [error, setError] = useState<string | null>(null)
  const [procedures, setProcedures] = useState<Procedure[]>([])
  const [dialog, setDialog] = useState<DialogState>(() => ({ open: searchParams.get('novo') === '1', appointment: null }))
  const [refreshing, setRefreshing] = useState(false)
  const clock = useClinicClock()
  const today = clock.date
  const schedule = useSchedule()
  const settings = schedule ?? DEFAULT_SCHEDULE
  // O dia abre no primeiro dia com expediente (pula domingo/feriado fechado)
  const [pickedDay, setDay] = useState<string | null>(null)
  const firstOpenDay = firstOpenDayFrom(settings, today)
  const day = pickedDay && pickedDay >= today ? pickedDay : firstOpenDay
  const [weekStart, setWeekStart] = useState(() => startOfWeek(clinicNow().date))
  const whatsappMessage = useCallback((a: Appointment) => appointmentMessage(a, today, addDays(today, 1)), [today])
  const pendingDeletes = useRef(new Map<string, { timer: number; appointment: Appointment }>())

  // Links da paleta de comandos (?busca=… / ?novo=1) com a página já aberta: ajusta o estado na renderização
  const paramsKey = searchParams.toString()
  const [lastParamsKey, setLastParamsKey] = useState(paramsKey)
  if (paramsKey !== lastParamsKey) {
    setLastParamsKey(paramsKey)
    const busca = searchParams.get('busca')
    if (busca) {
      setSearch(busca)
      setView('todos')
      setLayout('lista')
    }
    if (searchParams.get('novo') === '1') setDialog({ open: true, appointment: null })
  }
  // …e limpa da URL os parâmetros já usados
  useEffect(() => {
    if (searchParams.has('busca') || searchParams.has('novo')) setSearchParams({}, { replace: true })
  }, [searchParams, setSearchParams])

  function changeLayout(next: Layout) {
    setLayout(next)
    haptic(8)
    try {
      localStorage.setItem(LAYOUT_KEY, next)
    } catch {
      /* ignore */
    }
  }

  const range = useMemo(() => {
    if (layout === 'dia') return { from: today, to: addDays(today, 13) }
    if (layout === 'semana') return { from: weekStart, to: addDays(weekStart, 6) }
    if (view === 'hoje') return { from: today, to: today }
    if (view === 'semana') return { from: today, to: addDays(today, 6) }
    return undefined
  }, [layout, view, today, weekStart])

  const load = useCallback(async () => {
    const [list, blockList] = await Promise.all([
      api.listAppointments(range),
      layout === 'lista' ? Promise.resolve([] as BlockedSlot[]) : api.listBlocks(range?.from ?? today),
    ])
    // esconde o que está na janela de "desfazer exclusão"
    return { list: list.filter((a) => !pendingDeletes.current.has(a.id)), blockList }
  }, [range, layout, today])

  const refresh = useCallback(async () => {
    try {
      const { list, blockList } = await load()
      setAppointments(list)
      setBlocks(blockList)
      setError(null)
    } catch (err) {
      setError(toApiError(err).message)
    }
  }, [load])

  // Recarrega ao trocar de aba/visualização
  useEffect(() => {
    let active = true
    load()
      .then(({ list, blockList }) => {
        if (!active) return
        setAppointments(list)
        setBlocks(blockList)
        setError(null)
      })
      .catch((err) => active && setError(toApiError(err).message))
    return () => {
      active = false
    }
  }, [load])

  useEffect(() => {
    api
      .listProcedures()
      .then(setProcedures)
      .catch(() => undefined)
  }, [])

  // Tempo real: novos agendamentos chegam sozinhos
  useEffect(() => {
    return api.subscribeAppointments((event) => {
      if (event.type === 'INSERT' && event.record) {
        haptic([10, 30, 10])
        toast.success('Novo agendamento!', {
          description: `${event.record.patient_name} · ${formatDateShort(event.record.date)} às ${formatSlot(event.record.time)}`,
        })
      }
      void refresh()
    })
  }, [refresh])

  // Ao sair da página, conclui as exclusões que ainda estavam na janela de "desfazer"
  useEffect(() => {
    const pending = pendingDeletes.current
    return () => {
      for (const [id, p] of pending) {
        window.clearTimeout(p.timer)
        void api.deleteAppointment(id).catch(() => undefined)
      }
      pending.clear()
    }
  }, [])

  async function manualRefresh() {
    setRefreshing(true)
    await refresh()
    setRefreshing(false)
  }

  async function changeStatus(a: Appointment, status: AppointmentStatus, undoable = true) {
    const previous = a.status
    if (previous === status) return
    setAppointments((list) => list?.map((x) => (x.id === a.id ? { ...x, status } : x)) ?? null)
    haptic(8)
    try {
      await api.updateAppointment(a.id, { status })
      if (undoable) {
        toast.success(`${STATUS_LABEL[status]}: ${a.patient_name}`, {
          action: { label: 'Desfazer', onClick: () => void changeStatus({ ...a, status }, previous, false) },
        })
      }
    } catch (err) {
      setAppointments((list) => list?.map((x) => (x.id === a.id ? { ...x, status: previous } : x)) ?? null)
      toast.error(toApiError(err).message)
    }
  }

  /** Exclusão com "Desfazer": some na hora e só é apagada de verdade após 5 s. */
  function remove(a: Appointment) {
    setAppointments((list) => list?.filter((x) => x.id !== a.id) ?? null)
    haptic(12)
    const timer = window.setTimeout(async () => {
      pendingDeletes.current.delete(a.id)
      try {
        await api.deleteAppointment(a.id)
      } catch (err) {
        toast.error(toApiError(err).message)
        setAppointments((list) => (list ? [...list, a].sort(byDateTime) : list))
      }
    }, UNDO_MS)
    pendingDeletes.current.set(a.id, { timer, appointment: a })
    toast('Agendamento excluído', {
      description: `${a.patient_name} · ${formatDateShort(a.date)} às ${formatSlot(a.time)}`,
      duration: UNDO_MS,
      action: {
        label: 'Desfazer',
        onClick: () => {
          const pending = pendingDeletes.current.get(a.id)
          if (!pending) return
          window.clearTimeout(pending.timer)
          pendingDeletes.current.delete(a.id)
          setAppointments((list) => (list ? [...list, a].sort(byDateTime) : [a]))
          toast.success('Exclusão desfeita')
        },
      },
    })
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const digits = q.replace(/\D/g, '')
    return (appointments ?? []).filter((a) => {
      if (statusFilter !== 'todos' && a.status !== statusFilter) return false
      if (!q) return true
      return a.patient_name.toLowerCase().includes(q) || (digits.length >= 3 && a.phone.includes(digits))
    })
  }, [appointments, statusFilter, search])

  const groups = useMemo(() => {
    const map = new Map<string, Appointment[]>()
    for (const a of filtered) map.set(a.date, [...(map.get(a.date) ?? []), a])
    const entries = [...map.entries()]
    if (view === 'todos') {
      const upcoming = entries.filter(([d]) => d >= today).sort(([a], [b]) => a.localeCompare(b))
      const past = entries.filter(([d]) => d < today).sort(([a], [b]) => b.localeCompare(a))
      return [...upcoming, ...past]
    }
    return entries.sort(([a], [b]) => a.localeCompare(b))
  }, [filtered, view, today])

  const stats = useMemo(() => {
    const list = appointments ?? []
    const active = list.filter((a) => occupiesSlot(a.status))
    const next = active
      .filter((a) => a.date > clock.date || (a.date === clock.date && a.time >= clock.time))
      .sort(byDateTime)[0]
    return {
      total: active.length,
      pending: list.filter((a) => a.status === 'pendente').length,
      confirmed: list.filter((a) => a.status === 'confirmado').length,
      next,
    }
  }, [appointments, clock])

  const viewLabel =
    layout === 'dia' ? 'em 14 dias' : layout === 'semana' ? 'na semana' : view === 'hoje' ? 'hoje' : view === 'semana' ? 'nos próximos 7 dias' : 'no total'
  const greeting = clock.minutes < 12 * 60 ? 'Bom dia' : clock.minutes < 18 * 60 ? 'Boa tarde' : 'Boa noite'

  return (
    <div className="grid gap-8">
      <AdminPageHeader
        title="Agenda"
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{greeting}!</span>
            <span className="text-porcelana/40">·</span>
            <span>{formatDateLong(today)}</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-champ/20 px-2.5 py-0.5 font-semibold tabular-nums text-champ-light">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-success/70" />
                <span className="relative inline-flex size-1.5 rounded-full bg-success" />
              </span>
              {clock.time}
            </span>
          </span>
        }
        actions={
          <>
            <Button variant="outline" size="sm" onClick={manualRefresh} disabled={refreshing}>
              <RefreshCw className={cn(refreshing && 'animate-spin')} />
              Atualizar
            </Button>
            <Button size="sm" onClick={() => setDialog({ open: true, appointment: null })}>
              <Plus />
              Novo agendamento
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} icon={CalendarDays} label="Agendamentos" value={stats.total} hint={`ativos ${viewLabel}`} />
        <StatCard index={1} icon={Hourglass} label="Pendentes" value={stats.pending} hint="aguardando confirmação" />
        <StatCard index={2} icon={CalendarCheck} label="Confirmados" value={stats.confirmed} hint={viewLabel} />
        <StatCard
          index={3}
          icon={Clock}
          label="Próximo"
          value={stats.next ? formatSlot(stats.next.time) : '—'}
          hint={
            stats.next
              ? `${stats.next.patient_name} · ${formatDateShort(stats.next.date)}`
              : layout === 'lista' && view === 'todos'
                ? 'nenhum horário à frente'
                : `nenhum horário à frente ${viewLabel}`
          }
        />
      </div>

      {/* Lista × Linha do tempo */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex rounded-full border border-champ/20 bg-white/[0.03] p-1" role="radiogroup" aria-label="Visualização da agenda">
            {(
              [
                ['lista', 'Lista', List],
                ['dia', 'Dia', GanttChartSquare],
                ['semana', 'Semana', CalendarRange],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={layout === value}
                onClick={() => changeLayout(value)}
                className={cn(
                  'relative isolate inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-[color,scale] duration-500 ease-lux active:scale-[0.97]',
                  layout === value ? 'text-noite' : 'text-porcelana/70 hover:text-porcelana',
                )}
              >
                {layout === value && (
                  <motion.span layoutId="agenda-layout" className="absolute inset-0 -z-10 rounded-full bg-champ-gradient" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
                )}
                <Icon className="size-4" />
                {label}
              </button>
            ))}
          </div>
          {layout === 'lista' && (
            <Tabs value={view} onValueChange={(v) => setView(v as View)}>
              <TabsList>
                <TabsTrigger value="hoje">Hoje</TabsTrigger>
                <TabsTrigger value="semana">Semana</TabsTrigger>
                <TabsTrigger value="todos">Todos</TabsTrigger>
              </TabsList>
            </Tabs>
          )}
        </div>
        {layout === 'lista' && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-champ/70" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar nome ou telefone" className="h-10 pl-11" aria-label="Buscar paciente" />
            </div>
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as AppointmentStatus | 'todos')}>
              <SelectTrigger size="sm" className="h-10 sm:w-48" aria-label="Filtrar por status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os status</SelectItem>
                {APPOINTMENT_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {error ? (
        <EmptyState icon={RefreshCw} title="Não foi possível carregar a agenda" description={error} action={<Button onClick={manualRefresh}>Tentar novamente</Button>} />
      ) : !appointments || !schedule ? (
        <div className="grid gap-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : layout === 'semana' ? (
        <AgendaWeek
          settings={settings}
          today={today}
          weekStart={weekStart}
          onWeekChange={setWeekStart}
          appointments={appointments}
          blocks={blocks}
          onCreate={(date, time) => {
            haptic(8)
            setDialog({ open: true, appointment: null, initial: { date, time } })
          }}
          onOpen={(a) => setDialog({ open: true, appointment: a })}
        />
      ) : layout === 'dia' ? (
        <AgendaTimeline
          settings={settings}
          today={today}
          day={day}
          onDayChange={setDay}
          appointments={appointments}
          blocks={blocks}
          onCreate={(date, time) => {
            haptic(8)
            setDialog({ open: true, appointment: null, initial: { date, time } })
          }}
          onOpen={(a) => setDialog({ open: true, appointment: a })}
          onStatus={(a, s) => void changeStatus(a, s)}
          whatsappMessage={whatsappMessage}
        />
      ) : groups.length === 0 ? (
        <EmptyState
          icon={CalendarPlus}
          title={appointments.length ? 'Nenhum resultado para o filtro' : `Nenhum agendamento ${viewLabel}`}
          description="Os agendamentos feitos pelo site aparecem aqui automaticamente."
          action={
            <Button variant="outline" onClick={() => setDialog({ open: true, appointment: null })}>
              <Plus />
              Lançar agendamento
            </Button>
          }
        />
      ) : (
        <div className="grid gap-8">
          {groups.map(([date, items]) => (
            <section key={date} aria-label={formatDateLong(date)}>
              <h2 className="mb-3 flex items-center gap-3 text-sm font-bold uppercase tracking-[0.18em] text-champ/90">
                {date === today ? 'Hoje · ' : ''}
                {formatDateLong(date)}
                <span className="h-px flex-1 bg-champ/15" />
                <span className="font-sans text-xs normal-case tracking-normal text-muted-foreground">
                  {items.length} {items.length === 1 ? 'paciente' : 'pacientes'}
                </span>
              </h2>
              <ul className="grid gap-3">
                <AnimatePresence initial={false}>
                  {items.map((a) => (
                    <motion.li
                      key={a.id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -24, transition: { duration: 0.25 } }}
                      className={cn(
                        'border-champ-gradient lift grid gap-4 rounded-2xl bg-noite-800/60 p-4 sm:grid-cols-[88px_1fr_auto] sm:items-center sm:p-5',
                        !occupiesSlot(a.status) && 'opacity-60',
                      )}
                    >
                      <div className="flex items-center gap-3 sm:flex-col sm:items-start sm:gap-1">
                        <span className="font-display text-3xl font-semibold leading-none text-champ-light">{formatSlot(a.time)}</span>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                          <span className={cn('size-1.5 rounded-full', STATUS_DOT[a.status])} />
                          {STATUS_LABEL[a.status]}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-[16px] font-bold text-porcelana">
                          <UserRound className="size-4 shrink-0 text-champ/80" />
                          <span className="truncate">{a.patient_name}</span>
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {formatPhone(a.phone)} · <span className="text-porcelana/80">{publicProcedureName(a.procedure_name)}</span> ·{' '}
                          {a.duration_min} min{a.source === 'site' ? ' · pelo site' : ''}
                        </p>
                        {a.notes && (
                          <p className="mt-2 flex items-start gap-2 text-sm text-porcelana/70">
                            <StickyNote className="mt-0.5 size-3.5 shrink-0 text-champ/70" />
                            <span className="line-clamp-2">{a.notes}</span>
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                        <Select value={a.status} onValueChange={(v) => void changeStatus(a, v as AppointmentStatus)}>
                          <SelectTrigger size="sm" className="h-9 w-[150px]" aria-label={`Status de ${a.patient_name}`}>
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
                        <Button asChild size="icon-sm" variant="whatsapp" aria-label={`WhatsApp de ${a.patient_name}`} title="WhatsApp do paciente">
                          <a href={patientWhatsAppUrl(a.phone, whatsappMessage(a))} target="_blank" rel="noopener noreferrer">
                            <WhatsAppIcon className="size-4" />
                          </a>
                        </Button>
                        <Button asChild size="icon-sm" variant="outline" aria-label="Gerar comanda" title="Gerar comanda">
                          <Link to={`/admin/comandas/nova?agendamento=${a.id}`}>
                            <Receipt />
                          </Link>
                        </Button>
                        <Button size="icon-sm" variant="outline" aria-label="Editar agendamento" title="Editar / remarcar" onClick={() => setDialog({ open: true, appointment: a })}>
                          <Pencil />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Excluir agendamento"
                          title="Excluir (pode desfazer)"
                          className="text-porcelana/50 hover:text-destructive"
                          onClick={() => remove(a)}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}
        </div>
      )}

      <AppointmentFormDialog
        open={dialog.open}
        appointment={dialog.appointment}
        initial={dialog.initial}
        settings={settings}
        procedures={procedures}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        onSaved={() => void refresh()}
      />
    </div>
  )
}
