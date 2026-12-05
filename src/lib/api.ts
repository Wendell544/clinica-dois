import type { SupabaseClient } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'
import { createDemoApi } from '@/lib/demo-api'
import { toApiError } from '@/lib/errors'
import { DEFAULT_SCHEDULE, normalizeTime, type ScheduleSettings } from '@/lib/schedule'
import type {
  AdminAppointmentInput,
  Appointment,
  AppointmentPatch,
  AuthUser,
  BlockInput,
  BlockedSlot,
  Comanda,
  ComandaInput,
  NewAppointment,
  Patient,
  PatientHistory,
  PatientInput,
  Procedure,
  ProcedureInput,
} from '@/lib/types'

export type AppointmentEvent = { type: 'INSERT' | 'UPDATE' | 'DELETE'; record?: Appointment }
export type DateRange = { from?: string; to?: string }

/** Camada de dados do site. Implementada com Supabase ou, sem configuração, em modo demonstração. */
export interface DataApi {
  mode: 'supabase' | 'demo'

  // ---- público (site) ----
  /** Horário de funcionamento e regras da agenda (sem dados pessoais) */
  getSchedule(): Promise<ScheduleSettings>
  listActiveProcedures(): Promise<Procedure[]>
  /** Horários livres de uma data para um serviço (somente horários, sem dados pessoais) */
  getFreeSlots(date: string, procedureId: string): Promise<string[]>
  /** Datas sem nenhum horário livre no intervalo (fechadas, bloqueadas ou lotadas) */
  getUnavailableDays(from: string, to: string, procedureId: string): Promise<string[]>
  createAppointment(input: NewAppointment): Promise<void>

  // ---- autenticação ----
  getUser(): Promise<AuthUser | null>
  onAuthChange(callback: (user: AuthUser | null) => void): () => void
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  /** O usuário logado faz parte da equipe (tabela user_roles)? */
  isTeamMember(): Promise<boolean>

  // ---- painel administrativo ----
  saveSchedule(settings: ScheduleSettings): Promise<void>

  listAppointments(range?: DateRange): Promise<Appointment[]>
  getAppointment(id: string): Promise<Appointment | null>
  createAppointmentAdmin(input: AdminAppointmentInput): Promise<void>
  updateAppointment(id: string, patch: AppointmentPatch): Promise<void>
  deleteAppointment(id: string): Promise<void>
  subscribeAppointments(callback: (event: AppointmentEvent) => void): () => void

  listBlocks(fromDate?: string): Promise<BlockedSlot[]>
  createBlock(input: BlockInput): Promise<void>
  deleteBlock(id: string): Promise<void>

  listProcedures(): Promise<Procedure[]>
  saveProcedure(input: ProcedureInput & { id?: string }): Promise<void>
  deleteProcedure(id: string): Promise<void>

  listPatients(search?: string): Promise<Patient[]>
  getPatient(id: string): Promise<Patient | null>
  savePatient(input: PatientInput & { id?: string }): Promise<Patient>
  getPatientHistory(id: string): Promise<PatientHistory>

  listComandas(range?: DateRange): Promise<Comanda[]>
  getComanda(id: string): Promise<Comanda | null>
  saveComanda(input: ComandaInput & { id?: string }): Promise<Comanda>
  deleteComanda(id: string): Promise<void>
}

// ---------------------------------------------------------------------------
// Normalização (numeric do Postgres pode chegar como string; time como "HH:MM:SS")
// ---------------------------------------------------------------------------
const toProcedure = (row: Record<string, unknown>): Procedure => ({
  id: String(row.id),
  name: String(row.name),
  price: Number(row.price ?? 0),
  duration_min: Number(row.duration_min ?? 30),
  active: Boolean(row.active),
  sort_order: Number(row.sort_order ?? 0),
  created_at: String(row.created_at ?? ''),
})

export const toAppointment = (row: Record<string, unknown>): Appointment => ({
  id: String(row.id),
  patient_id: (row.patient_id as string | null) ?? null,
  patient_name: String(row.patient_name ?? ''),
  phone: String(row.phone ?? ''),
  procedure_id: (row.procedure_id as string | null) ?? null,
  procedure_name: String(row.procedure_name ?? ''),
  date: String(row.date ?? ''),
  time: normalizeTime(String(row.time ?? '')),
  duration_min: Number(row.duration_min ?? 30),
  notes: (row.notes as string | null) ?? null,
  status: (row.status as Appointment['status']) ?? 'pendente',
  source: row.source === 'painel' ? 'painel' : 'site',
  created_at: String(row.created_at ?? ''),
})

const toBlock = (row: Record<string, unknown>): BlockedSlot => ({
  id: String(row.id),
  date: String(row.date),
  start_time: row.start_time ? normalizeTime(String(row.start_time)) : null,
  end_time: row.end_time ? normalizeTime(String(row.end_time)) : null,
  reason: (row.reason as string | null) ?? null,
  created_at: String(row.created_at ?? ''),
})

const toPatient = (row: Record<string, unknown>): Patient => ({
  id: String(row.id),
  name: String(row.name ?? ''),
  phone: String(row.phone ?? ''),
  cpf: (row.cpf as string | null) ?? null,
  birth_date: (row.birth_date as string | null) ?? null,
  notes: (row.notes as string | null) ?? null,
  created_at: String(row.created_at ?? ''),
})

const toComanda = (row: Record<string, unknown>): Comanda => ({
  id: String(row.id),
  number: Number(row.number),
  appointment_id: (row.appointment_id as string | null) ?? null,
  patient_id: (row.patient_id as string | null) ?? null,
  patient_name: String(row.patient_name),
  phone: (row.phone as string | null) ?? null,
  cpf: (row.cpf as string | null) ?? null,
  items: Array.isArray(row.items)
    ? (row.items as Record<string, unknown>[]).map((i) => ({
        procedure_id: (i.procedure_id as string | null) ?? null,
        name: String(i.name ?? ''),
        qty: Number(i.qty ?? 1),
        unit_price: Number(i.unit_price ?? 0),
      }))
    : [],
  discount: Number(row.discount ?? 0),
  payment_method: String(row.payment_method ?? 'Pix'),
  installments: Number(row.installments ?? 1),
  notes: (row.notes as string | null) ?? null,
  total: Number(row.total ?? 0),
  created_at: String(row.created_at ?? ''),
  updated_at: String(row.updated_at ?? ''),
})

function toSchedule(settings: Record<string, unknown> | null, days: Record<string, unknown>[]): ScheduleSettings {
  if (!settings) return DEFAULT_SCHEDULE
  const byDay = new Map(days.map((d) => [Number(d.weekday), d]))
  return {
    slotIntervalMin: Number(settings.slot_interval_min ?? 30),
    minAdvanceMin: Number(settings.min_advance_min ?? 120),
    bookingWindowDays: Number(settings.booking_window_days ?? 60),
    maxFuturePerPhone: Number(settings.max_future_per_phone ?? 2),
    showPrices: Boolean(settings.show_prices),
    hoursConfirmed: Boolean(settings.hours_confirmed),
    days: [0, 1, 2, 3, 4, 5, 6].map((weekday) => {
      const d = byDay.get(weekday)
      return {
        weekday,
        open: Boolean(d?.is_open),
        start: normalizeTime(String(d?.start_time ?? '08:00')),
        end: normalizeTime(String(d?.end_time ?? '18:00')),
        breakStart: d?.break_start ? normalizeTime(String(d.break_start)) : null,
        breakEnd: d?.break_end ? normalizeTime(String(d.break_end)) : null,
      }
    }),
  }
}

async function run<T>(promise: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  let result: { data: T; error: unknown }
  try {
    result = await promise
  } catch (error) {
    throw toApiError(error)
  }
  if (result.error) throw toApiError(result.error)
  return result.data
}

/** Escapa texto para os filtros .or()/.ilike() do PostgREST */
const likeTerm = (s: string) => s.replace(/[%_,()*\\]/g, ' ').trim()

// ---------------------------------------------------------------------------
// Implementação Supabase
// ---------------------------------------------------------------------------
function createSupabaseApi(sb: SupabaseClient): DataApi {
  const toUser = (u: { id: string; email?: string | null } | null | undefined): AuthUser | null =>
    u ? { id: u.id, email: u.email ?? null } : null

  const api: DataApi = {
    mode: 'supabase',

    async getSchedule() {
      const [settings, days] = await Promise.all([
        run(sb.from('clinic_settings').select('*').eq('id', 1).maybeSingle()),
        run(sb.from('business_hours').select('*').order('weekday')),
      ])
      return toSchedule(settings as Record<string, unknown> | null, (days ?? []) as Record<string, unknown>[])
    },

    async listActiveProcedures() {
      const rows = await run(
        sb
          .from('procedures')
          .select('id, name, price, duration_min, active, sort_order, created_at')
          .eq('active', true)
          .order('sort_order')
          .order('name'),
      )
      return (rows ?? []).map(toProcedure)
    },

    async getFreeSlots(date, procedureId) {
      const data = await run(sb.rpc('get_free_slots', { _date: date, _procedure_id: procedureId }))
      return Array.isArray(data) ? (data as string[]) : []
    },

    async getUnavailableDays(from, to, procedureId) {
      const data = await run(sb.rpc('get_unavailable_days', { _from: from, _to: to, _procedure_id: procedureId }))
      return Array.isArray(data) ? (data as string[]) : []
    },

    async createAppointment(input) {
      // Sem .select(): o visitante não tem permissão de leitura (return=minimal)
      await run(
        sb.from('appointments').insert({
          patient_name: input.patient_name,
          phone: input.phone,
          procedure_id: input.procedure_id,
          procedure_name: '-', // o banco preenche com o nome oficial do serviço
          date: input.date,
          time: input.time,
          notes: input.notes || null,
          // o banco grava a hora oficial do aceite; sem aceite, o agendamento é recusado
          consent_at: input.consent ? new Date().toISOString() : null,
        }),
      )
    },

    async getUser() {
      const { data } = await sb.auth.getSession()
      return toUser(data.session?.user)
    },

    onAuthChange(callback) {
      // setTimeout: o Supabase recomenda não chamar a API dentro deste callback (evita travamento)
      const { data } = sb.auth.onAuthStateChange((_event, session) => {
        const user = toUser(session?.user)
        window.setTimeout(() => callback(user), 0)
      })
      return () => data.subscription.unsubscribe()
    },

    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password })
      if (error) throw toApiError(error)
    },

    async signOut() {
      await sb.auth.signOut()
    },

    async isTeamMember() {
      const data = await run(sb.rpc('is_team'))
      return data === true
    },

    async saveSchedule(settings) {
      await run(
        sb.rpc('save_schedule', {
          _settings: {
            slot_interval_min: settings.slotIntervalMin,
            min_advance_min: settings.minAdvanceMin,
            booking_window_days: settings.bookingWindowDays,
            max_future_per_phone: settings.maxFuturePerPhone,
            show_prices: settings.showPrices,
          },
          _days: settings.days.map((d) => ({
            weekday: d.weekday,
            is_open: d.open,
            start_time: d.start,
            end_time: d.end,
            break_start: d.breakStart ?? '',
            break_end: d.breakEnd ?? '',
          })),
        }),
      )
    },

    async listAppointments(range) {
      let query = sb.from('appointments').select('*').order('date').order('time')
      if (range?.from) query = query.gte('date', range.from)
      if (range?.to) query = query.lte('date', range.to)
      const rows = await run(query)
      return (rows ?? []).map((r) => toAppointment(r as Record<string, unknown>))
    },

    async getAppointment(id) {
      const row = await run(sb.from('appointments').select('*').eq('id', id).maybeSingle())
      return row ? toAppointment(row as Record<string, unknown>) : null
    },

    async createAppointmentAdmin(input) {
      await run(sb.from('appointments').insert({ ...input, notes: input.notes || null }))
    },

    async updateAppointment(id, patch) {
      await run(sb.from('appointments').update(patch).eq('id', id))
    },

    async deleteAppointment(id) {
      await run(sb.from('appointments').delete().eq('id', id))
    },

    subscribeAppointments(callback) {
      const channel = sb
        .channel('painel-agendamentos')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, (payload) => {
          callback({
            type: payload.eventType as AppointmentEvent['type'],
            record:
              payload.new && 'id' in payload.new ? toAppointment(payload.new as Record<string, unknown>) : undefined,
          })
        })
        .subscribe()
      return () => {
        void sb.removeChannel(channel)
      }
    },

    async listBlocks(fromDate) {
      let query = sb.from('blocks').select('*').order('date').order('start_time', { nullsFirst: true })
      if (fromDate) query = query.gte('date', fromDate)
      const rows = await run(query)
      return (rows ?? []).map((r) => toBlock(r as Record<string, unknown>))
    },

    async createBlock(input) {
      await run(
        sb.from('blocks').insert({
          date: input.date,
          start_time: input.start_time,
          end_time: input.end_time,
          reason: input.reason || null,
        }),
      )
    },

    async deleteBlock(id) {
      await run(sb.from('blocks').delete().eq('id', id))
    },

    async listProcedures() {
      const rows = await run(sb.from('procedures').select('*').order('sort_order').order('name'))
      return (rows ?? []).map(toProcedure)
    },

    async saveProcedure({ id, ...input }) {
      if (id) await run(sb.from('procedures').update(input).eq('id', id))
      else await run(sb.from('procedures').insert(input))
    },

    async deleteProcedure(id) {
      await run(sb.from('procedures').delete().eq('id', id))
    },

    async listPatients(search) {
      let query = sb.from('patients').select('*').order('name').limit(500)
      const term = likeTerm(search ?? '')
      if (term) {
        const digits = term.replace(/\D/g, '')
        query = digits.length >= 3 ? query.or(`name.ilike.*${term}*,phone.ilike.*${digits}*`) : query.ilike('name', `%${term}%`)
      }
      const rows = await run(query)
      return (rows ?? []).map((r) => toPatient(r as Record<string, unknown>))
    },

    async getPatient(id) {
      const row = await run(sb.from('patients').select('*').eq('id', id).maybeSingle())
      return row ? toPatient(row as Record<string, unknown>) : null
    },

    async savePatient({ id, ...input }) {
      const row = id
        ? await run(sb.from('patients').update(input).eq('id', id).select('*').single())
        : await run(sb.from('patients').insert(input).select('*').single())
      return toPatient(row as Record<string, unknown>)
    },

    async getPatientHistory(id) {
      const [appointments, comandas] = await Promise.all([
        run(sb.from('appointments').select('*').eq('patient_id', id).order('date', { ascending: false }).order('time', { ascending: false })),
        run(sb.from('comandas').select('*').eq('patient_id', id).order('created_at', { ascending: false })),
      ])
      return {
        appointments: (appointments ?? []).map((r) => toAppointment(r as Record<string, unknown>)),
        comandas: (comandas ?? []).map((r) => toComanda(r as Record<string, unknown>)),
      }
    },

    async listComandas(range) {
      let query = sb.from('comandas').select('*').order('number', { ascending: false })
      // created_at é timestamptz: o dia da clínica vai de 03:00 UTC a 03:00 UTC do dia seguinte
      if (range?.from) query = query.gte('created_at', `${range.from}T00:00:00-03:00`)
      if (range?.to) query = query.lte('created_at', `${range.to}T23:59:59.999-03:00`)
      const rows = await run(query)
      return (rows ?? []).map(toComanda)
    },

    async getComanda(id) {
      const row = await run(sb.from('comandas').select('*').eq('id', id).maybeSingle())
      return row ? toComanda(row) : null
    },

    async saveComanda({ id, ...input }) {
      const row = id
        ? await run(sb.from('comandas').update(input).eq('id', id).select('*').single())
        : await run(sb.from('comandas').insert(input).select('*').single())
      return toComanda(row)
    },

    async deleteComanda(id) {
      await run(sb.from('comandas').delete().eq('id', id))
    },
  }
  return api
}

export const api: DataApi = isSupabaseConfigured && supabase ? createSupabaseApi(supabase) : createDemoApi()

export const isDemoMode = api.mode === 'demo'
