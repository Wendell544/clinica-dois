/**
 * Encaixe da arcada 3D no espaço reservado da seção "Reabilitação" (`.story-arch`).
 *
 * A arcada é desenhada pela cena global (atrás do conteúdo), em perspectiva, girando um pouco de
 * um lado para o outro. Para ela caber SEMPRE dentro do espaço reservado — sem encostar no título
 * nem na barra de andamento — calculamos, uma vez por tamanho de tela, a escala e o centro que
 * fazem a caixa da arcada projetada na tela (em todos os giros e estados) ocupar o espaço,
 * centralizada.
 *
 * As rotações precisam bater com as da arcada: `rotX(inclinação) * rotY(giro) * ponto`.
 */

/** Espaço reservado na tela, em px CSS: centro e tamanho */
export type Slot = { cx: number; cy: number; w: number; h: number }

/** Câmera da cena: tamanho da tela (px CSS), campo de visão vertical (graus) e distância */
export type ArchView = { width: number; height: number; fov: number; camZ: number }

/** Pontos da arcada (unidades da forma) já girados em vários estados da animação */
export type ArchSamples = { pts: Float32Array; count: number }

/** Resultado: centro (mundo), escala da forma (mundo) e altura da arcada na tela (px) */
export type ArchFit = { x: number; y: number; S: number; px: number }

/** Inclinação fixa da arcada para a câmera (igual a `rotX(0.42)` no shader) */
const TILT = 0.42
/** Giro da arcada: −0,3 → +0,3 com a rolagem, mais o balanço de ±0,08 do shader */
const YAWS = [-0.38, -0.19, 0, 0.19, 0.38]
/** Estados intermediários entre as duas amostras (início → fim da animação) */
const ALIGNS = [0, 0.5, 1]
/** Folga dentro do espaço reservado */
const MARGIN = 0.94

/**
 * Prepara uma amostra dos pontos da arcada (≈700 por estado) já girados em todos os estados que a
 * animação percorre. Feito uma vez; o encaixe depois só projeta esses pontos.
 */
export function prepareArch(
  arch: Float32Array,
  before: Float32Array,
  count: number,
  perState = 700,
  /** inclinação e giros a cobrir (padrão: os da arcada de partículas) */
  opts: { tilt?: number; yaws?: number[] } = {},
): ArchSamples {
  const yaws = opts.yaws ?? YAWS
  const tilt = opts.tilt ?? TILT
  const stride = Math.max(1, Math.floor(count / perState))
  const perPass = Math.ceil(count / stride)
  const pts = new Float32Array(perPass * yaws.length * ALIGNS.length * 3)
  const cT = Math.cos(tilt)
  const sT = Math.sin(tilt)
  let n = 0
  for (const k of ALIGNS) {
    for (const yaw of yaws) {
      const cY = Math.cos(yaw)
      const sY = Math.sin(yaw)
      for (let i = 0; i < count; i += stride) {
        const o = i * 3
        const x = before[o] + (arch[o] - before[o]) * k
        const y = before[o + 1] + (arch[o + 1] - before[o + 1]) * k
        const z = before[o + 2] + (arch[o + 2] - before[o + 2]) * k
        // rotY (como no shader): (c·x + s·z, y, −s·x + c·z)
        const x1 = cY * x + sY * z
        const z1 = -sY * x + cY * z
        // rotX (como no shader): (x, c·y − s·z, s·y + c·z)
        pts[n++] = x1
        pts[n++] = cT * y - sT * z1
        pts[n++] = sT * y + cT * z1
      }
    }
  }
  return { pts: pts.subarray(0, n), count: n / 3 }
}

/** Caixa (px) dos pontos projetados com centro (x, y) e escala S */
function project(s: ArchSamples, v: ArchView, focal: number, x: number, y: number, S: number) {
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  const { pts } = s
  for (let i = 0; i < pts.length; i += 3) {
    const depth = Math.max(0.1, v.camZ - pts[i + 2] * S)
    const sx = v.width / 2 + (focal * (x + pts[i] * S)) / depth
    const sy = v.height / 2 - (focal * (y + pts[i + 1] * S)) / depth
    if (sx < minX) minX = sx
    if (sx > maxX) maxX = sx
    if (sy < minY) minY = sy
    if (sy > maxY) maxY = sy
  }
  return { minX, maxX, minY, maxY }
}

/**
 * Escala e centro para a arcada ocupar o espaço reservado (centralizada, com folga), em todos os
 * estados da animação. Algumas iterações bastam: a perspectiva só desvia um pouco do caso plano.
 */
export function fitArch(s: ArchSamples, v: ArchView, slot: Slot): ArchFit {
  const focal = v.height / 2 / Math.tan((v.fov * Math.PI) / 360)
  const perPx = v.camZ / focal
  // ponto de partida: centro do espaço no plano z = 0 e uma escala qualquer
  let x = (slot.cx - v.width / 2) * perPx
  let y = (v.height / 2 - slot.cy) * perPx
  let S = 1
  let box = project(s, v, focal, x, y, S)
  for (let it = 0; it < 8; it++) {
    const bw = Math.max(1e-3, box.maxX - box.minX)
    const bh = Math.max(1e-3, box.maxY - box.minY)
    const k = Math.min((slot.w * MARGIN) / bw, (slot.h * MARGIN) / bh)
    S *= k
    box = project(s, v, focal, x, y, S)
    // recentraliza a caixa no espaço (o centro da forma não é o centro da caixa)
    x += (slot.cx - (box.minX + box.maxX) / 2) * perPx
    y -= (slot.cy - (box.minY + box.maxY) / 2) * perPx
    box = project(s, v, focal, x, y, S)
    if (Math.abs(k - 1) < 0.002) break
  }
  return { x, y, S, px: box.maxY - box.minY }
}
