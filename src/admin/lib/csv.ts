/**
 * CSV no formato que o Excel em português abre direto: separador ";", vírgula decimal
 * e BOM UTF-8 (acentos corretos).
 */

export type CsvCell = string | number | null | undefined

/** Evita "injeção de fórmula": texto vindo do site que comece com = + - @ vira texto puro. */
function safeText(value: string) {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
}

function cell(value: CsvCell) {
  if (value === null || value === undefined) return ''
  const text = typeof value === 'number' ? String(value).replace('.', ',') : safeText(value)
  return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function toCsv(header: string[], rows: CsvCell[][]) {
  return '\uFEFF' + [header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n')
}

/** Valor em reais com 2 casas e vírgula ("1234,50"): o Excel em português lê como número */
export const money = (value: number) => (Math.round(value * 100) / 100).toFixed(2).replace('.', ',')

export function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
