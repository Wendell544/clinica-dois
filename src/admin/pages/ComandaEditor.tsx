import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { ArrowLeft, Banknote, CalendarCheck, CreditCard, LoaderCircle, Plus, Printer, QrCode, Save, Trash2, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AdminPageHeader, Panel } from '@/admin/components/AdminUi'
import { MoneyInput } from '@/admin/components/MoneyInput'
import { ComandaLivePreview } from '@/admin/components/ComandaLivePreview'
import { api } from '@/lib/api'
import { formatDateShort } from '@/lib/dates'
import { toApiError } from '@/lib/errors'
import { formatCpf, formatCurrency, formatPhone, isValidCpf, onlyDigits, padNumber } from '@/lib/format'
import { formatSlot } from '@/lib/schedule'
import {
  PAYMENT_METHODS,
  comandaSubtotal,
  comandaTotal,
  type Appointment,
  type Comanda,
  type ComandaItem,
  type PaymentMethod,
  type Procedure,
} from '@/lib/types'
import { cn } from '@/lib/utils'

type Row = ComandaItem & { key: string }

const CUSTOM = '__custom__'
const PAYMENT_ICONS: Record<PaymentMethod, React.ComponentType<{ className?: string }>> = {
  Pix: QrCode,
  Dinheiro: Banknote,
  'Cartão de débito': Wallet,
  'Cartão de crédito': CreditCard,
}

const newKey = () => Math.random().toString(36).slice(2, 10)

export default function ComandaEditor() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const appointmentId = searchParams.get('agendamento')
  const patientParam = searchParams.get('paciente')
  const navigate = useNavigate()
  const editing = Boolean(id)

  const [loading, setLoading] = useState(true)
  const [procedures, setProcedures] = useState<Procedure[]>([])
  const [number, setNumber] = useState<number | null>(null)
  const [linkedAppointment, setLinkedAppointment] = useState<Appointment | null>(null)
  const [patientId, setPatientId] = useState<string | null>(null)
  const [patientName, setPatientName] = useState('')
  const [phone, setPhone] = useState('')
  const [cpf, setCpf] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [discount, setDiscount] = useState(0)
  const [payment, setPayment] = useState<string>('Pix')
  const [installments, setInstallments] = useState(1)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState<null | 'save' | 'a4' | '80mm'>(null)

  // Carrega os serviços + comanda (edição), agendamento de origem ou paciente escolhido
  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const procs = await api.listProcedures()
        if (!active) return
        setProcedures(procs)
        if (id) {
          const comanda = await api.getComanda(id)
          if (!active) return
          if (!comanda) {
            toast.error('Comanda não encontrada.')
            navigate('/admin/comandas', { replace: true })
            return
          }
          setNumber(comanda.number)
          setPatientId(comanda.patient_id)
          setPatientName(comanda.patient_name)
          setPhone(comanda.phone ? formatPhone(comanda.phone) : '')
          setCpf(comanda.cpf ? formatCpf(comanda.cpf) : '')
          setRows(comanda.items.map((item) => ({ ...item, key: newKey() })))
          setDiscount(comanda.discount)
          setPayment(comanda.payment_method)
          setInstallments(comanda.installments)
          setNotes(comanda.notes ?? '')
          if (comanda.appointment_id) {
            const appointment = await api.getAppointment(comanda.appointment_id).catch(() => null)
            if (active) setLinkedAppointment(appointment)
          }
        } else if (appointmentId) {
          const appointment = await api.getAppointment(appointmentId)
          if (!active) return
          if (appointment) {
            setLinkedAppointment(appointment)
            setPatientId(appointment.patient_id)
            setPatientName(appointment.patient_name)
            setPhone(formatPhone(appointment.phone))
            const proc = procs.find((p) => p.id === appointment.procedure_id)
            setRows([
              {
                key: newKey(),
                procedure_id: appointment.procedure_id,
                name: proc?.name ?? appointment.procedure_name,
                qty: 1,
                unit_price: proc?.price ?? 0,
              },
            ])
          }
        } else {
          if (patientParam) {
            const patient = await api.getPatient(patientParam).catch(() => null)
            if (!active) return
            if (patient) {
              setPatientId(patient.id)
              setPatientName(patient.name)
              setPhone(formatPhone(patient.phone))
              setCpf(patient.cpf ? formatCpf(patient.cpf) : '')
            }
          }
          setRows([{ key: newKey(), procedure_id: null, name: '', qty: 1, unit_price: 0 }])
        }
      } catch (err) {
        toast.error(toApiError(err).message)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [id, appointmentId, patientParam, navigate])

  const subtotal = useMemo(() => comandaSubtotal(rows), [rows])
  const effectiveDiscount = Math.min(discount, subtotal)
  const total = comandaTotal(rows, discount)
  const isCredit = payment === 'Cartão de crédito'
  const cpfInvalid = cpf.trim() !== '' && !isValidCpf(cpf)

  // Comanda "rascunho" montada a partir do formulário → alimenta a prévia ao vivo
  const [openedAt] = useState(() => new Date().toISOString())
  const draft = useMemo<Comanda>(
    () => ({
      id: id ?? 'nova',
      number: number ?? 0,
      appointment_id: linkedAppointment?.id ?? null,
      patient_id: patientId,
      patient_name: patientName.trim() || 'Nome do paciente',
      phone: onlyDigits(phone) || null,
      cpf: onlyDigits(cpf) || null,
      items: rows.filter((r) => r.name.trim()).map(({ procedure_id, name, qty, unit_price }) => ({ procedure_id, name, qty, unit_price })),
      discount: effectiveDiscount,
      payment_method: payment,
      installments: isCredit ? installments : 1,
      notes: notes.trim() || null,
      total,
      created_at: openedAt,
      updated_at: openedAt,
    }),
    [id, number, linkedAppointment, patientId, patientName, phone, cpf, rows, effectiveDiscount, payment, isCredit, installments, notes, total, openedAt],
  )

  function updateRow(key: string, patch: Partial<Row>) {
    setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  }

  function pickProcedure(key: string, value: string) {
    if (value === CUSTOM) return updateRow(key, { procedure_id: null })
    const proc = procedures.find((p) => p.id === value)
    if (proc) updateRow(key, { procedure_id: proc.id, name: proc.name, unit_price: proc.price })
  }

  async function save(intent: 'save' | 'a4' | '80mm') {
    if (patientName.trim().length < 2) return toast.error('Informe o nome do paciente.')
    if (cpfInvalid) return toast.error('CPF inválido. Corrija ou deixe em branco.')
    const items = rows
      .filter((r) => r.name.trim())
      .map(({ procedure_id, name, qty, unit_price }) => ({ procedure_id: procedure_id ?? null, name: name.trim(), qty, unit_price }))
    if (!items.length) return toast.error('Adicione pelo menos um serviço.')
    if (items.some((i) => !(i.qty > 0))) return toast.error('A quantidade deve ser maior que zero.')

    setSaving(intent)
    try {
      const saved = await api.saveComanda({
        id,
        appointment_id: linkedAppointment?.id ?? null,
        patient_name: patientName.trim(),
        phone: onlyDigits(phone) || null,
        cpf: onlyDigits(cpf) || null,
        items,
        discount: effectiveDiscount,
        payment_method: payment,
        installments: isCredit ? installments : 1,
        notes: notes.trim() || null,
      })
      toast.success(`Comanda nº ${padNumber(saved.number)} salva.`)
      if (intent === 'save') navigate('/admin/comandas')
      else navigate(`/admin/comandas/${saved.id}/imprimir?formato=${intent}&auto=1`)
    } catch (err) {
      toast.error(toApiError(err).message)
    } finally {
      setSaving(null)
    }
  }

  if (loading) {
    return (
      <div className="grid gap-4">
        <Skeleton className="h-14 w-72" />
        <Skeleton className="h-64" />
        <Skeleton className="h-48" />
      </div>
    )
  }

  return (
    <div className="grid gap-8">
      <div>
        <Link to="/admin/comandas" className="mb-4 inline-flex items-center gap-2 text-sm text-porcelana/60 hover:text-champ-light">
          <ArrowLeft className="size-4" />
          Comandas
        </Link>
        <AdminPageHeader
          title={editing && number ? `Comanda nº ${padNumber(number)}` : 'Nova comanda'}
          description={
            linkedAppointment ? (
              <span className="inline-flex items-center gap-2">
                <CalendarCheck className="size-4 text-champ" />
                Vinculada ao agendamento de {formatDateShort(linkedAppointment.date)} às {formatSlot(linkedAppointment.time)}
              </span>
            ) : (
              'Preencha os dados do paciente, os serviços e a forma de pagamento.'
            )
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="grid gap-6">
          <Panel>
            <h2 className="font-display text-2xl font-semibold text-porcelana">Paciente</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="cmd-name">Nome completo</Label>
                <Input id="cmd-name" value={patientName} onChange={(e) => setPatientName(e.target.value)} required maxLength={120} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="cmd-phone">Telefone</Label>
                <Input id="cmd-phone" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} inputMode="tel" placeholder="(83) 9 0000-0000" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="cmd-cpf">CPF</Label>
                <Input
                  id="cmd-cpf"
                  value={cpf}
                  onChange={(e) => setCpf(formatCpf(e.target.value))}
                  inputMode="numeric"
                  placeholder="000.000.000-00"
                  aria-invalid={cpfInvalid}
                />
                {cpfInvalid && <p className="text-xs text-destructive">CPF inválido.</p>}
              </div>
            </div>
          </Panel>

          <Panel>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-semibold text-porcelana">Serviços</h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setRows((list) => [...list, { key: newKey(), procedure_id: null, name: '', qty: 1, unit_price: 0 }])}
              >
                <Plus />
                Adicionar item
              </Button>
            </div>
            <ul className="mt-5 grid gap-3">
              <AnimatePresence initial={false}>
                {rows.map((row, index) => (
                  <motion.li
                    key={row.key}
                    layout
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    className="grid gap-3 rounded-2xl border border-champ/15 bg-white/[0.02] p-4"
                  >
                    <div className="grid gap-3 md:grid-cols-[1fr_1fr]">
                      <div className="grid gap-1.5">
                        <Label htmlFor={`item-proc-${row.key}`} className="text-xs">
                          Item {index + 1}
                        </Label>
                        <Select value={row.procedure_id ?? (row.name ? CUSTOM : '')} onValueChange={(v) => pickProcedure(row.key, v)}>
                          <SelectTrigger id={`item-proc-${row.key}`} size="sm" className="h-10">
                            <SelectValue placeholder="Escolha um serviço" />
                          </SelectTrigger>
                          <SelectContent>
                            {procedures.map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.name} — {formatCurrency(p.price)}
                              </SelectItem>
                            ))}
                            <SelectItem value={CUSTOM}>Item personalizado…</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor={`item-name-${row.key}`} className="text-xs">
                          Descrição na comanda
                        </Label>
                        <Input
                          id={`item-name-${row.key}`}
                          value={row.name}
                          onChange={(e) => updateRow(row.key, { name: e.target.value })}
                          placeholder="Ex.: Lentes de contato — dentes 11 e 21"
                          className="h-10"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-[90px_1fr_auto] items-end gap-3 sm:grid-cols-[110px_1fr_1fr_auto]">
                      <div className="grid gap-1.5">
                        <Label htmlFor={`item-qty-${row.key}`} className="text-xs">
                          Qtd.
                        </Label>
                        <Input
                          id={`item-qty-${row.key}`}
                          type="number"
                          min={1}
                          step={1}
                          value={row.qty}
                          onChange={(e) => updateRow(row.key, { qty: Math.max(0, Number(e.target.value)) })}
                          className="h-10"
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor={`item-price-${row.key}`} className="text-xs">
                          Valor unitário
                        </Label>
                        <MoneyInput id={`item-price-${row.key}`} value={row.unit_price} onChange={(unit_price) => updateRow(row.key, { unit_price })} className="h-10" />
                      </div>
                      <div className="hidden gap-1.5 sm:grid">
                        <span className="text-xs font-semibold text-porcelana/60">Subtotal</span>
                        <span className="flex h-10 items-center font-display text-xl font-semibold text-champ-light">
                          {formatCurrency(row.qty * row.unit_price)}
                        </span>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Remover item ${index + 1}`}
                        disabled={rows.length === 1}
                        onClick={() => setRows((list) => list.filter((r) => r.key !== row.key))}
                        className="text-porcelana/50 hover:text-destructive"
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </Panel>

          <Panel>
            <h2 className="font-display text-2xl font-semibold text-porcelana">Pagamento</h2>
            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Forma de pagamento">
              {PAYMENT_METHODS.map((method) => {
                const Icon = PAYMENT_ICONS[method]
                const selected = payment === method
                return (
                  <button
                    key={method}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setPayment(method)}
                    className={cn(
                      'flex flex-col items-center gap-2 rounded-2xl border px-3 py-4 text-[13px] font-semibold transition-all',
                      selected ? 'border-champ bg-champ/15 text-champ-light' : 'border-champ/15 text-porcelana/70 hover:border-champ/50',
                    )}
                  >
                    <Icon className="size-5" />
                    {method}
                  </button>
                )
              })}
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="cmd-discount">Desconto</Label>
                <MoneyInput id="cmd-discount" value={discount} onChange={setDiscount} />
                <div className="flex gap-2">
                  {[5, 10, 15].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setDiscount(Math.round(subtotal * pct) / 100)}
                      className="rounded-full border border-champ/25 px-3 py-1 text-xs font-semibold text-porcelana/70 hover:border-champ hover:text-champ-light"
                    >
                      {pct}%
                    </button>
                  ))}
                  {discount > 0 && (
                    <button type="button" onClick={() => setDiscount(0)} className="px-2 text-xs text-muted-foreground hover:text-porcelana">
                      Limpar
                    </button>
                  )}
                </div>
              </div>
              <AnimatePresence initial={false}>
                {isCredit && (
                  <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="grid gap-2">
                    <Label htmlFor="cmd-installments">Parcelas</Label>
                    <Select value={String(installments)} onValueChange={(v) => setInstallments(Number(v))}>
                      <SelectTrigger id="cmd-installments">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                          <SelectItem key={n} value={String(n)}>
                            {n}x de {formatCurrency(total / n)}
                            {n === 1 ? ' (à vista)' : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div className="mt-5 grid gap-2">
              <Label htmlFor="cmd-notes">Observações</Label>
              <Textarea
                id="cmd-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="Ex.: Retorno em 15 dias · Garantia de 1 ano · Pagamento da 2ª etapa na entrega"
                maxLength={600}
              />
            </div>
          </Panel>
        </div>

        {/* Resumo fixo + prévia ao vivo (rola dentro da coluna no desktop) */}
        <aside className="no-scrollbar grid gap-4 lg:sticky lg:top-8 lg:max-h-[calc(100dvh-4rem)] lg:self-start lg:overflow-y-auto">
          <Panel className="bg-gradient-to-b from-noite-700/70 to-noite-900/90">
            <p className="eyebrow">Resumo</p>
            <dl className="mt-5 grid gap-3 text-[15px]">
              <div className="flex justify-between text-porcelana/80">
                <dt>Subtotal</dt>
                <dd>{formatCurrency(subtotal)}</dd>
              </div>
              <div className="flex justify-between text-porcelana/80">
                <dt>Desconto</dt>
                <dd>{effectiveDiscount > 0 ? `− ${formatCurrency(effectiveDiscount)}` : formatCurrency(0)}</dd>
              </div>
              <div className="hairline my-1" />
              <div className="flex items-end justify-between">
                <dt className="text-sm font-bold uppercase tracking-[0.2em] text-champ">Total</dt>
                <dd className="text-champ-gradient font-display text-4xl font-semibold">{formatCurrency(total)}</dd>
              </div>
              <p className="text-right text-xs text-muted-foreground">
                {payment}
                {isCredit && installments > 1 ? ` · ${installments}x de ${formatCurrency(total / installments)}` : ''}
              </p>
            </dl>
            <div className="mt-6 grid gap-2">
              <Button size="lg" onClick={() => void save('save')} disabled={saving !== null}>
                {saving === 'save' ? <LoaderCircle className="animate-spin" /> : <Save />}
                Salvar comanda
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => void save('a4')} disabled={saving !== null}>
                  {saving === 'a4' ? <LoaderCircle className="animate-spin" /> : <Printer />}A4
                </Button>
                <Button variant="outline" onClick={() => void save('80mm')} disabled={saving !== null}>
                  {saving === '80mm' ? <LoaderCircle className="animate-spin" /> : <Printer />}80mm
                </Button>
              </div>
              <p className="text-center text-xs text-muted-foreground">Salvar e imprimir (ou salvar como PDF).</p>
            </div>
          </Panel>
          <ComandaLivePreview comanda={draft} />
        </aside>
      </div>
    </div>
  )
}
