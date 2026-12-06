/**
 * Arcada 3D de porcelana da seção "Reabilitação" — 10 dentes numa única chamada de desenho
 * (instâncias). Três posições começam vazias e a rolagem conta a reabilitação com implantes:
 *
 *   avaliação  → uma leitura rubi atravessa a arcada e os dentes que faltam aparecem como contorno
 *   implante   → nos espaços, implantes de titânio (champanhe) sobem girando até o lugar
 *   coroa      → as coroas se materializam sobre os implantes, com borda champanhe
 *   sorriso    → os implantes "entram" no osso (somem) e um reflexo atravessa a arcada completa
 *
 * Cada instância tem a coroa e o implante na mesma geometria (atributo `aPart`): nos dentes
 * naturais o implante é recolhido no shader, então tudo continua sendo um só desenho.
 *
 * Interação (o motor cuida dos gestos): levantar dentes sob o mouse/dedo, onda ao tocar, giro.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshPhysicalMaterial,
  Quaternion,
  Vector2,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { DISSOLVE } from './glsl'

/** Inclinação da arcada para a câmera: quase de frente, um pouco de baixo (a curva sobe atrás) */
export const ARCH_TILT = 0.12
/** Giros que a arcada pode fazer (rolagem + arrastar + mouse) — usados para caber no espaço */
export const ARCH_YAWS = [-0.46, -0.23, 0, 0.23, 0.46]

type Kind = 'central' | 'lateral' | 'canine' | 'premolar1' | 'premolar2'
/** largura, altura e espessura de cada coroa (incisivo central = 1 de largura) e o formato da borda */
const DIMS: Record<Kind, [number, number, number, number]> = {
  central: [1, 1.42, 0.74, 0],
  lateral: [0.8, 1.22, 0.64, 0],
  canine: [0.86, 1.36, 0.82, 1],
  premolar1: [0.76, 1.12, 0.9, 2],
  premolar2: [0.72, 1.06, 0.9, 2],
}
/** os 10 dentes que aparecem num sorriso (5 de cada lado) */
const ORDER: Kind[] = ['central', 'lateral', 'canine', 'premolar1', 'premolar2']

/**
 * Posições que começam vazias (índices da esquerda para a direita: pré-molar 2 … central | central
 * … pré-molar 2): canino esquerdo, central esquerdo e canino direito — visíveis de frente.
 */
export const ARCH_GAPS = [2, 4, 7]

type Tooth = {
  w: number
  h: number
  d: number
  /** formato da borda: 0 reta (incisivo) · 1 ponta (canino) · 2 cúspide (pré-molar) */
  kind: number
  x: number
  y: number
  z: number
  /** giro para acompanhar a curva da arcada */
  yaw: number
  gap: boolean
}

/** Coroa unitária: largura 1, altura 1 (do colo, y = 0, até a borda, y = −1), espessura 1 */
function crownGeometry(): BufferGeometry {
  let g: BufferGeometry = new RoundedBoxGeometry(1, 1, 1, 6, 0.3)
  g.deleteAttribute('normal')
  g.deleteAttribute('uv')
  g = mergeVertices(g)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i)
    const y = p.getY(i)
    let z = p.getZ(i)
    const t = y + 0.5 // 0 = borda incisal (embaixo) · 1 = colo (junto da gengiva)
    x *= 1 - 0.3 * t * t // afunila em direção ao colo
    z *= 0.4 + 0.6 * t // borda fina, colo mais grosso
    if (z > 0) z += 0.15 * Math.max(0, 1 - 4 * x * x) * Math.sin(Math.PI * (0.1 + 0.9 * t)) // face da frente abaulada
    if (z < 0) z -= 0.06 * Math.max(0, 1 - 4 * x * x) * t // face de trás levemente côncava → convexa no colo
    let ny = y - 0.5
    if (t < 0.18) ny += 0.11 * 4 * x * x * (1 - t / 0.18) // cantos da borda arredondados
    p.setXYZ(i, x, ny, z)
  }
  g.computeVertexNormals()
  g.setAttribute('aPart', new BufferAttribute(new Float32Array(p.count), 1))
  return g
}

/**
 * Implante unitário (eixo Y, do pilar em y = −0,2 até o ápice em y = 1,12), com rosca em hélice
 * de verdade: girar o implante faz a rosca "andar", como num parafuso.
 */
function implantGeometry(): BufferGeometry {
  const U = 28
  // perfil: [y, raio do núcleo, tem rosca]
  const rows: [number, number, boolean][] = []
  rows.push([-0.2, 0, false], [-0.2, 0.085, false])
  for (let i = 0; i <= 6; i++) {
    const y = -0.2 + (i / 6) * 0.25
    rows.push([y, 0.09 + 0.035 * (i / 6), false]) // pilar (afunila para baixo, onde a coroa encaixa)
  }
  rows.push([0.05, 0.17, false], [0.15, 0.17, false]) // colar polido
  const T = 64
  for (let i = 0; i <= T; i++) {
    const k = i / T
    rows.push([0.15 + k * 0.87, 0.152 - 0.04 * k, true])
  }
  for (let i = 1; i <= 4; i++) {
    const k = i / 4
    rows.push([1.02 + 0.1 * k, 0.112 * Math.cos((k * Math.PI) / 2) + 0.02 * (1 - k), false])
  }
  rows.push([1.13, 0, false])

  const pitch = 0.088
  const depth = 0.034
  const pos: number[] = []
  for (const [y, r, threaded] of rows) {
    for (let u = 0; u < U; u++) {
      const a = (u / U) * Math.PI * 2
      let rr = r
      if (threaded) {
        const phase = (((y - 0.15) / pitch - u / U) % 1 + 1) % 1
        const tri = 1 - Math.abs(phase * 2 - 1)
        rr += depth * Math.min(1, tri * 1.6)
      }
      pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr)
    }
  }
  const idx: number[] = []
  for (let j = 0; j < rows.length - 1; j++) {
    for (let u = 0; u < U; u++) {
      const a = j * U + u
      const b = j * U + ((u + 1) % U)
      const c = (j + 1) * U + u
      const d = (j + 1) * U + ((u + 1) % U)
      idx.push(a, c, b, b, c, d)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  g.setAttribute('aPart', new BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1))
  return g
}

/** Distribui os dentes por uma curva de arcada (meia elipse), do meio para trás */
function layout(): Tooth[] {
  const A = 2.9
  const B = 3.2
  const steps = 600
  const maxT = 1.75
  const len = new Float64Array(steps + 1)
  for (let i = 1; i <= steps; i++) {
    const t0 = ((i - 1) / steps) * maxT
    const t1 = (i / steps) * maxT
    len[i] = len[i - 1] + Math.hypot(A * (Math.sin(t1) - Math.sin(t0)), B * (Math.cos(t1) - Math.cos(t0)))
  }
  const thetaAt = (L: number) => {
    let i = 1
    while (i < steps && len[i] < L) i++
    const f = (L - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1])
    return ((i - 1 + f) / steps) * maxT
  }
  const sides: Tooth[][] = []
  for (const side of [-1, 1]) {
    const row: Tooth[] = []
    let L = 0.006
    ORDER.forEach((kind, k) => {
      const [w, h, d, edge] = DIMS[kind]
      const th = thetaAt(L + w / 2) * side
      row.push({
        w,
        h,
        d,
        kind: edge,
        x: A * Math.sin(th),
        y: 0.03 * k * k,
        z: -B * (1 - Math.cos(th)),
        yaw: Math.atan2(B * Math.sin(th), A * Math.cos(th)),
        gap: false,
      })
      L += w + 0.012
    })
    sides.push(side < 0 ? row.reverse() : row)
  }
  const teeth = [...sides[0], ...sides[1]]
  for (const i of ARCH_GAPS) teeth[i].gap = true
  return teeth
}

export type ArchState = {
  /** leitura da avaliação: posição (unidades, ao longo de x) e intensidade */
  scan: number
  scanI: number
  /** 0–1: contorno dos dentes que faltam (avaliação) */
  ghost: number
  /** 0–1: implantes subindo e girando até o lugar */
  implant: number
  /** 0–1: coroas se materializando sobre os implantes */
  crown: number
  /** 0–1: implantes somem (ficam "dentro do osso") no sorriso completo */
  implantOut: number
  /** posição do reflexo ao longo da arcada (unidades) e intensidade */
  shine: number
  shineI: number
  /** por dente: quanto está levantado (0–1) e o salto da onda (unidades) */
  lift: Float32Array
  bounce: Float32Array
  /** limiar de dissolução: ≤ 0 inteira · ≥ 1,16 some */
  threshold: number
}

export type Arch3D = {
  group: Group
  count: number
  /** centro de cada dente (espaço da arcada) — para saber o que está sob o mouse */
  centers: Vector3[]
  /** pontos para caber no espaço da seção: cantos das coroas (e topo dos implantes) */
  samples: { after: Float32Array; before: Float32Array; count: number }
  update: (s: ArchState) => void
  dispose: () => void
}

const RUBI = new Color().setRGB(0.91, 0.47, 0.54)
const CHAMP = new Color().setRGB(1, 0.78, 0.48)

export function createArch3D(): Arch3D {
  const teeth = layout()
  const n = teeth.length
  const crown = crownGeometry()
  const implant = implantGeometry()
  const geometry = mergeGeometries([crown, implant])!
  crown.dispose()
  implant.dispose()
  const uniforms = {
    uThreshold: { value: 1.2 },
    uDissolveY: { value: new Vector2(-1, 1) },
    uShine: { value: -9 },
    uShineI: { value: 0 },
    uScan: { value: -9 },
    uScanI: { value: 0 },
    uEdge: { value: new Color().setRGB(1, 0.72, 0.36) },
    /**
     * coroas que faltavam: anéis de contorno (planejamento digital) que depois se preenchem a partir do implante.
     * uGapLineY: anéis visíveis acima deste y (9 = nenhum) · uGapFill: coroa preenchida acima deste y (9 = nada, -9 = inteira)
     */
    uGapLineY: { value: 9 },
    uGapFill: { value: 9 },
    uGapEdge: { value: RUBI.clone() },
    /** implantes: deslocamento ao longo do eixo, giro e limiar de dissolução */
    uImplantY: { value: -2.3 },
    uSpin: { value: 0 },
    uImplantThr: { value: 1.2 },
  }
  const material = new MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.24,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    sheen: 0.35,
    sheenRoughness: 0.55,
    sheenColor: new Color('#fff1dc'),
    envMapIntensity: 1.15,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aKind;
attribute float aGap;
attribute float aPart;
uniform float uImplantY;
uniform float uSpin;
varying vec3 vObj;
varying vec3 vArch;
varying vec3 vSeed;
varying float vPart;
varying float vGap;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        // o implante é redondo no mundo (a instância estica x/z conforme o dente) e gira no próprio eixo
        float dcSx = length(instanceMatrix[0].xyz);
        float dcSz = length(instanceMatrix[2].xyz);
        float dcC = cos(uSpin), dcS = sin(uSpin);
        if (aPart > 0.5) {
          objectNormal.xz = mat2(dcC, dcS, -dcS, dcC) * objectNormal.xz;
          objectNormal.xz *= vec2(dcSx, dcSz) / 0.78;
        }`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        if (aPart > 0.5) {
          if (aGap < 0.5) transformed = vec3(0.0); // dente natural: sem implante
          else {
            transformed.xz = mat2(dcC, dcS, -dcS, dcC) * transformed.xz;
            transformed.xz *= vec2(0.78 / dcSx, 0.78 / dcSz);
            transformed.y += uImplantY;
          }
        } else {
          // borda: canino em ponta, pré-molar com uma cúspide suave
          float edgeZone = smoothstep(-0.72, -1.0, transformed.y);
          float mid = 1.0 - min(1.0, abs(transformed.x) * 2.0);
          if (aKind > 0.5 && aKind < 1.5) transformed.y -= 0.17 * mid * mid * edgeZone;
          if (aKind > 1.5) transformed.y -= 0.08 * mid * edgeZone;
        }
        vPart = aPart;
        vGap = aGap;
        vObj = transformed;
        vArch = (instanceMatrix * vec4(transformed, 1.0)).xyz;
        vSeed = instanceMatrix[3].xyz;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vObj;
varying vec3 vArch;
varying vec3 vSeed;
varying float vPart;
varying float vGap;
uniform float uThreshold;
uniform float uShine;
uniform float uShineI;
uniform float uScan;
uniform float uScanI;
uniform vec3 uEdge;
uniform float uGapLineY;
uniform float uGapFill;
uniform vec3 uGapEdge;
uniform float uImplantThr;
${DISSOLVE}`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        // entrada/saída da arcada inteira
        float dcN = dcDissolve(vObj + vec3(vSeed.x, 0.0, vSeed.z) * 0.31);
        if (dcN < uThreshold) discard;
        float dcEdge = 1.0 - smoothstep(0.0, 0.05, dcN - uThreshold);
        vec3 dcEdgeCol = uEdge;
        float dcGE = 0.0;
        if (vPart > 0.5) {
          // implantes: aparecem e depois somem em faíscas douradas
          float dcG = dcNoise(vObj * 6.0 + vSeed * 2.3) * 0.7 + dcNoise(vObj * 13.0 + 1.3) * 0.3;
          if (dcG < uImplantThr) discard;
          dcGE = (1.0 - smoothstep(0.0, 0.06, dcG - uImplantThr)) * step(-0.5, uImplantThr);
        } else if (vGap > 0.5) {
          // coroas que faltavam: anéis de contorno (como no planejamento digital), depois a coroa
          // se completa do implante até a borda — nunca "furos" no esmalte
          float dcFill = step(uGapFill, vObj.y);
          float dcRing = (1.0 - dcFill) * step(uGapLineY, vObj.y) * step(fract(vObj.y * 7.0 + 0.35), 0.3);
          if (dcFill + dcRing < 0.5) discard;
          dcGE = max(dcRing * 0.55, dcFill * (1.0 - smoothstep(0.0, 0.07, vObj.y - uGapFill)));
        }
        if (dcGE > dcEdge) {
          dcEdge = dcGE;
          dcEdgeCol = vPart > 0.5 ? vec3(1.0, 0.78, 0.48) : uGapEdge;
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vPart > 0.5) {
          // titânio com acabamento champanhe
          diffuseColor.rgb = vec3(0.9, 0.76, 0.54);
        } else {
          // borda incisal levemente translúcida e colo um pouco mais quente: dente de verdade
          diffuseColor.rgb *= mix(vec3(0.9, 0.88, 0.9), vec3(1.0), smoothstep(-0.98, -0.74, vObj.y));
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.97, 0.92, 0.86), smoothstep(-0.2, -0.02, vObj.y));
        }`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 1.0, vPart);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.26, vPart);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += dcEdgeCol * dcEdge * 3.0;
        // um pouco de luz própria: esmalte perolado que se destaca no fundo escuro
        totalEmissiveRadiance += diffuseColor.rgb * mix(0.07, 0.05, vPart);
        totalEmissiveRadiance += vec3(1.0, 0.95, 0.85) * exp(-pow((vArch.x - vArch.y * 0.7 - uShine) * 1.5, 2.0)) * uShineI;
        // leitura da avaliação (rubi)
        totalEmissiveRadiance += vec3(0.91, 0.47, 0.54) * exp(-pow((vArch.x - uScan) * 2.6, 2.0)) * uScanI;`,
      )
  }

  geometry.setAttribute('aKind', new InstancedBufferAttribute(new Float32Array(teeth.map((t) => t.kind)), 1))
  geometry.setAttribute('aGap', new InstancedBufferAttribute(new Float32Array(teeth.map((t) => (t.gap ? 1 : 0))), 1))
  const mesh = new InstancedMesh(geometry, material, n)
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.frustumCulled = false
  const group = new Group()
  group.add(mesh)

  const pearl = new Color().setRGB(0.965, 0.955, 0.93)
  const m = new Matrix4()
  const q = new Quaternion()
  const pv = new Vector3()
  const sv = new Vector3()
  const c = new Color()
  const AXIS_Y = new Vector3(0, 1, 0)

  const place = (t: Tooth, lift: number, bounce: number) => {
    const nx = Math.sin(t.yaw)
    const nz = Math.cos(t.yaw)
    pv.set(t.x + nx * 0.22 * lift, t.y + bounce - 0.04 * lift, t.z + nz * 0.22 * lift)
    q.setFromAxisAngle(AXIS_Y, t.yaw)
    sv.set(t.w * (1 + 0.05 * lift), t.h * (1 + 0.03 * lift), t.d)
    return m.compose(pv, q, sv)
  }

  // pontos para o encaixe: os 8 cantos de cada coroa e, nos espaços, o topo do implante
  const corners: [number, number, number][] = []
  for (const x of [-0.5, 0.5]) for (const y of [-1.17, 0]) for (const z of [-0.5, 0.65]) corners.push([x, y, z])
  const top: [number, number, number][] = [
    [-0.2, 1.13, 0],
    [0.2, 1.13, 0],
  ]
  const perTooth = corners.length + top.length
  const sampleState = () => {
    const out = new Float32Array(n * perTooth * 3)
    let o = 0
    for (const t of teeth) {
      place(t, 0, 0)
      for (const [x, y, z] of t.gap ? [...corners, ...top] : [...corners, ...corners.slice(0, top.length)]) {
        pv.set(x, y, z).applyMatrix4(m)
        out[o++] = pv.x
        out[o++] = pv.y
        out[o++] = pv.z
      }
    }
    return out
  }
  const solid = sampleState()
  const samples = { after: solid, before: solid, count: n * perTooth }
  const centers = teeth.map((t) => new Vector3(t.x, t.y - t.h / 2, t.z))

  const update = (s: ArchState) => {
    for (let i = 0; i < n; i++) {
      const t = teeth[i]
      mesh.setMatrixAt(i, place(t, s.lift[i], s.bounce[i]))
      c.copy(pearl).multiplyScalar(1 + 0.14 * s.lift[i])
      mesh.setColorAt(i, c)
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    uniforms.uShine.value = s.shine
    uniforms.uShineI.value = s.shineI
    uniforms.uScan.value = s.scan
    uniforms.uScanI.value = s.scanI
    uniforms.uThreshold.value = s.threshold
    // anéis surgem do colo para a borda (avaliação) → a coroa se completa a partir do implante;
    // a cor do contorno passa de rubi a champanhe
    uniforms.uGapLineY.value = s.ghost > 0 ? 0.05 - 1.5 * s.ghost : 9
    uniforms.uGapFill.value = s.crown >= 1 ? -9 : s.crown > 0 ? 0.04 - 1.5 * s.crown : 9
    uniforms.uGapEdge.value.copy(RUBI).lerp(CHAMP, s.crown)
    // implante: sobe girando (três voltas até encaixar) e depois some
    const k = 1 - s.implant
    uniforms.uImplantY.value = -2.3 * k * k
    uniforms.uSpin.value = -k * Math.PI * 6
    uniforms.uImplantThr.value = s.implantOut > 0 ? -0.05 + 1.25 * s.implantOut : 1.2 - 1.25 * Math.min(1, s.implant * 4)
  }

  return {
    group,
    count: n,
    centers,
    samples,
    update,
    dispose: () => {
      geometry.dispose()
      material.dispose()
      mesh.dispose()
    },
  }
}
