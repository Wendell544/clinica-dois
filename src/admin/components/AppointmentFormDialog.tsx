import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { BellRing, CalendarCheck, LoaderCircle, Receipt } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { WhatsAppIcon } from '@/components/brand/icons'
import { api } from '@/lib/api'
import { addDays, todayISO } from '@/lib/dates'
import { toApiError } from '@/lib/errors'
import { formatPhone, isValidPhone } from '@/lib/format'
import { candidateSlots, formatSlot, type ScheduleSettings } from '@/lib/schedule'
import { APPOINTMENT_STATUSES, STATUS_LABEL, type Appointment, type AppointmentStatus, type Procedure } from '@/lib/types'
import { confirmationMessage, patientWhatsAppUrl, reminderMessage } from '@/lib/whatsapp'

const CUSTOM_TIME = '__custom__'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  settings: ScheduleSettings
  procedures: Procedure[]
  /** Quando informado, edita (remarca) o agendamento */
  appointment?: Appointment | null
  /** Data/horário já escolhidos (ex.: clique num horário livre da agenda) */
  initial?: { date: string; time: string } | null
  /** Paciente já escolhido (ex.: "Novo agendamento" na ficha do paciente) */
  patient?: { name: string; phone: string } | null
  onSaved: () => void
}

/**
 * Novo agendamento manual (telefone, WhatsApp, encaixe) ou edição/remarcação de um existente.
 * O banco recusa dois atendimentos no mesmo horário — o aviso aparece aqui, em português.
 */
export function AppointmentFormDialog({ open, onOpenChange, settings, procedures, appointment, initial, patient, onSaved }: Props) {
  const editing = Boolean(appointment)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [procedureId, setProcedureId] = useState('')
  const [duration, setDuration] = useState(30)
  const [date, setDate] = useState(todayISO())
  const [timeChoice, setTimeChoice] = useState('')
  const [customTime, setCustomTime] = useState('')
  const [status, setStatus] = useState<AppointmentStatus>('confirmado')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  // Preenche o formulário ao abrir (ajuste de estado durante a renderização, sem efeito)
  const [lastOpenKey, setLastOpenKey] = useState<string | null>(null)
  const openKey = open ? (appointment?.id ?? `novo-${initial?.date ?? ''}-${initial?.time ?? ''}-${patient?.phone ?? ''}`) : null
  if (openKey !== lastOpenKey) {
    setLastOpenKey(openKey)
    if (openKey) {
      const startDate = appointment?.date ?? initial?.date ?? todayISO()
      const startTime = appointment?.time ?? initial?.time ?? ''
      const startDuration = appointment?.duration_min ?? settings.slotIntervalMin
      const slots = candidateSlots(settings, startDate, startDuration)
      setName(appointment?.patient_name ?? patient?.name ?? '')
      setPhone(formatPhone(appointment?.phone ?? patient?.phone ?? ''))
      setProcedureId(appointment?.procedure_id ?? '')
      setDuration(startDuration)
      setDate(startDate)
      setTimeChoice(startTime ? (slots.includes(startTime) ? startTime : CUSTOM_TIME) : '')
      setCustomTime(startTime)
      setStatus(appointment?.status ?? 'confirmado')
      setNotes(appointment?.notes ?? '')
    }
  }

  const slots = candidateSlots(settings, date, duration)
  const time = timeChoice === CUSTOM_TIME ? customTime : timeChoice
  const procedure = procedures.find((p) => p.id === procedureId)
  const today = todayISO()
  const info = {
    patient_name: name || appointment?.patient_name || '',
    procedure_name: procedure?.name ?? appointment?.procedure_name ?? 'Avaliação',
    date,
    time: time || appointment?.time || '',
  }

  function chooseProcedure(id: string) {
    setProcedureId(id)
    const p = procedures.find((x) => x.id === id)
    if (p) setDuration(p.duration_min)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (name.trim().length < 2) return toast.error('Informe o nome do paciente.')
    if (!isValidPhone(phone)) return toast.error('Informe um WhatsApp válido com DDD.')
    if (!date) return toast.error('Informe a data.')
    if (!/^\d{2}:\d{2}$/.test(time)) return toast.error('Informe o horário.')
    if (!Number.isFinite(duration) || duration < 5 || duration > 600) return toast.error('A duração deve ficar entre 5 e 600 minutos.')
    setSaving(true)
    try {
      const payload = {
        patient_name: name.trim(),
        phone,
        procedure_id: procedure?.id ?? appointment?.procedure_id ?? null,
        procedure_name: procedure?.name ?? appointment?.procedure_name ?? 'Avaliação',
        date,
        time,
        duration_min: Math.round(duration),
        notes: notes.trim() || null,
        status,
      }
      if (appointment) await api.updateAppointment(appointment.id, payload)
      else await api.createAppointmentAdmin(payload)
      toast.success(editing ? 'Agendamento atualizado.' : 'Agendamento criado.')
      onSaved()
      onOpenChange(false)
    } catch (error) {
      toast.error(toApiError(error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? 'Agendamento' : 'Novo agendamento'}</DialogTitle>
          <DialogDescription>
            {editing
              ? 'Remarque, altere o status ou corrija os dados — e fale com o paciente pelo WhatsApp.'
              : 'Lance agendamentos feitos por telefone/WhatsApp ou encaixes fora da grade.'}
          </DialogDescription>
        </DialogHeader>

        {appointment && (
          <div className="grid gap-2 rounded-2xl border border-champ/15 bg-white/[0.02] p-3 sm:grid-cols-3">
            <Button asChild variant="whatsapp" size="sm">
              <a href={patientWhatsAppUrl(appointment.phone, confirmationMessage(info))} target="_blank" rel="noopener noreferrer">
                <CalendarCheck />
                Confirmação
              </a>
            </Button>
            <Button asChild variant="whatsapp" size="sm">
              <a href={patientWhatsAppUrl(appointment.phone, reminderMessage(info, today, addDays(today, 1)))} target="_blank" rel="noopener noreferrer">
                <BellRing />
                Lembrete
              </a>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to={`/admin/comandas/nova?agendamento=${appointment.id}`}>
                <Receipt />
                Gerar comanda
              </Link>
            </Button>
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground sm:col-span-3">
              <WhatsAppIcon className="size-3 text-champ" />
              As mensagens abrem prontas no WhatsApp — confira e envie.
            </p>
          </div>
        )}

        <form onSubmit={onSubmit} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="ap-name">Paciente</Label>
              <Input id="ap-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome completo" autoComplete="off" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ap-phone">WhatsApp</Label>
              <Input
                id="ap-phone"
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value))}
                placeholder="(83) 9 0000-0000"
                inputMode="tel"
                autoComplete="off"
                required
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
            <div className="grid gap-2">
              <Label htmlFor="ap-procedure">Serviço</Label>
              <Select value={procedureId} onValueChange={chooseProcedure}>
                <SelectTrigger id="ap-procedure">
                  <SelectValue placeholder={appointment?.procedure_name ?? 'Selecione'} />
                </SelectTrigger>
                <SelectContent>
                  {procedures.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                      {!p.active && ' (fora do site)'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ap-duration">Duração (min)</Label>
              <Input
                id="ap-duration"
                type="number"
                min={5}
                max={600}
                step={5}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                required
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="ap-date">Data</Label>
              <Input id="ap-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ap-time">Horário</Label>
              <Select value={timeChoice} onValueChange={setTimeChoice}>
                <SelectTrigger id="ap-time">
                  <SelectValue placeholder={slots.length ? 'Selecione' : 'Encaixe'} />
                </SelectTrigger>
                <SelectContent>
                  {slots.map((s) => (
                    <SelectItem key={s} value={s}>
                      {formatSlot(s)}
                    </SelectItem>
                  ))}
                  <SelectItem value={CUSTOM_TIME}>Outro horário (encaixe)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {timeChoice === CUSTOM_TIME && (
            <div className="grid gap-2">
              <Label htmlFor="ap-custom-time">Horário do encaixe</Label>
              <Input id="ap-custom-time" type="time" value={customTime} onChange={(e) => setCustomTime(e.target.value)} required />
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="ap-status">Status</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as AppointmentStatus)}>
              <SelectTrigger id="ap-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {APPOINTMENT_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ap-notes">Observação</Label>
            <Textarea id="ap-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
          </div>
          <DialogFooter className="mt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Fechar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <LoaderCircle className="animate-spin" />}
              {editing ? 'Salvar alterações' : 'Criar agendamento'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
