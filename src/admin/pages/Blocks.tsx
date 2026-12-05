import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { Ban, CalendarX, LoaderCircle, Lock, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { AdminPageHeader, EmptyState, Panel } from '@/admin/components/AdminUi'
import { ConfirmDelete } from '@/admin/components/ConfirmDelete'
import { useSchedule } from '@/hooks/useSchedule'
import { api } from '@/lib/api'
import { clinicNow, formatDateLong, formatDateShort, timeToMinutes } from '@/lib/dates'
import { toApiError } from '@/lib/errors'
import { DEFAULT_SCHEDULE, dayHours, formatSlot, isClosedDay } from '@/lib/schedule'
import { occupiesSlot, type BlockedSlot } from '@/lib/types'
import { cn } from '@/lib/utils'

type Mode = 'dia' | 'faixa'

/** "08h às 10h" ou "Dia inteiro" */
const blockLabel = (b: Pick<BlockedSlot, 'start_time' | 'end_time'>) =>
  b.start_time && b.end_time ? `${formatSlot(b.start_time)} às ${formatSlot(b.end_time)}` : 'Dia inteiro'

export default function Blocks() {
  const today = clinicNow().date
  const [blocks, setBlocks] = useState<BlockedSlot[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [date, setDate] = useState(today)
  const [mode, setMode] = useState<Mode>('dia')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const settings = useSchedule() ?? DEFAULT_SCHEDULE

  const fetchBlocks = useCallback(async () => {
    try {
      setBlocks(await api.listBlocks(today))
      setError(null)
    } catch (err) {
      setError(toApiError(err).message)
    }
  }, [today])

  useEffect(() => {
    let active = true
    api
      .listBlocks(today)
      .then((list) => active && setBlocks(list))
      .catch((err) => active && setError(toApiError(err).message))
    return () => {
      active = false
    }
  }, [today])

  const closed = date ? isClosedDay(settings, date) : false
  const hours = date ? dayHours(settings, date) : null
  const dayAlreadyBlocked = (blocks ?? []).some((b) => b.date === date && b.start_time === null)
  const step = Math.max(5, settings.slotIntervalMin) * 60

  function chooseMode(next: Mode) {
    setMode(next)
    // sugere a manhã do dia (o usuário ajusta)
    if (next === 'faixa' && !start && hours?.open) {
      setStart(hours.start)
      setEnd(hours.breakStart ?? hours.end)
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!date) return toast.error('Escolha a data.')
    if (date < today) return toast.error('Escolha uma data a partir de hoje.')
    if (mode === 'faixa') {
      if (!start || !end) return toast.error('Informe o início e o fim do bloqueio.')
      if (timeToMinutes(end) <= timeToMinutes(start)) return toast.error('O fim precisa ser depois do início.')
    }
    const range = mode === 'dia' ? { start_time: null, end_time: null } : { start_time: start, end_time: end }
    setSaving(true)
    try {
      await api.createBlock({ date, ...range, reason: reason.trim() || null })
      // Avisa se já existem pacientes agendados no período bloqueado
      try {
        const sameDay = await api.listAppointments({ from: date, to: date })
        const conflicts = sameDay.filter((a) => {
          if (!occupiesSlot(a.status)) return false
          if (mode === 'dia') return true
          const s0 = timeToMinutes(a.time)
          return s0 < timeToMinutes(end) && s0 + a.duration_min > timeToMinutes(start)
        })
        if (conflicts.length) {
          toast.warning(`Atenção: ${conflicts.length} agendamento(s) neste período`, {
            description: 'O bloqueio não desmarca pacientes. Avise-os pelo WhatsApp e remarque pela Agenda.',
            duration: 9000,
          })
        }
      } catch {
        /* aviso opcional */
      }
      toast.success(mode === 'dia' ? 'Dia bloqueado.' : `Bloqueado das ${formatSlot(start)} às ${formatSlot(end)}.`)
      setReason('')
      await fetchBlocks()
    } catch (err) {
      toast.error(toApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  async function remove(block: BlockedSlot) {
    try {
      await api.deleteBlock(block.id)
      setBlocks((list) => list?.filter((b) => b.id !== block.id) ?? null)
      toast.success('Bloqueio removido.')
    } catch (err) {
      toast.error(toApiError(err).message)
    }
  }

  const grouped = useMemo(() => {
    const map = new Map<string, BlockedSlot[]>()
    for (const b of blocks ?? []) map.set(b.date, [...(map.get(b.date) ?? []), b])
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [blocks])

  return (
    <div className="grid gap-8">
      <AdminPageHeader
        title="Bloqueios"
        description="Feche o dia inteiro (feriados, férias, cursos) ou horários específicos. Eles somem do agendamento online na hora."
      />

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <Panel className="h-fit">
          <h2 className="font-display text-2xl font-semibold text-porcelana">Novo bloqueio</h2>
          <form onSubmit={onSubmit} className="mt-5 grid gap-5">
            <div className="grid gap-2">
              <Label htmlFor="block-date">Data</Label>
              <Input
                id="block-date"
                type="date"
                min={today}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
              {date && <p className="text-xs text-muted-foreground">{formatDateLong(date)}</p>}
            </div>

            <div className="grid gap-2">
              <Label>Tipo</Label>
              <div className="grid grid-cols-2 gap-2 rounded-full border border-champ/20 bg-white/[0.03] p-1" role="radiogroup">
                {(
                  [
                    ['dia', 'Dia inteiro'],
                    ['faixa', 'Faixa de horário'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={mode === value}
                    onClick={() => chooseMode(value)}
                    className={cn(
                      'h-9 rounded-full text-[13px] font-semibold transition-all',
                      mode === value ? 'bg-champ-gradient text-noite shadow' : 'text-porcelana/70 hover:text-porcelana',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <AnimatePresence initial={false}>
              {mode === 'faixa' && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="grid grid-cols-2 gap-3 overflow-hidden p-0.5">
                  <div className="grid gap-2">
                    <Label htmlFor="block-start">Das</Label>
                    <Input id="block-start" type="time" step={step} value={start} onChange={(e) => setStart(e.target.value)} required />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="block-end">Até</Label>
                    <Input id="block-end" type="time" step={step} value={end} onChange={(e) => setEnd(e.target.value)} required />
                  </div>
                  {hours?.open && (
                    <p className="col-span-2 text-xs text-muted-foreground">
                      Expediente deste dia: {formatSlot(hours.start)} às {formatSlot(hours.end)}
                      {hours.breakStart && hours.breakEnd ? ` (intervalo ${formatSlot(hours.breakStart)}–${formatSlot(hours.breakEnd)})` : ''}.
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid gap-2">
              <Label htmlFor="block-reason">Motivo (opcional)</Label>
              <Input id="block-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: Feriado, congresso, manutenção" maxLength={120} />
            </div>

            {closed && (
              <p className="rounded-xl border border-champ/15 bg-white/[0.03] p-3 text-xs text-muted-foreground">
                Neste dia da semana a clínica já não tem expediente (veja Horários).
              </p>
            )}
            {dayAlreadyBlocked && <p className="rounded-xl border border-warning/25 bg-warning/10 p-3 text-xs text-warning">Este dia já está totalmente bloqueado.</p>}

            <Button type="submit" disabled={saving || closed || dayAlreadyBlocked}>
              {saving ? <LoaderCircle className="animate-spin" /> : <Lock />}
              {mode === 'dia' ? 'Bloquear dia inteiro' : 'Bloquear horário'}
            </Button>
          </form>
        </Panel>

        <div>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-[0.18em] text-champ/90">Próximos bloqueios</h2>
          {error ? (
            <EmptyState icon={Ban} title="Não foi possível carregar" description={error} action={<Button onClick={() => void fetchBlocks()}>Tentar novamente</Button>} />
          ) : !blocks ? (
            <div className="grid gap-3">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
          ) : grouped.length === 0 ? (
            <EmptyState icon={CalendarX} title="Nenhum bloqueio programado" description="Todos os horários de atendimento estão abertos para agendamento online." />
          ) : (
            <ul className="grid gap-3">
              <AnimatePresence initial={false}>
                {grouped.map(([day, items]) => (
                  <motion.li
                    key={day}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="border-champ-gradient rounded-2xl bg-noite-800/60 p-4 sm:p-5"
                  >
                    <p className="font-display text-xl font-semibold text-porcelana">{formatDateLong(day)}</p>
                    <ul className="mt-3 grid gap-2">
                      {items.map((b) => (
                        <li key={b.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] px-3 py-2.5">
                          <span className="flex min-w-0 items-center gap-3">
                            <Badge variant={b.start_time ? 'warning' : 'destructive'}>{blockLabel(b)}</Badge>
                            <span className="truncate text-sm text-porcelana/75">{b.reason || 'Sem motivo informado'}</span>
                          </span>
                          <ConfirmDelete
                            title="Remover bloqueio?"
                            description={`${b.start_time ? `A faixa ${blockLabel(b)}` : 'O dia inteiro'} de ${formatDateShort(b.date)} volta a ficar disponível para agendamento online.`}
                            confirmLabel="Remover"
                            onConfirm={() => void remove(b)}
                            trigger={
                              <Button size="icon-sm" variant="ghost" aria-label="Remover bloqueio" className="text-porcelana/50 hover:text-destructive">
                                <Trash2 />
                              </Button>
                            }
                          />
                        </li>
                      ))}
                    </ul>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
