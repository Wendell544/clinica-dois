/** Erro com mensagem amigável em português, pronta para exibir ao usuário. */
export class ApiError extends Error {
  code?: string
  constructor(message: string, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

type RawError = { message?: string; code?: string; details?: string; hint?: string; status?: number; name?: string }

/** Traduz erros do Supabase/Postgres/rede para mensagens claras. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  const e = (error ?? {}) as RawError
  const message = e.message ?? ''

  // Dois agendamentos no mesmo horário: barrado pela restrição de exclusão do banco
  if (e.code === '23P01' || message.includes('appointments_no_overlap'))
    return new ApiError('Este horário já está ocupado por outro agendamento. Escolha outro horário.', 'slot_taken')
  if (e.code === '23505') {
    if (message.includes('blocks')) return new ApiError('Este bloqueio já existe.', 'duplicate')
    if (message.includes('patients')) return new ApiError('Já existe um paciente com este telefone.', 'duplicate')
    return new ApiError('Já existe um registro igual a este.', 'duplicate')
  }
  // Mensagens das nossas validações no banco (raise exception … using errcode = 'P0001', hint = código)
  if (e.code === 'P0001' && message) {
    const code = e.hint === 'slot_taken' || e.hint === 'slot_unavailable' || e.hint === 'limit' ? e.hint : 'validation'
    return new ApiError(message, code)
  }
  // Dados fora do formato esperado (checagens das tabelas)
  if (e.code === '23514' || e.code === '22P02' || e.code === '22007' || e.code === '22008')
    return new ApiError('Confira os dados informados e tente novamente.', 'validation')
  if (e.code === '42501' || /row-level security|permission denied/i.test(message))
    return new ApiError('Você não tem permissão para esta ação.', 'forbidden')
  if (/invalid login credentials/i.test(message)) return new ApiError('E-mail ou senha incorretos.', 'auth')
  if (/email not confirmed/i.test(message)) return new ApiError('Confirme seu e-mail antes de entrar.', 'auth')
  if (/failed to fetch|network|load failed|fetch failed/i.test(message))
    return new ApiError('Sem conexão com o servidor. Verifique sua internet e tente novamente.', 'network')
  return new ApiError(message || 'Ocorreu um erro inesperado. Tente novamente.', e.code)
}
