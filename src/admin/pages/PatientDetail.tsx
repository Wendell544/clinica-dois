import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  BellRing,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  CalendarX2,
  Pencil,
  Printer,
  Receipt,
  ReceiptText,
  UserRoundX,
  Wallet,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { WhatsAppIcon } from '@/components/brand/icons'
import { AdminPageHeader, EmptyState, Panel, StatCard, StatusBadge } from '@/admin/components/AdminUi'
import { AppointmentFormDialog } from '@/admin/components/AppointmentFormDialog'
import { PatientFormDialog } from '@/admin/components/PatientFormDialog'
import { useSchedule } from '@/hooks/useSchedule'
import { api } from '@/lib/api'
import { addDays, clinicDateOf, clinicNow, formatDateLong, formatDateMedium, formatDateShort, formatDateTime } from '@/lib/dates'
import { toApiError } from '@/lib/errors'
import { formatCpf, formatCurrency, formatPhone, padNumber, publicProcedureName } from '@/lib/format'
import { DEFAULT_SCHEDULE, formatSlot } from '@/lib/schedule'
import { occupiesSlot, type Appointment, type Patient, type PatientHistory, type Procedure } from '@/lib/types'
import { greetingMessage, patientWhatsAppUrl, reminderMessage } from '@/lib/whatsapp'

/** Idade completa em anos a partir de "AAAA-MM-DD" */
function ageOf(birth: string, today: string) {
  const [by, bm, bd] = birth.split('-').map(Number)
  const [ty, tm, td] = today.split('-').map(Number)
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0)
}

/** Ficha do paciente: dados de cadastro, próximo horário e histórico (agendamentos e comandas). */
export default function PatientDetail() {
  const { id = '' } = useParams()
  const settings = useSchedule() ?? DEFAULT_SCHEDULE
  const now = clinicNow()
  const today = now.date
  const [patient, setPatient] = useState<Patient | null | undefined>(undefined)
  const [history, setHistory] = useState<PatientHistory | null>(null)
  const [procedures, setProcedures] = useState<Procedure[]>([])
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [scheduling, setScheduling] = useState(false)
  const [openAppointment, setOpenAppointment] = useState<Appointment | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([api.getPatient(id), api.getPatientHistory(id)])
      .then(([p, h]) => {
        if (!active) return
        setPatient(p)
        setHistory(h)
        setError(null)
      })
      .catch((err) => active && setError(toApiError(err).message))
    return () => {
      active = false
    }
  }, [id])

  /** Recarrega cadastro e histórico (depois de salvar um agendamento ou o cadastro) */
  const reload = useCallback(() => {
    Promise.all([api.getPatient(id), api.getPatientHistory(id)])
      .then(([p, h]) => {
        setPatient(p)
        setHistory(h)
        setError(null)
      })
      .catch((err) => setError(toApiError(err).message))
  }, [id])

  useEffect(() => {
    let active = true
    api
      .listProcedures()
      .then((list) => active && setProcedures(list))
      .catch(() => {
        /* a lista de serviços é só para o formulário de agendamento */
      })
    return () => {
      active = false
    }
  }, [])

  const summary = useMemo(() => {
    const apps = history?.appointments ?? []
    const done = apps.filter((a) => a.status === 'concluido').length
    const missed = apps.filter((a) => a.status === 'faltou').length
    const spent = (history?.comandas ?? []).reduce((sum, c) => sum + c.total, 0)
    const upcoming = apps
      .filter((a) => occupiesSlot(a.status) && a.status !== 'concluido' && (a.date > today || (a.date === today && a.time >= now.time)))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    return { total: apps.length, done, missed, spent, next: upcoming[0] ?? null, upcomingCount: upcoming.length }
  }, [history, today, now.time])

  if (error) {
    return (
      <div className="grid gap-6">
        <BackLink />
        <EmptyState icon={UserRoundX} title="Não foi possível carregar" description={error} action={<Button onClick={reload}>Tentar novamente</Button>} />
      </div>
    )
  }

  if (patient === undefined || !history) {
    return (
      <div className="grid gap-6">
        <BackLink />
        <Skeleton className="h-14 w-2/3" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-72" />
      </div>
    )
  }

  if (!patient) {
    return (
      <div className="grid gap-6">
        <BackLink />
        <EmptyState
          icon={UserRoundX}
          title="Paciente não encontrado"
          description="O cadastro pode ter sido removido."
          action={
            <Button asChild variant="outline">
              <Link to="/admin/pacientes">Ver pacientes</Link>
            </Button>
          }
        />
      </div>
    )
  }

  const next = summary.next
  const missRate = summary.done + summary.missed > 0 ? Math.round((summary.missed / (summary.done + summary.missed)) * 100) : null

  return (
    <div className="grid gap-8">
      <div className="grid gap-4">
        <BackLink />
        <AdminPageHeader
          title={patient.name}
          description={
            <>
              {formatPhone(patient.phone)}
              {patient.created_at && <> · paciente desde {formatDateShort(clinicDateOf(patient.created_at))}</>}
            </>
          }
          actions={
            <>
              <Button size="sm" onClick={() => setScheduling(true)}>
                <CalendarPlus />
                Novo agendamento
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to={`/admin/comandas/nova?paciente=${patient.id}`}>
                  <Receipt />
                  Nova comanda
                </Link>
              </Button>
              <Button asChild size="sm" variant="whatsapp">
                <a href={patientWhatsAppUrl(patient.phone, greetingMessage(patient.name))} target="_blank" rel="noopener noreferrer">
                  <WhatsAppIcon />
                  WhatsApp
                </a>
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
                <Pencil />
                Editar
              </Button>
            </>
          }
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} icon={CalendarClock} label="Agendamentos" value={summary.total} hint={summary.upcomingCount ? `${summary.upcomingCount} por vir` : 'Nenhum por vir'} />
        <StatCard index={1} icon={CalendarCheck} label="Concluídos" value={summary.done} />
        <StatCard
          index={2}
          icon={CalendarX2}
          label="Faltas"
          value={summary.missed}
          hint={missRate === null ? 'Sem atendimentos ainda' : `${missRate}% de faltas`}
        />
        <StatCard index={3} icon={Wallet} label="Em comandas" value={formatCurrency(summary.spent)} hint={`${history.comandas.length} ${history.comandas.length === 1 ? 'comanda' : 'comandas'}`} />
      </div>

      {next && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col gap-4 rounded-2xl border border-champ/30 bg-champ/[0.07] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-champ">Próximo horário</p>
            <p className="mt-1 font-display text-2xl font-semibold text-porcelana">
              {next.date === today ? 'Hoje' : next.date === addDays(today, 1) ? 'Amanhã' : formatDateLong(next.date)}, às {formatSlot(next.time)}
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {publicProcedureName(next.procedure_name)} · {next.duration_min} min
              <StatusBadge status={next.status} />
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="whatsapp">
              <a href={patientWhatsAppUrl(next.phone, reminderMessage(next, today, addDays(today, 1)))} target="_blank" rel="noopener noreferrer">
                <BellRing />
                Lembrete
              </a>
            </Button>
            <Button size="sm" variant="outline" onClick={() => setOpenAppointment(next)}>
              Abrir
            </Button>
          </div>
        </motion.div>
      )}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Panel className="h-fit">
          <h2 className="font-display text-2xl font-semibold text-porcelana">Cadastro</h2>
          <dl className="mt-5 grid gap-4 text-sm">
            <Field label="WhatsApp">{formatPhone(patient.phone)}</Field>
            <Field label="CPF">{patient.cpf ? formatCpf(patient.cpf) : <Missing />}</Field>
            <Field label="Nascimento">
              {patient.birth_date ? (
                <>
                  {formatDateShort(patient.birth_date)}
                  <span className="text-muted-foreground"> · {ageOf(patient.birth_date, today)} anos</span>
                </>
              ) : (
                <Missing />
              )}
            </Field>
            <Field label="Observações">{patient.notes ? <span className="whitespace-pre-line">{patient.notes}</span> : <Missing />}</Field>
          </dl>
          <Button size="sm" variant="outline" className="mt-6 w-full" onClick={() => setEditing(true)}>
            <Pencil />
            Editar cadastro
          </Button>
        </Panel>

        <Tabs defaultValue="agendamentos">
          <TabsList>
            <TabsTrigger value="agendamentos">
              <CalendarClock />
              Agendamentos ({history.appointments.length})
            </TabsTrigger>
            <TabsTrigger value="comandas">
              <ReceiptText />
              Comandas ({history.comandas.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="agendamentos">
            {history.appointments.length === 0 ? (
              <EmptyState
                icon={CalendarClock}
                title="Nenhum agendamento"
                description="Os agendamentos deste paciente aparecem aqui."
                action={
                  <Button variant="outline" onClick={() => setScheduling(true)}>
                    <CalendarPlus />
                    Agendar
                  </Button>
                }
              />
            ) : (
              <ul className="grid gap-2">
                {history.appointments.map((a) => {
                  const past = a.date < today
                  return (
                    <li key={a.id}>
                      <button
                        type="button"
                        onClick={() => setOpenAppointment(a)}
                        className="grid w-full grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 rounded-2xl border border-champ/12 bg-noite-800/60 p-4 text-left transition-[border-color,background-color,scale] duration-300 hover:border-champ/40 hover:bg-noite-700/60 active:scale-[0.99] sm:grid-cols-[auto_1fr_auto]"
                      >
                        <span className="w-[4.5rem] text-center">
                          <span className="block font-display text-xl font-semibold leading-tight text-porcelana">{formatSlot(a.time)}</span>
                          <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                            {formatDateShort(a.date).slice(0, 5)}
                          </span>
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-porcelana">{publicProcedureName(a.procedure_name)}</span>
                          <span className="block truncate text-sm text-muted-foreground">
                            {formatDateMedium(a.date)} · {a.duration_min} min{a.source === 'site' ? ' · pelo site' : ''}
                            {past && (a.status === 'confirmado' || a.status === 'pendente') ? ' · sem baixa' : ''}
                          </span>
                        </span>
                        <span className="col-span-2 sm:col-span-1">
                          <StatusBadge status={a.status} />
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </TabsContent>

          <TabsContent value="comandas">
            {history.comandas.length === 0 ? (
              <EmptyState
                icon={ReceiptText}
                title="Nenhuma comanda"
                description="As comandas deste paciente aparecem aqui."
                action={
                  <Button asChild variant="outline">
                    <Link to={`/admin/comandas/nova?paciente=${patient.id}`}>
                      <Receipt />
                      Nova comanda
                    </Link>
                  </Button>
                }
              />
            ) : (
              <ul className="grid gap-2">
                {history.comandas.map((c) => (
                  <li
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-champ/12 bg-noite-800/60 p-4"
                  >
                    <Link to={`/admin/comandas/${c.id}`} className="min-w-0 hover:text-champ-light">
                      <span className="block font-display text-xl font-semibold text-champ-light">nº {padNumber(c.number)}</span>
                      <span className="block text-sm text-muted-foreground">
                        {formatDateTime(c.created_at)} · {c.items.length} {c.items.length === 1 ? 'item' : 'itens'}
                      </span>
                    </Link>
                    <span className="flex items-center gap-3">
                      <Badge variant="outline">{c.payment_method}</Badge>
                      <span className="font-display text-xl font-semibold text-porcelana">{formatCurrency(c.total)}</span>
                      <Button asChild size="icon-sm" variant="ghost" aria-label={`Imprimir comanda ${padNumber(c.number)}`}>
                        <Link to={`/admin/comandas/${c.id}/imprimir?formato=a4`}>
                          <Printer />
                        </Link>
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <PatientFormDialog
        open={editing}
        onOpenChange={setEditing}
        patient={patient}
        onSaved={(p) => {
          setPatient(p)
          reload()
        }}
      />
      <AppointmentFormDialog
        open={scheduling || Boolean(openAppointment)}
        onOpenChange={(open) => {
          if (!open) {
            setScheduling(false)
            setOpenAppointment(null)
          }
        }}
        settings={settings}
        procedures={procedures}
        appointment={openAppointment}
        patient={{ name: patient.name, phone: patient.phone }}
        onSaved={reload}
      />
    </div>
  )
}

function BackLink() {
  return (
    <Link to="/admin/pacientes" className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-porcelana/65 transition-colors hover:text-champ-light">
      <ArrowLeft className="size-4" />
      Pacientes
    </Link>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1">
      <dt className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{label}</dt>
      <dd className="text-[15px] text-porcelana">{children}</dd>
    </div>
  )
}

function Missing() {
  return <span className="text-porcelana/40">Não informado</span>
}
