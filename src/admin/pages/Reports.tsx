import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  CalendarX2,
  ChevronLeft,
  ChevronRight,
  Download,
  Minus,
  ReceiptText,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminPageHeader, EmptyState, Panel, STATUS_DOT, StatCard } from '@/admin/components/AdminUi'
import { downloadCsv, money, toCsv } from '@/admin/lib/csv'
import { api } from '@/lib/api'
import { clinicDateOf, clinicNow, formatDateShort, formatMonth } from '@/lib/dates'
import { toApiError } from '@/lib/errors'
import { formatCurrency, formatNumber, formatPhone, padNumber, publicProcedureName } from '@/lib/format'
import { STATUS_LABEL, comandaSubtotal, type Appointment, type AppointmentStatus, type Comanda } from '@/lib/types'
import { cn } from '@/lib/utils'

// ---------------------------------------------------------------------------
// Meses ("AAAA-MM")
// ---------------------------------------------------------------------------
const parseMonth = (key: string) => key.split('-').map(Number) as [number, number]

function shiftMonth(key: string, delta: number) {
  const [y, m] = parseMonth(key)
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

function monthRange(key: string) {
  const [y, m] = parseMonth(key)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { from: `${key}-01`, to: `${key}-${String(last).padStart(2, '0')}` }
}

const monthNameFmt = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' })
const monthName = (key: string) => {
  const [y, m] = parseMonth(key)
  return monthNameFmt.format(new Date(Date.UTC(y, m - 1, 1)))
}

// ---------------------------------------------------------------------------
// Números do mês
// ---------------------------------------------------------------------------
type MonthData = { appointments: Appointment[]; comandas: Comanda[] }
type Row = { key: string; label: string; value: number; other?: boolean }

/** ordem do gráfico de status (validada para daltonismo: verde e vermelho não ficam lado a lado) */
const STATUS_ORDER: AppointmentStatus[] = ['concluido', 'confirmado', 'pendente', 'faltou', 'cancelado']
const TOP = 6

function topRows(map: Map<string, number>): Row[] {
  const rows = [...map.entries()]
    .map(([label, value]) => ({ key: label, label, value }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label, 'pt-BR'))
  if (rows.length <= TOP + 1) return rows
  const rest = rows.slice(TOP).reduce((sum, r) => sum + r.value, 0)
  return [...rows.slice(0, TOP), { key: '__outros__', label: `Outros (${rows.length - TOP})`, value: rest, other: true }]
}

function computeMetrics({ appointments, comandas }: MonthData) {
  const byStatus = Object.fromEntries(STATUS_ORDER.map((s) => [s, 0])) as Record<AppointmentStatus, number>
  const services = new Map<string, number>()
  let site = 0
  for (const a of appointments) {
    byStatus[a.status] += 1
    if (a.source === 'site') site += 1
    if (a.status !== 'cancelado') {
      const name = publicProcedureName(a.procedure_name) || 'Sem serviço'
      services.set(name, (services.get(name) ?? 0) + 1)
    }
  }
  const payments = new Map<string, number>()
  let revenue = 0
  for (const c of comandas) {
    revenue += c.total
    payments.set(c.payment_method, (payments.get(c.payment_method) ?? 0) + c.total)
  }
  const finished = byStatus.concluido + byStatus.faltou
  return {
    total: appointments.length,
    byStatus,
    site,
    booked: appointments.length - byStatus.cancelado,
    missRate: finished ? byStatus.faltou / finished : null,
    revenue,
    comandas: comandas.length,
    ticket: comandas.length ? revenue / comandas.length : null,
    services: topRows(services),
    payments: topRows(payments),
  }
}

/** Agendamentos e comandas do mês e do mês anterior (para a comparação) */
async function loadMonth(key: string) {
  const cur = monthRange(key)
  const prev = monthRange(shiftMonth(key, -1))
  const [a, c, pa, pc] = await Promise.all([
    api.listAppointments(cur),
    api.listComandas(cur),
    api.listAppointments(prev),
    api.listComandas(prev),
  ])
  return { key, cur: { appointments: a, comandas: c }, prev: { appointments: pa, comandas: pc } }
}

const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0)

/** R$ resumido nos cartões a partir de 10 mil ("R$ 12,3 mil"); o valor exato fica no title */
const compactBrl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 })
const tileCurrency = (value: number) => (value >= 10_000 ? compactBrl.format(value) : formatCurrency(value))

/**
 * Relatórios do mês: agendamentos (por status, origem e serviço), faltas, faturamento das
 * comandas (por forma de pagamento) e exportação em CSV para o Excel.
 */
export default function Reports() {
  const current = clinicNow().date.slice(0, 7)
  const [month, setMonth] = useState(current)
  const [data, setData] = useState<{ key: string; cur: MonthData; prev: MonthData } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()

  useEffect(() => {
    let active = true
    loadMonth(month)
      .then((d) => {
        if (!active) return
        setData(d)
        setError(null)
      })
      .catch((err) => active && setError(toApiError(err).message))
    return () => {
      active = false
    }
  }, [month])

  const retry = useCallback(() => {
    loadMonth(month)
      .then((d) => {
        setData(d)
        setError(null)
      })
      .catch((err) => setError(toApiError(err).message))
  }, [month])

  const ready = data?.key === month ? data : null
  const m = useMemo(() => (ready ? computeMetrics(ready.cur) : null), [ready])
  const p = useMemo(() => (ready ? computeMetrics(ready.prev) : null), [ready])
  const prevName = monthName(shiftMonth(month, -1))

  const exportAppointments = useCallback(() => {
    if (!ready) return
    const rows = [...ready.cur.appointments]
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      .map((a) => [
        formatDateShort(a.date),
        a.time,
        a.patient_name,
        formatPhone(a.phone),
        publicProcedureName(a.procedure_name),
        a.duration_min,
        STATUS_LABEL[a.status],
        a.source === 'site' ? 'Site' : 'Painel',
        a.notes ?? '',
      ])
    const csv = toCsv(['Data', 'Horário', 'Paciente', 'WhatsApp', 'Serviço', 'Duração (min)', 'Status', 'Origem', 'Observação'], rows)
    downloadCsv(`agendamentos-${month}.csv`, csv)
    toast.success(`${formatNumber(rows.length)} agendamentos exportados.`)
  }, [ready, month])

  const exportComandas = useCallback(() => {
    if (!ready) return
    const rows = [...ready.cur.comandas]
      .sort((a, b) => a.number - b.number)
      .map((c) => [
        padNumber(c.number),
        formatDateShort(clinicDateOf(c.created_at)),
        c.patient_name,
        c.phone ? formatPhone(c.phone) : '',
        c.items.map((i) => `${i.qty}× ${i.name}`).join(' + '),
        money(comandaSubtotal(c.items)),
        money(c.discount),
        money(c.total),
        c.payment_method,
        c.installments,
      ])
    const csv = toCsv(
      ['Nº', 'Data', 'Paciente', 'WhatsApp', 'Itens', 'Subtotal (R$)', 'Desconto (R$)', 'Total (R$)', 'Forma de pagamento', 'Parcelas'],
      rows,
    )
    downloadCsv(`comandas-${month}.csv`, csv)
    toast.success(`${formatNumber(rows.length)} comandas exportadas.`)
  }, [ready, month])

  // "Relatório do mês (CSV)" na paleta de comandos → baixa os agendamentos assim que carregar
  useEffect(() => {
    if (searchParams.get('exportar') !== '1' || !ready) return
    setSearchParams({}, { replace: true })
    exportAppointments()
  }, [searchParams, setSearchParams, ready, exportAppointments])

  const [y, mo] = parseMonth(month)

  return (
    <div className="grid gap-8">
      <AdminPageHeader
        title="Relatórios"
        description="Resumo do mês: agendamentos, faltas e faturamento das comandas."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={exportAppointments} disabled={!ready}>
              <Download />
              Agendamentos (CSV)
            </Button>
            <Button size="sm" variant="outline" onClick={exportComandas} disabled={!ready}>
              <Download />
              Comandas (CSV)
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button size="icon-sm" variant="outline" aria-label="Mês anterior" onClick={() => setMonth((k) => shiftMonth(k, -1))}>
          <ChevronLeft />
        </Button>
        <h2 className="min-w-[12.5rem] text-center font-display text-2xl font-semibold text-porcelana" aria-live="polite">
          {formatMonth(y, mo)}
        </h2>
        <Button size="icon-sm" variant="outline" aria-label="Próximo mês" onClick={() => setMonth((k) => shiftMonth(k, 1))}>
          <ChevronRight />
        </Button>
        {month !== current && (
          <Button size="sm" variant="ghost" onClick={() => setMonth(current)}>
            Este mês
          </Button>
        )}
      </div>

      {error ? (
        <EmptyState icon={BarChart3} title="Não foi possível carregar" description={error} action={<Button onClick={retry}>Tentar novamente</Button>} />
      ) : !m || !p ? (
        <div className="grid gap-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-72" />
            <Skeleton className="h-72" />
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard index={0} icon={CalendarClock} label="Agendamentos" value={m.total} hint={<Delta cur={m.total} prev={p.total} vs={prevName} />} />
            <StatCard
              index={1}
              icon={CalendarX2}
              label="Faltas"
              value={m.byStatus.faltou}
              hint={m.missRate === null ? 'Sem atendimentos finalizados' : `${Math.round(m.missRate * 100)}% de faltas`}
            />
            <StatCard
              index={2}
              icon={Wallet}
              label="Faturamento"
              value={tileCurrency(m.revenue)}
              title={formatCurrency(m.revenue)}
              hint={<Delta cur={m.revenue} prev={p.revenue} vs={prevName} />}
            />
            <StatCard
              index={3}
              icon={TrendingUp}
              label="Ticket médio"
              value={m.ticket === null ? '—' : tileCurrency(m.ticket)}
              title={m.ticket === null ? undefined : formatCurrency(m.ticket)}
              hint={m.comandas === 1 ? '1 comanda' : `${formatNumber(m.comandas)} comandas`}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel>
              <PanelTitle title="Agendamentos por status" note={m.total ? `${formatNumber(m.total)} no mês` : undefined} />
              {m.total === 0 ? (
                <p className="mt-6 text-sm text-muted-foreground">Nenhum agendamento para {formatMonth(y, mo).toLowerCase()}.</p>
              ) : (
                <>
                  <div
                    role="img"
                    aria-label={STATUS_ORDER.map((s) => `${STATUS_LABEL[s]}: ${m.byStatus[s]}`).join(', ')}
                    className="mt-6 flex h-2 w-full gap-[2px] overflow-hidden rounded-full"
                  >
                    {STATUS_ORDER.filter((s) => m.byStatus[s] > 0).map((s) => (
                      <motion.span
                        key={s}
                        className={cn('h-full min-w-[3px]', STATUS_DOT[s])}
                        style={{ flexGrow: m.byStatus[s], flexBasis: 0 }}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.6 }}
                      />
                    ))}
                  </div>
                  <ul className="mt-5 grid gap-2.5">
                    {STATUS_ORDER.map((s) => (
                      <li key={s} className="flex items-center justify-between gap-3 text-sm">
                        <span className="flex items-center gap-2.5 text-porcelana/85">
                          <span aria-hidden className={cn('size-2.5 rounded-full', STATUS_DOT[s])} />
                          {STATUS_LABEL[s]}
                        </span>
                        <span className="tabular-nums">
                          <span className="font-semibold text-porcelana">{formatNumber(m.byStatus[s])}</span>
                          <span className="inline-block w-12 text-right text-muted-foreground">{pct(m.byStatus[s], m.total)}%</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6 border-t border-champ/10 pt-5">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="text-porcelana/85">Agendados pelo site</span>
                      <span className="font-semibold tabular-nums text-porcelana">{pct(m.site, m.total)}%</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-champ/15" aria-hidden>
                      <motion.div
                        className="h-full origin-left rounded-full bg-champ"
                        style={{ width: `${pct(m.site, m.total)}%` }}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                      />
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {formatNumber(m.site)} pelo site · {formatNumber(m.total - m.site)} lançados no painel
                    </p>
                  </div>
                </>
              )}
            </Panel>

            <Panel>
              <PanelTitle title="Serviços mais procurados" note="sem os cancelados" />
              {m.services.length === 0 ? (
                <p className="mt-6 text-sm text-muted-foreground">Nenhum agendamento para {formatMonth(y, mo).toLowerCase()}.</p>
              ) : (
                <RankedBars
                  rows={m.services}
                  format={formatNumber}
                  describe={(r) => `${r.label}: ${r.value} ${r.value === 1 ? 'agendamento' : 'agendamentos'}, ${pct(r.value, m.booked)}% do total`}
                  share={(r) => `${pct(r.value, m.booked)}% dos agendamentos`}
                />
              )}
            </Panel>

            <Panel>
              <PanelTitle title="Faturamento por forma de pagamento" note={m.comandas ? formatCurrency(m.revenue) : undefined} />
              {m.payments.length === 0 ? (
                <p className="mt-6 text-sm text-muted-foreground">Nenhuma comanda em {formatMonth(y, mo).toLowerCase()}.</p>
              ) : (
                <RankedBars
                  rows={m.payments}
                  format={formatCurrency}
                  describe={(r) => `${r.label}: ${formatCurrency(r.value)}, ${pct(r.value, m.revenue)}% do faturamento`}
                  share={(r) => `${pct(r.value, m.revenue)}% do faturamento`}
                />
              )}
              <p className="mt-6 text-xs text-muted-foreground">Faturamento = soma das comandas emitidas no mês, já com os descontos.</p>
            </Panel>

            <Panel>
              <PanelTitle title="Exportar para o Excel" />
              <div className="mt-5 grid gap-3">
                <ExportButton
                  icon={CalendarClock}
                  title="Agendamentos do mês"
                  description="Data, horário, paciente, WhatsApp, serviço, status e origem."
                  count={ready?.cur.appointments.length ?? 0}
                  onClick={exportAppointments}
                />
                <ExportButton
                  icon={ReceiptText}
                  title="Comandas do mês"
                  description="Número, data, paciente, itens, desconto, total e pagamento."
                  count={ready?.cur.comandas.length ?? 0}
                  onClick={exportComandas}
                />
              </div>
              <p className="mt-5 flex items-start gap-2.5 text-xs text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-champ" />
                Os arquivos têm dados pessoais de pacientes (LGPD): guarde em local seguro e não compartilhe fora da equipe.
              </p>
            </Panel>
          </div>
        </>
      )}
    </div>
  )
}

function PanelTitle({ title, note }: { title: string; note?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className="font-display text-2xl font-semibold text-porcelana">{title}</h2>
      {note && <span className="text-sm text-muted-foreground">{note}</span>}
    </div>
  )
}

/** Variação contra o mês anterior: seta + sinal + cor (subir é bom). */
function Delta({ cur, prev, vs }: { cur: number; prev: number; vs: string }) {
  if (!prev) return <span>{cur ? `Sem base em ${vs}` : 'Sem movimento'}</span>
  const change = Math.round(((cur - prev) / prev) * 100)
  if (change === 0)
    return (
      <span className="inline-flex items-center gap-1">
        <Minus className="size-3" />
        Igual a {vs}
      </span>
    )
  const up = change > 0
  return (
    <span className="inline-flex items-center gap-1">
      <span className={cn('inline-flex items-center gap-0.5 font-semibold', up ? 'text-success' : 'text-destructive')}>
        {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
        {up ? '+' : '−'}
        {Math.abs(change)}%
      </span>
      vs. {vs}
    </span>
  )
}

/**
 * Barras horizontais ordenadas (uma cor só): nome, barra e valor em cada linha.
 * No celular a barra desce para baixo do nome. Passar o mouse (ou focar) mostra a fatia do total.
 */
function RankedBars({
  rows,
  format,
  describe,
  share,
}: {
  rows: Row[]
  format: (value: number) => string
  describe: (row: Row) => string
  share: (row: Row) => string
}) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ol className="mt-6 grid gap-4">
      {rows.map((r, i) => (
        <li
          key={r.key}
          tabIndex={0}
          aria-label={describe(r)}
          className="group relative grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-champ/60 focus-visible:ring-offset-4 focus-visible:ring-offset-noite-800 sm:grid-cols-[minmax(7rem,11rem)_1fr_auto]"
        >
          <span aria-hidden className={cn('truncate text-sm', r.other ? 'text-muted-foreground' : 'text-porcelana/85')}>
            {r.label}
          </span>
          <span aria-hidden className="col-span-2 row-start-2 flex h-6 items-center sm:col-span-1 sm:row-start-auto">
            <motion.span
              className={cn(
                'block h-2.5 origin-left rounded-r-[4px] transition-colors duration-300',
                r.other ? 'bg-champ/45 group-hover:bg-champ/60' : 'bg-champ group-hover:bg-champ-light',
              )}
              style={{ width: `max(4px, ${(r.value / max) * 100}%)` }}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.8, delay: 0.05 * i, ease: [0.16, 1, 0.3, 1] }}
            />
          </span>
          <span aria-hidden className="text-right text-sm font-semibold tabular-nums text-porcelana">
            {format(r.value)}
          </span>
          <span
            aria-hidden
            className="pointer-events-none absolute -top-8 right-0 z-10 whitespace-nowrap rounded-md border border-champ/25 bg-noite-950/95 px-2 py-1 text-xs text-porcelana opacity-0 shadow-lg transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            {share(r)}
          </span>
        </li>
      ))}
    </ol>
  )
}

function ExportButton({
  icon: Icon,
  title,
  description,
  count,
  onClick,
}: {
  icon: typeof Download
  title: string
  description: string
  count: number
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={count === 0}
      className="group flex items-center gap-4 rounded-2xl border border-champ/15 bg-white/[0.03] p-4 text-left transition-[border-color,background-color,scale] duration-300 hover:border-champ/45 hover:bg-white/[0.05] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-full border border-champ/30 bg-champ/10 text-champ-light">
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-porcelana">
          {title} <span className="font-normal text-muted-foreground">· {formatNumber(count)}</span>
        </span>
        <span className="block text-sm text-muted-foreground">{description}</span>
      </span>
      <Download className="size-4 shrink-0 text-champ transition-transform duration-300 group-hover:translate-y-0.5" />
    </button>
  )
}
