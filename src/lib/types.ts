export type AppointmentStatus = 'pendente' | 'confirmado' | 'concluido' | 'faltou' | 'cancelado'

export const APPOINTMENT_STATUSES: AppointmentStatus[] = ['pendente', 'confirmado', 'concluido', 'faltou', 'cancelado']

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  pendente: 'Pendente',
  confirmado: 'Confirmado',
  concluido: 'Concluído',
  faltou: 'Faltou',
  cancelado: 'Cancelado',
}

/** Status que ocupam o horário na agenda (cancelado e faltou liberam) */
export const OCCUPYING_STATUSES: AppointmentStatus[] = ['pendente', 'confirmado', 'concluido']
export const occupiesSlot = (status: AppointmentStatus) => OCCUPYING_STATUSES.includes(status)

export type Procedure = {
  id: string
  name: string
  price: number
  duration_min: number
  /** Aparece no agendamento online do site */
  active: boolean
  sort_order: number
  created_at: string
}

export type ProcedureInput = Pick<Procedure, 'name' | 'price' | 'duration_min' | 'active' | 'sort_order'>

export type Appointment = {
  id: string
  patient_id: string | null
  patient_name: string
  phone: string
  procedure_id: string | null
  procedure_name: string
  date: string
  /** "HH:MM" */
  time: string
  duration_min: number
  notes: string | null
  status: AppointmentStatus
  source: 'site' | 'painel'
  created_at: string
}

/** Agendamento feito pelo paciente no site */
export type NewAppointment = {
  patient_name: string
  phone: string
  procedure_id: string
  date: string
  time: string
  notes?: string
  /** Aceitou a política de privacidade (LGPD) */
  consent: boolean
}

/** Agendamento lançado pela clínica no painel (encaixes, telefone, etc.) */
export type AdminAppointmentInput = {
  patient_name: string
  phone: string
  procedure_id: string | null
  procedure_name: string
  date: string
  time: string
  duration_min: number
  notes?: string | null
  status: AppointmentStatus
}

export type AppointmentPatch = Partial<
  Pick<
    Appointment,
    'status' | 'notes' | 'date' | 'time' | 'duration_min' | 'patient_name' | 'phone' | 'procedure_id' | 'procedure_name'
  >
>

/** Bloqueio de agenda: dia inteiro (start/end nulos) ou uma faixa de horário */
export type BlockedSlot = {
  id: string
  date: string
  start_time: string | null
  end_time: string | null
  reason: string | null
  created_at: string
}

export type BlockInput = { date: string; start_time: string | null; end_time: string | null; reason?: string | null }

export type Patient = {
  id: string
  name: string
  phone: string
  cpf: string | null
  birth_date: string | null
  notes: string | null
  created_at: string
}

export type PatientInput = Pick<Patient, 'name' | 'phone' | 'cpf' | 'birth_date' | 'notes'>

export type PatientHistory = {
  appointments: Appointment[]
  comandas: Comanda[]
}

export const PAYMENT_METHODS = ['Pix', 'Dinheiro', 'Cartão de débito', 'Cartão de crédito'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export type ComandaItem = {
  procedure_id?: string | null
  name: string
  qty: number
  unit_price: number
}

export type Comanda = {
  id: string
  number: number
  appointment_id: string | null
  patient_id: string | null
  patient_name: string
  phone: string | null
  cpf: string | null
  items: ComandaItem[]
  discount: number
  payment_method: string
  installments: number
  notes: string | null
  total: number
  created_at: string
  updated_at: string
}

export type ComandaInput = Pick<
  Comanda,
  'appointment_id' | 'patient_name' | 'phone' | 'cpf' | 'items' | 'discount' | 'payment_method' | 'installments' | 'notes'
>

export type AuthUser = {
  id: string
  email: string | null
}

export const comandaSubtotal = (items: ComandaItem[]) =>
  items.reduce((sum, item) => sum + Math.round(item.qty * item.unit_price * 100) / 100, 0)

export const comandaTotal = (items: ComandaItem[], discount: number) => {
  const subtotal = comandaSubtotal(items)
  return Math.max(subtotal - Math.min(Math.max(discount, 0), subtotal), 0)
}
