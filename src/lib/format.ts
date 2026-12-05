export const onlyDigits = (value: string) => value.replace(/\D/g, '')

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const formatCurrency = (value: number) => brl.format(Number.isFinite(value) ? value : 0)

const intFmt = new Intl.NumberFormat('pt-BR')
export const formatNumber = (value: number) => intFmt.format(value)

/** (83) 9 0000-0000 */
export function formatPhone(value: string) {
  const d = onlyDigits(value).replace(/^55(?=\d{10,11}$)/, '').slice(0, 11)
  if (d.length <= 2) return d.length ? `(${d}` : ''
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 3)} ${d.slice(3, 7)}-${d.slice(7)}`
}

export const isValidPhone = (value: string) => {
  const d = onlyDigits(value)
  return d.length === 10 || d.length === 11
}

/** 000.000.000-00 */
export function formatCpf(value: string) {
  const d = onlyDigits(value).slice(0, 11)
  return d
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4')
}

export function isValidCpf(value: string) {
  const cpf = onlyDigits(value)
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false
  const calc = (len: number) => {
    let sum = 0
    for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i)
    const rest = (sum * 10) % 11
    return rest === 10 ? 0 : rest
  }
  return calc(9) === Number(cpf[9]) && calc(10) === Number(cpf[10])
}

/** Converte "1.234,56" / "1234.56" / 1234.56 em número. */
export function parseMoney(value: string | number) {
  if (typeof value === 'number') return value
  const clean = value.replace(/[^\d,.-]/g, '')
  if (clean.includes(',')) return Number(clean.replace(/\./g, '').replace(',', '.')) || 0
  return Number(clean) || 0
}

/** Remove complementos de unidade do nome do procedimento para exibição pública. */
export const publicProcedureName = (name: string) => name.replace(/\s*\((elemento|unidade|arcada)\)\s*/gi, '').trim()

export const padNumber = (value: number, size = 6) => String(value).padStart(size, '0')
