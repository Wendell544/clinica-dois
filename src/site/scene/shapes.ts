/**
 * Formas que as partículas assumem ao longo da página. Tudo é calculado uma vez,
 * a partir dos pontos sorteados na superfície da peça (cada partícula "lembra"
 * de onde saiu do cristal — inclusive se era implante champanhe ou coroa perolada).
 *
 * Unidades: as formas são normalizadas (~1) e a cena as posiciona/escala no shader,
 * para caberem tanto no celular em pé quanto num monitor largo.
 */

export type ParticleData = {
  count: number
  /** ponto na superfície do dente (espaço do modelo) */
  tooth: Float32Array
  /** explosão: casca esférica irregular */
  burst: Float32Array
  /** coração "estofado" (contorno + volume) — a chamada final do rodapé */
  heart: Float32Array
  /** órbitas: (anel, ângulo, espessura) — o shader faz girar */
  orbit: Float32Array
  /** campo de poeira: (x −1…1, fase vertical 0…1, profundidade) */
  field: Float32Array
  /** (atraso, satélite, fase, cor/tamanho) */
  rand: Float32Array
}

function prng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Contorno do coração (curva clássica x = 16 sen³t, y = 13 cos t − 5 cos 2t − 2 cos 3t − cos 4t),
 * normalizado para ~±1 e reamostrado por comprimento de arco (pontos igualmente espaçados).
 */
function heartOutline(samples: number) {
  const N = 720
  const raw: number[] = []
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2
    const x = 16 * Math.sin(t) ** 3
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
    raw.push(x / 16, (y + 2.4) / 16)
  }
  const acc = [0]
  for (let i = 1; i <= N; i++) acc.push(acc[i - 1] + Math.hypot(raw[i * 2] - raw[i * 2 - 2], raw[i * 2 + 1] - raw[i * 2 - 1]))
  const total = acc[N]
  const out = new Float32Array(samples * 2)
  let j = 0
  for (let k = 0; k < samples; k++) {
    const target = (k / samples) * total
    while (j < N - 1 && acc[j + 1] < target) j++
    const f = (target - acc[j]) / Math.max(1e-6, acc[j + 1] - acc[j])
    out[k * 2] = raw[j * 2] + (raw[j * 2 + 2] - raw[j * 2]) * f
    out[k * 2 + 1] = raw[j * 2 + 1] + (raw[j * 2 + 3] - raw[j * 2 + 1]) * f
  }
  return out
}

/** o coração é "estrelado" em volta deste ponto: escalar a partir dele preenche o interior */
const HEART_CENTER_Y = -0.06

export function buildParticles(surface: Float32Array, wanted: number): ParticleData {
  const count = Math.min(wanted, Math.floor(surface.length / 3))
  const rand = prng(29)
  const tooth = surface.slice(0, count * 3)
  const burst = new Float32Array(count * 3)
  const heart = new Float32Array(count * 3)
  const outline = heartOutline(1024)
  const orbit = new Float32Array(count * 3)
  const field = new Float32Array(count * 3)
  const extra = new Float32Array(count * 4)

  for (let i = 0; i < count; i++) {
    const o = i * 3

    // explosão: direção uniforme na esfera, raio irregular (mais denso por dentro)
    const u = rand() * 2 - 1
    const phi = rand() * Math.PI * 2
    const ring = Math.sqrt(1 - u * u)
    const radius = 0.5 + 0.85 * Math.pow(rand(), 0.7)
    burst[o] = ring * Math.cos(phi) * radius
    burst[o + 1] = u * radius * 0.86
    burst[o + 2] = ring * Math.sin(phi) * radius

    // coração: metade dos grãos desenha o contorno (a linha que brilha), o resto estofa o volume
    // — frente e verso abaulados, mais fino perto da borda
    const q = Math.floor(rand() * 1024) * 2
    const edge = rand() < 0.5
    const r = edge ? 1 - rand() * 0.035 : Math.sqrt(rand()) * 0.97
    const hx = outline[q] * r
    const hy = HEART_CENTER_Y + (outline[q + 1] - HEART_CENTER_Y) * r
    const puff = 0.3 * Math.sqrt(Math.max(0, 1 - r * r))
    heart[o] = hx
    heart[o + 1] = hy
    heart[o + 2] = (rand() < 0.5 ? -1 : 1) * puff * (0.85 + 0.15 * rand()) + (rand() - 0.5) * 0.025

    orbit[o] = i % 3
    orbit[o + 1] = rand() * Math.PI * 2
    orbit[o + 2] = (rand() + rand() - 1) * 1.0

    field[o] = rand() * 2 - 1
    field[o + 1] = rand()
    field[o + 2] = -6 + rand() * 8.4

    const e = i * 4
    extra[e] = rand()
    extra[e + 1] = rand()
    extra[e + 2] = rand()
    extra[e + 3] = rand()
  }

  return { count, tooth, burst, heart, orbit, field, rand: extra }
}
