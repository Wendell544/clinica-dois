/**
 * Configuração lida no build (sem importar o cliente do Supabase — este arquivo é leve
 * e pode ser usado em qualquer lugar, inclusive no carregamento inicial).
 */
const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

/** true quando as variáveis do Supabase estão configuradas (senão o site roda em modo demonstração). */
export const isSupabaseConfigured = Boolean(url && key && !url.includes('SEU-PROJETO'))

/** Sem Supabase: versão de demonstração (dados só no navegador, faixa no topo e noindex). */
export const IS_DEMO = !isSupabaseConfigured

export const SUPABASE_URL = url ?? ''
export const SUPABASE_ANON_KEY = key ?? ''
