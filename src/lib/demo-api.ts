/**
 * MODO DEMONSTRAÇÃO
 * Usado automaticamente quando VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY não estão
 * configuradas. Os dados ficam só neste navegador (localStorage) e as MESMAS regras do
 * banco (supabase/migrations) são aplicadas: horário de funcionamento, duração do serviço,
 * antecedência mínima, bloqueios, nada de dois pacientes no mesmo horário e limite por telefone.
 * Serve para conhecer o site e o painel antes de configurar o Supabase (veja o README).
 */
import type { AppointmentEvent, DataApi, DateRange } from '@/lib/api'
import { addDays, clinicDateOf, clinicNow, timeToMinutes } from '@/lib/dates'
import { ApiError } from '@/lib/errors'
import { onlyDigits } from '@/lib/format'
import {
  DEFAULT_SCHEDULE,
  candidateSlots,
  freeSlots,
  minutesToTime,
  validateSchedule,
  type BusyRange,
  type ScheduleSettings,
} from '@/lib/schedule'
import {
  PAYMENT_METHODS,
  comandaSubtotal,
  occupiesSlot,
  type Appointment,
  type AuthUser,
  type BlockedSlot,
  type Comanda,
  type ComandaInput,
  type Patient,
  type Procedure,
} from '@/lib/types'

/** Acesso ao painel no modo demonstração (não existe em produção: lá a equipe entra pelo Supabase). */
export const DEMO_CREDENTIALS = { email: 'equipe@sorrir.demo', password: 'demo1234' }

const STORE_KEY = 'sorrir-com-demo-v1'
const SESSION_KEY = 'sorrir-com-demo-sessao'

type Store = {
  schedule: ScheduleSettings
  procedures: Procedure[]
  patients: Patient[]
  appointments: Appointment[]
  blocks: BlockedSlot[]
  comandas: Comanda[]
  comandaSeq: number
}

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

const nowIso = () => new Date().toISOString()
/** Pequena espera para a demonstração se comportar como um servidor de verdade (estados de carregamento). */
const wait = (ms = 200) => new Promise((resolve) => setTimeout(resolve, ms))
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T

let memoryStore: Store | null = null
let memorySession: string | null = null

// ---------------------------------------------------------------------------
// Normalização (igual aos gatilhos do banco)
// ---------------------------------------------------------------------------
const cleanName = (value: string) => value.trim().replace(/\s+/g, ' ')
export function normalizePhone(value: string) {
  const digits = onlyDigits(value)
  return (digits.length === 12 || digits.length === 13) && digits.startsWith('55') ? digits.slice(2) : digits
}
const cleanText = (value: string | null | undefined) => value?.trim() || null

const fail = (message: string, code = 'validation'): never => {
  throw new ApiError(message, code)
}

// ---------------------------------------------------------------------------
// Dados iniciais da demonstração: os serviços do perfil da clínica (sem preços,
// que a clínica ainda não informou) e alguns agendamentos de exemplo.
// ---------------------------------------------------------------------------
const SEED_SERVICES = [
  'Avaliação',
  'Implantes dentários',
  'Reabilitação oral',
  'Próteses',
  'Clareamento dental',
  'Ortodontia',
  'Harmonização orofacial',
  'Tratamento de canal',
  'Odontologia infantil',
  'Prevenção e saúde bucal',
]

function seed(): Store {
  const created = nowIso()
  const schedule = clone(DEFAULT_SCHEDULE)
  const procedures: Procedure[] = SEED_SERVICES.map((name, i) => ({
    id: uid(),
    name,
    price: 0,
    duration_min: 30,
    active: true,
    sort_order: i + 1,
    created_at: created,
  }))
  const byName = (name: string) => procedures.find((p) => p.name === name)!

  // Próximos dias de atendimento (a partir de amanhã) e os últimos (para o histórico/relatórios)
  const today = clinicNow().date
  const isOpen = (d: string) => candidateSlots(schedule, d, 30).length > 0
  const next: string[] = []
  for (let i = 1; next.length < 3 && i < 15; i++) if (isOpen(addDays(today, i))) next.push(addDays(today, i))
  const past: string[] = []
  for (let i = 1; past.length < 2 && i < 15; i++) if (isOpen(addDays(today, -i))) past.push(addDays(today, -i))

  const patients: Patient[] = [1, 2, 3, 4].map((n) => ({
    id: uid(),
    name: `Paciente Exemplo ${n}`,
    phone: `8390000000${n}`,
    cpf: null,
    birth_date: null,
    notes: null,
    created_at: created,
  }))

  const sample = (
    patient: Patient,
    service: string,
    date: string,
    time: string,
    status: Appointment['status'],
    notes: string | null = null,
  ): Appointment => ({
    id: uid(),
    patient_id: patient.id,
    patient_name: patient.name,
    phone: patient.phone,
    procedure_id: byName(service).id,
    procedure_name: service,
    date,
    time,
    duration_min: byName(service).duration_min,
    notes,
    status,
    source: 'site',
    created_at: created,
  })

  const appointments: Appointment[] = [
    sample(patients[0], 'Avaliação', past[1], '09:00', 'concluido', 'Primeira consulta'),
    sample(patients[1], 'Avaliação', past[0], '10:30', 'faltou'),
    sample(patients[0], 'Implantes dentários', next[0], '08:30', 'confirmado'),
    sample(patients[2], 'Clareamento dental', next[0], '10:00', 'pendente', 'Prefere o período da manhã'),
    sample(patients[3], 'Avaliação', next[1], '09:30', 'pendente'),
    sample(patients[1], 'Prevenção e saúde bucal', next[2], '11:00', 'confirmado'),
  ]

  return { schedule, procedures, patients, appointments, blocks: [], comandas: [], comandaSeq: 0 }
}

function isStore(value: unknown): value is Store {
  const s = value as Store
  return Boolean(s && s.schedule && Array.isArray(s.procedures) && Array.isArray(s.appointments))
}

function load(): Store {
  if (memoryStore) return memoryStore
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (isStore(parsed)) {
        memoryStore = parsed
        return memoryStore
      }
    }
  } catch {
    /* localStorage indisponível (aba anônima, bloqueio de cookies…) */
  }
  memoryStore = seed()
  save(memoryStore)
  return memoryStore
}

function save(store: Store) {
  memoryStore = store
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store))
  } catch {
    /* segue apenas em memória */
  }
}

/** Apaga tudo o que foi feito na demonstração e volta aos dados iniciais. */
export function resetDemoData() {
  memoryStore = null
  try {
    localStorage.removeItem(STORE_KEY)
  } catch {
    /* ignore */
  }
  save(seed())
}

function getSession(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY) ?? memorySession
  } catch {
    return memorySession
  }
}

function setSession(email: string | null) {
  memorySession = email
  try {
    if (email) localStorage.setItem(SESSION_KEY, email)
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignore */
  }
}

function requireTeam() {
  if (!getSession()) fail('Você não tem permissão para esta ação.', 'forbidden')
}

// ---------------------------------------------------------------------------
// Agenda (espelha clinic_busy_ranges / get_free_slots do banco)
// ---------------------------------------------------------------------------
const endTime = (time: string, duration: number) => minutesToTime(timeToMinutes(time) + duration)

function busyRanges(store: Store, date: string, ignoreId?: string): BusyRange[] {
  const ranges: BusyRange[] = store.appointments
    .filter((a) => a.id !== ignoreId && a.date === date && occupiesSlot(a.status))
    .map((a) => ({ start: a.time, end: endTime(a.time, a.duration_min) }))
  for (const b of store.blocks) {
    if (b.date !== date) continue
    ranges.push(b.start_time && b.end_time ? { start: b.start_time, end: b.end_time } : { start: '00:00', end: '24:00' })
  }
  return ranges
}

function freeSlotsFor(store: Store, date: string, procedureId: string) {
  const procedure = store.procedures.find((p) => p.id === procedureId && p.active)
  if (!procedure) return []
  const now = clinicNow()
  if (date < now.date || date > addDays(now.date, store.schedule.bookingWindowDays)) return []
  return freeSlots(store.schedule, date, procedure.duration_min, busyRanges(store, date), now)
}

/** Restrição de exclusão do banco: dois agendamentos ativos não podem se sobrepor. */
function assertNoOverlap(store: Store, record: Pick<Appointment, 'date' | 'time' | 'duration_min' | 'status'>, ignoreId?: string) {
  if (!occupiesSlot(record.status)) return
  const start = timeToMinutes(record.time)
  const end = start + record.duration_min
  const clash = store.appointments.some(
    (a) =>
      a.id !== ignoreId &&
      a.date === record.date &&
      occupiesSlot(a.status) &&
      timeToMinutes(a.time) < end &&
      timeToMinutes(a.time) + a.duration_min > start,
  )
  if (clash) fail('Este horário já está ocupado por outro agendamento. Escolha outro horário.', 'slot_taken')
}

/** Encontra (ou cria) o cadastro do paciente pelo telefone, sem sobrescrever quem já existe. */
function upsertPatient(store: Store, name: string, phone: string, cpf: string | null = null): Patient {
  const existing = store.patients.find((p) => p.phone === phone)
  if (existing) return existing
  const patient: Patient = { id: uid(), name, phone, cpf, birth_date: null, notes: null, created_at: nowIso() }
  store.patients.push(patient)
  return patient
}

const byDateTime = (a: Appointment, b: Appointment) => (a.date + a.time).localeCompare(b.date + b.time)
const inRange = (date: string, range?: DateRange) => (!range?.from || date >= range.from) && (!range?.to || date <= range.to)
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

export function createDemoApi(): DataApi {
  const authListeners = new Set<(user: AuthUser | null) => void>()
  const appointmentListeners = new Set<(event: AppointmentEvent) => void>()
  const currentUser = (): AuthUser | null => {
    const email = getSession()
    return email ? { id: 'demo-equipe', email } : null
  }
  const emit = (event: AppointmentEvent) => appointmentListeners.forEach((cb) => cb(event))

  // Outras abas do mesmo navegador (ex.: site numa aba, painel na outra) recebem as mudanças "ao vivo"
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (event) => {
      if (event.key !== STORE_KEY) return
      memoryStore = null
      emit({ type: 'UPDATE' })
    })
  }

  return {
    mode: 'demo',

    // ------------------------------- público -------------------------------
    async getSchedule() {
      await wait(120)
      return clone(load().schedule)
    },

    async listActiveProcedures() {
      await wait(160)
      return load()
        .procedures.filter((p) => p.active)
        .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'pt-BR'))
    },

    async getFreeSlots(date, procedureId) {
      await wait(180)
      return freeSlotsFor(load(), date, procedureId)
    },

    async getUnavailableDays(from, to, procedureId) {
      await wait(140)
      const store = load()
      const days: string[] = []
      const last = to < addDays(from, 120) ? to : addDays(from, 120)
      for (let d = from; d <= last; d = addDays(d, 1)) if (freeSlotsFor(store, d, procedureId).length === 0) days.push(d)
      return days
    },

    async createAppointment(input) {
      await wait(450)
      const store = load()
      const settings = store.schedule
      const name = cleanName(input.patient_name)
      const phone = normalizePhone(input.phone)
      const notes = cleanText(input.notes)
      const now = clinicNow()

      if (!input.consent) fail('Para agendar, aceite a política de privacidade.')
      if (name.length < 3 || name.length > 120) fail('Informe seu nome completo.')
      if (phone.length < 10 || phone.length > 11) fail('Informe um WhatsApp válido com DDD.')
      if (notes && notes.length > 500) fail('A observação deve ter no máximo 500 caracteres.')
      const procedure = store.procedures.find((p) => p.id === input.procedure_id && p.active)
      if (!procedure) return fail('Este serviço não está disponível para agendamento online.')
      if (input.date < now.date || input.date > addDays(now.date, settings.bookingWindowDays))
        fail(`Escolha uma data entre hoje e os próximos ${settings.bookingWindowDays} dias.`)
      if (!candidateSlots(settings, input.date, procedure.duration_min).includes(input.time))
        fail('Horário fora do expediente da clínica.', 'slot_unavailable')
      const allowed = freeSlots(settings, input.date, procedure.duration_min, [], now)
      if (!allowed.includes(input.time))
        fail('Este horário já passou ou está muito próximo. Escolha outro horário.', 'slot_unavailable')
      if (!freeSlotsFor(store, input.date, procedure.id).includes(input.time))
        fail('Este horário acabou de ser reservado. Escolha outro horário.', 'slot_taken')
      const future = store.appointments.filter(
        (a) => a.phone === phone && (a.status === 'pendente' || a.status === 'confirmado') && a.date >= now.date,
      ).length
      if (future >= settings.maxFuturePerPhone)
        fail('Você já tem agendamentos marcados. Para outro horário, fale com a clínica pelo WhatsApp.', 'limit')

      const patient = upsertPatient(store, name, phone)
      const record: Appointment = {
        id: uid(),
        patient_id: patient.id,
        patient_name: name,
        phone,
        procedure_id: procedure.id,
        procedure_name: procedure.name,
        date: input.date,
        time: input.time,
        duration_min: procedure.duration_min,
        notes,
        status: 'pendente',
        source: 'site',
        created_at: nowIso(),
      }
      save({ ...store, appointments: [...store.appointments, record] })
      emit({ type: 'INSERT', record })
    },

    // ------------------------------ autenticação ------------------------------
    async getUser() {
      return currentUser()
    },

    onAuthChange(callback) {
      authListeners.add(callback)
      return () => authListeners.delete(callback)
    },

    async signIn(email, password) {
      await wait(450)
      if (email.trim().toLowerCase() !== DEMO_CREDENTIALS.email || password !== DEMO_CREDENTIALS.password)
        fail('E-mail ou senha incorretos.', 'auth')
      setSession(DEMO_CREDENTIALS.email)
      authListeners.forEach((cb) => cb(currentUser()))
    },

    async signOut() {
      setSession(null)
      authListeners.forEach((cb) => cb(null))
    },

    async isTeamMember() {
      return Boolean(getSession())
    },

    // ------------------------------- horários -------------------------------
    async saveSchedule(settings) {
      requireTeam()
      await wait(250)
      const problem = validateSchedule(settings)
      if (problem) fail(problem)
      save({ ...load(), schedule: { ...clone(settings), hoursConfirmed: true } })
    },

    // ----------------------------- agendamentos -----------------------------
    async listAppointments(range) {
      requireTeam()
      await wait(160)
      return load()
        .appointments.filter((a) => inRange(a.date, range))
        .sort(byDateTime)
    },

    async getAppointment(id) {
      requireTeam()
      await wait(100)
      return load().appointments.find((a) => a.id === id) ?? null
    },

    async createAppointmentAdmin(input) {
      requireTeam()
      await wait(220)
      const store = load()
      const name = cleanName(input.patient_name)
      const phone = normalizePhone(input.phone)
      if (name.length < 2 || name.length > 120) fail('Informe o nome do paciente.')
      if (phone.length < 10 || phone.length > 11) fail('Informe um telefone válido com DDD.')
      const duration = Math.round(input.duration_min)
      if (!(duration >= 5 && duration <= 600)) fail('A duração deve ficar entre 5 e 600 minutos.')
      const procedure = store.procedures.find((p) => p.id === input.procedure_id)
      const record: Appointment = {
        id: uid(),
        patient_id: null,
        patient_name: name,
        phone,
        procedure_id: input.procedure_id,
        procedure_name: cleanName(input.procedure_name || '') || procedure?.name || 'Consulta',
        date: input.date,
        time: input.time,
        duration_min: duration,
        notes: cleanText(input.notes),
        status: input.status,
        source: 'painel',
        created_at: nowIso(),
      }
      assertNoOverlap(store, record)
      record.patient_id = upsertPatient(store, name, phone).id
      save({ ...store, appointments: [...store.appointments, record] })
      emit({ type: 'INSERT', record })
    },

    async updateAppointment(id, patch) {
      requireTeam()
      await wait(160)
      const store = load()
      const current = store.appointments.find((a) => a.id === id)
      if (!current) return fail('Agendamento não encontrado.')
      const next: Appointment = { ...current, ...patch }
      next.patient_name = cleanName(next.patient_name)
      next.phone = normalizePhone(next.phone)
      next.notes = cleanText(next.notes)
      if (next.patient_name.length < 2 || next.patient_name.length > 120) fail('Informe o nome do paciente.')
      if (next.phone.length < 10 || next.phone.length > 11) fail('Informe um telefone válido com DDD.')
      if (!(next.duration_min >= 5 && next.duration_min <= 600)) fail('A duração deve ficar entre 5 e 600 minutos.')
      if (patch.procedure_id && !patch.procedure_name)
        next.procedure_name = store.procedures.find((p) => p.id === patch.procedure_id)?.name ?? next.procedure_name
      assertNoOverlap(store, next, id)
      if (next.phone !== current.phone || !next.patient_id) next.patient_id = upsertPatient(store, next.patient_name, next.phone).id
      save({ ...store, appointments: store.appointments.map((a) => (a.id === id ? next : a)) })
      emit({ type: 'UPDATE', record: next })
    },

    async deleteAppointment(id) {
      requireTeam()
      await wait(160)
      const store = load()
      save({
        ...store,
        appointments: store.appointments.filter((a) => a.id !== id),
        comandas: store.comandas.map((c) => (c.appointment_id === id ? { ...c, appointment_id: null } : c)),
      })
      emit({ type: 'DELETE' })
    },

    subscribeAppointments(callback) {
      appointmentListeners.add(callback)
      return () => appointmentListeners.delete(callback)
    },

    // ------------------------------- bloqueios -------------------------------
    async listBlocks(fromDate) {
      requireTeam()
      await wait(140)
      return load()
        .blocks.filter((b) => !fromDate || b.date >= fromDate)
        .sort((a, b) => (a.date + (a.start_time ?? '')).localeCompare(b.date + (b.start_time ?? '')))
    },

    async createBlock(input) {
      requireTeam()
      await wait(180)
      const store = load()
      const start = input.start_time || null
      const end = input.end_time || null
      if (Boolean(start) !== Boolean(end)) fail('Informe o início e o fim do bloqueio (ou bloqueie o dia inteiro).')
      if (start && end && timeToMinutes(start) >= timeToMinutes(end)) fail('O fim do bloqueio precisa ser depois do início.')
      const reason = cleanText(input.reason)
      if (reason && reason.length > 200) fail('O motivo deve ter no máximo 200 caracteres.')
      if (store.blocks.some((b) => b.date === input.date && b.start_time === start && b.end_time === end))
        fail('Este bloqueio já existe.', 'duplicate')
      const record: BlockedSlot = { id: uid(), date: input.date, start_time: start, end_time: end, reason, created_at: nowIso() }
      save({ ...store, blocks: [...store.blocks, record] })
    },

    async deleteBlock(id) {
      requireTeam()
      await wait(120)
      const store = load()
      save({ ...store, blocks: store.blocks.filter((b) => b.id !== id) })
    },

    // ------------------------------- serviços -------------------------------
    async listProcedures() {
      requireTeam()
      await wait(140)
      return [...load().procedures].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'pt-BR'))
    },

    async saveProcedure({ id, ...input }) {
      requireTeam()
      await wait(180)
      const store = load()
      const name = cleanName(input.name)
      if (name.length < 2 || name.length > 120) fail('Informe o nome do serviço.')
      if (!(input.price >= 0)) fail('O preço não pode ser negativo.')
      if (!(input.duration_min >= 5 && input.duration_min <= 600)) fail('A duração deve ficar entre 5 e 600 minutos.')
      const data = { ...input, name, duration_min: Math.round(input.duration_min) }
      if (id) save({ ...store, procedures: store.procedures.map((p) => (p.id === id ? { ...p, ...data } : p)) })
      else save({ ...store, procedures: [...store.procedures, { id: uid(), created_at: nowIso(), ...data }] })
    },

    async deleteProcedure(id) {
      requireTeam()
      await wait(140)
      const store = load()
      save({
        ...store,
        procedures: store.procedures.filter((p) => p.id !== id),
        appointments: store.appointments.map((a) => (a.procedure_id === id ? { ...a, procedure_id: null } : a)),
      })
    },

    // ------------------------------- pacientes -------------------------------
    async listPatients(search) {
      requireTeam()
      await wait(140)
      const term = fold(search?.trim() ?? '')
      const digits = onlyDigits(term)
      return load()
        .patients.filter((p) => !term || fold(p.name).includes(term) || (digits.length >= 3 && p.phone.includes(digits)))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    },

    async getPatient(id) {
      requireTeam()
      await wait(100)
      return load().patients.find((p) => p.id === id) ?? null
    },

    async savePatient({ id, ...input }) {
      requireTeam()
      await wait(180)
      const store = load()
      const name = cleanName(input.name)
      const phone = normalizePhone(input.phone)
      const cpf = onlyDigits(input.cpf ?? '') || null
      if (name.length < 2 || name.length > 120) fail('Informe o nome do paciente.')
      if (phone.length < 10 || phone.length > 11) fail('Informe um telefone válido com DDD.')
      if (cpf && cpf.length !== 11) fail('O CPF precisa ter 11 números.')
      if (store.patients.some((p) => p.phone === phone && p.id !== id)) fail('Já existe um paciente com este telefone.', 'duplicate')
      const data = { name, phone, cpf, birth_date: input.birth_date || null, notes: cleanText(input.notes) }
      if (id) {
        const current = store.patients.find((p) => p.id === id)
        if (!current) return fail('Paciente não encontrado.')
        const updated: Patient = { ...current, ...data }
        save({ ...store, patients: store.patients.map((p) => (p.id === id ? updated : p)) })
        return updated
      }
      const created: Patient = { id: uid(), created_at: nowIso(), ...data }
      save({ ...store, patients: [...store.patients, created] })
      return created
    },

    async getPatientHistory(id) {
      requireTeam()
      await wait(140)
      const store = load()
      return {
        appointments: store.appointments.filter((a) => a.patient_id === id).sort((a, b) => byDateTime(b, a)),
        comandas: store.comandas.filter((c) => c.patient_id === id).sort((a, b) => b.number - a.number),
      }
    },

    // ------------------------------- comandas -------------------------------
    async listComandas(range) {
      requireTeam()
      await wait(140)
      return load()
        .comandas.filter((c) => inRange(clinicDateOf(c.created_at), range))
        .sort((a, b) => b.number - a.number)
    },

    async getComanda(id) {
      requireTeam()
      await wait(100)
      return load().comandas.find((c) => c.id === id) ?? null
    },

    async saveComanda({ id, ...input }: ComandaInput & { id?: string }) {
      requireTeam()
      await wait(220)
      const store = load()
      const patientName = cleanName(input.patient_name)
      if (patientName.length < 2 || patientName.length > 120) fail('Informe o nome do paciente.')
      if (input.items.some((i) => !i.name.trim() || !(i.qty > 0) || !(i.unit_price >= 0)))
        fail('Itens da comanda inválidos: informe nome, quantidade e valor de cada item.')
      if (!(PAYMENT_METHODS as readonly string[]).includes(input.payment_method)) fail('Escolha a forma de pagamento.')
      const subtotal = comandaSubtotal(input.items)
      const discount = Math.min(Math.max(input.discount || 0, 0), subtotal)
      const phone = input.phone ? normalizePhone(input.phone) || null : null
      const cpf = onlyDigits(input.cpf ?? '') || null

      let patientId: string | null = null
      if (input.appointment_id) patientId = store.appointments.find((a) => a.id === input.appointment_id)?.patient_id ?? null
      if (!patientId && phone && phone.length >= 10 && phone.length <= 11) patientId = upsertPatient(store, patientName, phone, cpf).id

      const base = {
        ...input,
        patient_name: patientName,
        patient_id: patientId,
        phone,
        cpf,
        items: input.items.map((i) => ({ ...i, name: i.name.trim() })),
        discount,
        installments: input.payment_method === 'Cartão de crédito' ? Math.min(Math.max(Math.round(input.installments), 1), 24) : 1,
        notes: cleanText(input.notes),
        total: Math.max(subtotal - discount, 0),
        updated_at: nowIso(),
      }
      if (id) {
        const current = store.comandas.find((c) => c.id === id)
        if (!current) return fail('Comanda não encontrada.')
        const updated: Comanda = { ...current, ...base }
        save({ ...store, comandas: store.comandas.map((c) => (c.id === id ? updated : c)) })
        return updated
      }
      const number = store.comandaSeq + 1
      const created: Comanda = { id: uid(), number, created_at: nowIso(), ...base }
      save({ ...store, comandas: [...store.comandas, created], comandaSeq: number })
      return created
    },

    async deleteComanda(id) {
      requireTeam()
      await wait(120)
      const store = load()
      save({ ...store, comandas: store.comandas.filter((c) => c.id !== id) })
    },
  }
}
