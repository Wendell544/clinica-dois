/**
 * Fotos reais da clínica ficam em src/assets/photos/ (veja o LEIA-ME.md da pasta).
 * O Vite detecta no build quais arquivos existem: se a foto existir ela é usada; se não,
 * o site mostra uma arte no lugar — nada quebra.
 *
 * Formatos: o mesmo nome em .avif, .webp e .jpg/.png vira um <picture> (o navegador baixa o
 * mais leve que entende). Tamanhos: "nome@800.webp", "nome@1600.webp"… viram srcset por largura.
 */
const files = import.meta.glob('../assets/photos/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

type Format = 'avif' | 'webp' | 'jpeg' | 'png'
export type PhotoVariant = { url: string; format: Format; width?: number }

const FORMAT: Record<string, Format> = { avif: 'avif', webp: 'webp', jpg: 'jpeg', jpeg: 'jpeg', png: 'png' }

const byName = new Map<string, PhotoVariant[]>()
for (const [path, url] of Object.entries(files)) {
  const file = path.split('/').pop()!.toLowerCase()
  const match = /^(.+?)(?:@(\d+))?\.(avif|webp|jpe?g|png)$/.exec(file)
  if (!match) continue
  const [, base, width, ext] = match
  const list = byName.get(base) ?? []
  list.push({ url, format: FORMAT[ext], width: width ? Number(width) : undefined })
  byName.set(base, list)
}

const FALLBACK_ORDER: Format[] = ['jpeg', 'png', 'webp', 'avif']

/** Todas as versões de uma foto (vazio se não existir) */
export const photoVariants = (name: string): PhotoVariant[] => byName.get(name.toLowerCase()) ?? []

/** URL única da foto (prefere JPG/PNG, que todo navegador abre) — ou `undefined` */
export function photo(name: string): string | undefined {
  const list = photoVariants(name)
  for (const format of FALLBACK_ORDER) {
    const same = list.filter((v) => v.format === format)
    if (same.length) return same.reduce((a, b) => ((a.width ?? 1e9) >= (b.width ?? 1e9) ? a : b)).url
  }
  return undefined
}

/** srcset de um formato: por largura quando houver "@largura", senão o arquivo único */
export function srcSetFor(list: PhotoVariant[], format: Format) {
  const same = list.filter((v) => v.format === format)
  const sized = same.filter((v) => v.width)
  if (sized.length) return sized.map((v) => `${v.url} ${v.width}w`).join(', ')
  return same[0]?.url
}
