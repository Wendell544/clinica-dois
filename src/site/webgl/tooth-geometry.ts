/**
 * Geometria procedural da peça 3D — coroa de porcelana sobre implante — sem arquivos de modelo.
 *
 * 1. A forma é descrita por uma SDF (signed distance function): a coroa (elipsoide + 4 cúspides
 *    + sulco central, em união suave), o pilar, o colar polido e o corpo do implante com rosca em
 *    hélice de verdade (o raio varia com a altura e com o ângulo).
 * 2. A SDF vira malha com "Surface Nets" — variante simples e robusta do marching cubes.
 * 3. Cada vértice é "puxado" para a superfície exata e recebe a normal pelo gradiente
 *    da SDF, o que deixa o sombreamento liso mesmo com poucos triângulos.
 * 4. Cada vértice sabe se é porcelana (coroa) ou metal (pilar + implante): atributo `metal`.
 *
 * Custo: ~30–80 ms uma única vez, rodando num Web Worker (não trava a página).
 */

export type ToothMesh = {
  positions: Float32Array
  normals: Float32Array
  /** Oclusão ambiente por vértice (0 = fenda escura · 1 = exposto), "assada" uma vez */
  ao: Float32Array
  /** 0 = porcelana (coroa) · 1 = metal (pilar e implante) */
  metal: Float32Array
  indices: Uint16Array | Uint32Array
  /** Altura total do dente (unidades do modelo), para enquadrar a câmera */
  height: number
  /** Pontos sobre a superfície (x,y,z), sorteados por área — viram as partículas do estilhaçar */
  surface: Float32Array
}

/** Gerador pseudoaleatório com semente (o desenho sai igual em toda visita) */
export function seeded(seed = 7) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Sorteia `count` pontos na superfície da malha, proporcionalmente à área de cada triângulo */
export function sampleSurface(positions: Float32Array, indices: ArrayLike<number>, count: number): Float32Array {
  const tris = indices.length / 3
  const cumulative = new Float64Array(tris)
  let total = 0
  for (let t = 0; t < tris; t++) {
    const a = indices[t * 3] * 3, b = indices[t * 3 + 1] * 3, c = indices[t * 3 + 2] * 3
    const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2]
    const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2]
    total += 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx)
    cumulative[t] = total
  }
  const out = new Float32Array(count * 3)
  const rand = seeded(11)
  for (let i = 0; i < count; i++) {
    // busca binária do triângulo sorteado
    const r = rand() * total
    let lo = 0, hi = tris - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (cumulative[mid] < r) lo = mid + 1
      else hi = mid
    }
    const a = indices[lo * 3] * 3, b = indices[lo * 3 + 1] * 3, c = indices[lo * 3 + 2] * 3
    let u = rand(), v = rand()
    if (u + v > 1) {
      u = 1 - u
      v = 1 - v
    }
    for (let k = 0; k < 3; k++) out[i * 3 + k] = positions[a + k] + u * (positions[b + k] - positions[a + k]) + v * (positions[c + k] - positions[a + k])
  }
  return out
}

// ---------------------------------------------------------------------------
// Primitivas de distância (fórmulas de Inigo Quilez)
// ---------------------------------------------------------------------------

const len3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z)

/** União suave: mistura as duas formas como se fossem "massa" */
function smin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

/** Subtração/interseção suave */
function smax(a: number, b: number, k: number) {
  return -smin(-a, -b, k)
}

function sdEllipsoid(px: number, py: number, pz: number, rx: number, ry: number, rz: number) {
  const k0 = len3(px / rx, py / ry, pz / rz)
  const k1 = len3(px / (rx * rx), py / (ry * ry), pz / (rz * rz))
  return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1
}

// ---------------------------------------------------------------------------
// A forma: coroa sobre implante
// ---------------------------------------------------------------------------

/** Coroa (porcelana): elipsoide levemente achatado + 4 cúspides + sulco central. Eixo Y para cima. */
function crownSdf(x: number, y: number, z: number): number {
  let d = sdEllipsoid(x, y - 0.5, z, 0.8, 0.52, 0.68)
  // quatro cúspides no topo (levemente assimétricas, como num dente de verdade)
  d = smin(d, len3(x - 0.34, y - 0.83, z - 0.27) - 0.28, 0.24)
  d = smin(d, len3(x + 0.35, y - 0.86, z - 0.25) - 0.29, 0.24)
  d = smin(d, len3(x - 0.31, y - 0.79, z + 0.29) - 0.27, 0.24)
  d = smin(d, len3(x + 0.33, y - 0.82, z + 0.28) - 0.28, 0.24)
  // sulco central entre as cúspides
  d = smax(d, -(len3(x, y - 1.22, z) - 0.37), 0.16)
  // colo: a coroa se fecha suavemente em direção ao pilar
  d = smax(d, -(y + 0.06) - 0.02 * len3(x, 0, z), 0.12)
  return d
}

const IMPLANT = {
  /** pilar (onde a coroa encaixa) */
  abutTop: 0.2,
  abutBottom: -0.22,
  /** colar polido */
  collarBottom: -0.36,
  collarR: 0.33,
  /** corpo com rosca */
  bodyBottom: -1.34,
  coreTop: 0.29,
  coreBottom: 0.22,
  pitch: 0.16,
  depth: 0.068,
}

/** Pilar + colar + corpo do implante com rosca em hélice (metal). */
function implantSdf(x: number, y: number, z: number): number {
  const I = IMPLANT
  const r = Math.sqrt(x * x + z * z)
  // pilar: tronco de cone (mais largo embaixo)
  const kA = Math.min(1, Math.max(0, (I.abutTop - y) / (I.abutTop - I.abutBottom)))
  const abut = Math.max(r - (0.24 + 0.05 * kA), y - I.abutTop, I.abutBottom - y - 0.01)
  // colar polido, com bordas arredondadas
  const collar = smax(smax(r - I.collarR, y - I.abutBottom, 0.05), I.collarBottom - y, 0.03)
  // corpo: núcleo que afina para baixo + rosca (triângulo arredondado) que some nas pontas
  const k = Math.min(1, Math.max(0, (I.collarBottom - y) / (I.collarBottom - I.bodyBottom)))
  let core = I.coreTop + (I.coreBottom - I.coreTop) * k
  // ápice arredondado
  const apex = Math.max(0, (y - (I.bodyBottom + 0.16)) / -0.16)
  core *= Math.sqrt(Math.max(0, 1 - apex * apex * 0.85))
  const a = Math.atan2(z, x)
  const phase = ((((I.collarBottom - y) / I.pitch + a / (Math.PI * 2)) % 1) + 1) % 1
  const tri = 1 - Math.abs(phase * 2 - 1)
  const ends = Math.min(1, Math.max(0, (I.collarBottom - 0.04 - y) / 0.1)) * Math.min(1, Math.max(0, (y - I.bodyBottom - 0.06) / 0.14))
  const thread = I.depth * Math.min(1, tri * 1.7) * ends
  const body = smax(smax(r - core - thread, y - I.collarBottom - 0.02, 0.04), I.bodyBottom - y, 0.08)
  return Math.min(abut, smin(collar, body, 0.04))
}

/** Distância com sinal até a superfície da peça (negativo = dentro). Eixo Y para cima. */
export function toothSdf(x: number, y: number, z: number): number {
  return Math.min(crownSdf(x, y, z), implantSdf(x, y, z))
}

/** 0 = porcelana · 1 = metal (pelo que estiver mais perto) */
function metalAt(x: number, y: number, z: number): number {
  const d = crownSdf(x, y, z) - implantSdf(x, y, z)
  return Math.min(1, Math.max(0, d / 0.03 + 0.5))
}

/** Gradiente da SDF (= normal da superfície), por diferenças centrais */
function gradient(x: number, y: number, z: number, out: Float32Array, o: number) {
  const e = 0.0015
  const gx = toothSdf(x + e, y, z) - toothSdf(x - e, y, z)
  const gy = toothSdf(x, y + e, z) - toothSdf(x, y - e, z)
  const gz = toothSdf(x, y, z + e) - toothSdf(x, y, z - e)
  const l = len3(gx, gy, gz) || 1
  out[o] = gx / l
  out[o + 1] = gy / l
  out[o + 2] = gz / l
}

// ---------------------------------------------------------------------------
// Surface Nets: SDF → malha de triângulos
// ---------------------------------------------------------------------------

/**
 * @param cell tamanho da célula da grade (menor = mais detalhe e mais triângulos)
 */
export function buildToothMesh(cell = 0.032, samples = 0): ToothMesh {
  const min = [-1.02, -1.46, -0.86]
  const max = [1.02, 1.28, 0.86]
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1
  const ny = Math.ceil((max[1] - min[1]) / cell) + 1
  const nz = Math.ceil((max[2] - min[2]) / cell) + 1

  // 1) Amostra a SDF em todos os pontos da grade
  const field = new Float32Array(nx * ny * nz)
  for (let k = 0; k < nz; k++) {
    const z = min[2] + k * cell
    for (let j = 0; j < ny; j++) {
      const y = min[1] + j * cell
      const row = nx * (j + ny * k)
      for (let i = 0; i < nx; i++) field[row + i] = toothSdf(min[0] + i * cell, y, z)
    }
  }
  const at = (i: number, j: number, k: number) => field[i + nx * (j + ny * k)]

  // 2) Um vértice por célula que a superfície atravessa (média dos cruzamentos nas arestas)
  const cx = nx - 1, cy = ny - 1, cz = nz - 1
  const cellVertex = new Int32Array(cx * cy * cz).fill(-1)
  const pos: number[] = []
  const v = new Float32Array(8)
  // Arestas do cubo: pares de cantos que diferem em um único eixo (bit 0 = x, 1 = y, 2 = z)
  const edges: [number, number][] = []
  for (let c = 0; c < 8; c++) for (let b = 0; b < 3; b++) if (!(c & (1 << b))) edges.push([c, c | (1 << b)])

  for (let k = 0; k < cz; k++) {
    for (let j = 0; j < cy; j++) {
      for (let i = 0; i < cx; i++) {
        let mask = 0
        for (let c = 0; c < 8; c++) {
          const val = at(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))
          v[c] = val
          if (val < 0) mask |= 1 << c
        }
        if (mask === 0 || mask === 255) continue
        let sx = 0, sy = 0, sz = 0, n = 0
        for (const [a, b] of edges) {
          if (((mask >> a) & 1) === ((mask >> b) & 1)) continue
          const t = v[a] / (v[a] - v[b])
          const ax = a & 1, ay = (a >> 1) & 1, az = (a >> 2) & 1
          sx += ax + t * ((b & 1) - ax)
          sy += ay + t * (((b >> 1) & 1) - ay)
          sz += az + t * (((b >> 2) & 1) - az)
          n++
        }
        cellVertex[i + cx * (j + cy * k)] = pos.length / 3
        pos.push(min[0] + (i + sx / n) * cell, min[1] + (j + sy / n) * cell, min[2] + (k + sz / n) * cell)
      }
    }
  }

  // 3) Um quadrilátero para cada aresta da grade que cruza a superfície
  const idx: number[] = []
  const cellAt = (i: number, j: number, k: number) => cellVertex[i + cx * (j + cy * k)]
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    if (flip) idx.push(a, d, c, a, c, b)
    else idx.push(a, b, c, a, c, d)
  }
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const inside = at(i, j, k) < 0
        // aresta em X: células vizinhas variam em Y e Z
        if (i < cx && j > 0 && k > 0 && j < cy && k < cz && inside !== at(i + 1, j, k) < 0)
          quad(cellAt(i, j - 1, k - 1), cellAt(i, j, k - 1), cellAt(i, j, k), cellAt(i, j - 1, k), !inside)
        // aresta em Y: células vizinhas variam em Z e X
        if (j < cy && k > 0 && i > 0 && k < cz && i < cx && inside !== at(i, j + 1, k) < 0)
          quad(cellAt(i - 1, j, k - 1), cellAt(i - 1, j, k), cellAt(i, j, k), cellAt(i, j, k - 1), !inside)
        // aresta em Z: células vizinhas variam em X e Y
        if (k < cz && i > 0 && j > 0 && i < cx && j < cy && inside !== at(i, j, k + 1) < 0)
          quad(cellAt(i - 1, j - 1, k), cellAt(i, j - 1, k), cellAt(i, j, k), cellAt(i - 1, j, k), !inside)
      }
    }
  }

  // 4) Projeta cada vértice na superfície exata e calcula a normal
  const count = pos.length / 3
  const positions = new Float32Array(pos)
  const normals = new Float32Array(count * 3)
  for (let p = 0; p < count; p++) {
    const o = p * 3
    for (let it = 0; it < 2; it++) {
      gradient(positions[o], positions[o + 1], positions[o + 2], normals, o)
      const dist = toothSdf(positions[o], positions[o + 1], positions[o + 2])
      positions[o] -= normals[o] * dist
      positions[o + 1] -= normals[o + 1] * dist
      positions[o + 2] -= normals[o + 2] * dist
    }
    gradient(positions[o], positions[o + 1], positions[o + 2], normals, o)
  }

  // 5) Oclusão ambiente: quanto a superfície "enxerga" ao longo da normal (sulcos e bifurcação escurecem)
  const ao = new Float32Array(count)
  for (let p = 0; p < count; p++) {
    const o = p * 3
    let occ = 0
    let weight = 1
    for (let s = 1; s <= 5; s++) {
      const h = 0.025 + 0.055 * s
      const d = toothSdf(positions[o] + normals[o] * h, positions[o + 1] + normals[o + 1] * h, positions[o + 2] + normals[o + 2] * h)
      occ += (h - d) * weight
      weight *= 0.62
    }
    ao[p] = Math.max(0, Math.min(1, 1 - 2.4 * occ))
  }

  // 6) Porcelana ou metal
  const metal = new Float32Array(count)
  for (let p = 0; p < count; p++) metal[p] = metalAt(positions[p * 3], positions[p * 3 + 1], positions[p * 3 + 2])

  // Centraliza verticalmente
  let minY = Infinity, maxY = -Infinity
  for (let p = 1; p < positions.length; p += 3) {
    if (positions[p] < minY) minY = positions[p]
    if (positions[p] > maxY) maxY = positions[p]
  }
  const midY = (minY + maxY) / 2
  for (let p = 1; p < positions.length; p += 3) positions[p] -= midY

  const indices = count < 65536 ? new Uint16Array(idx) : new Uint32Array(idx)
  return { positions, normals, ao, metal, indices, height: maxY - minY, surface: sampleSurface(positions, indices, samples) }
}
