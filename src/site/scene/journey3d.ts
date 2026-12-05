/**
 * "Sua jornada, etapa por etapa." — a órbita 3D da seção "Como funciona".
 *
 * Uma elipse inclinada em volta da peça de cristal (a mesma do topo, que se remonta no centro) com
 * 5 estações de pérola — uma por etapa. A rolagem gira a órbita e traz cada estação para a frente:
 * a da vez fica champanhe e maior, e o trecho já percorrido do caminho acende em champanhe.
 *
 * Nada aqui desenha sozinho: o caminho é a própria poeira (o anel 0 de partículas fica no mesmo
 * plano — shader: rotZ(−0,16)·rotX(1,22), x × 1,5) e as estações são pérolas desenhadas pelo
 * mesmo shader das partículas (5 pontos extras, sombreados como esferas). Assim a seção inteira
 * cabe em 3 chamadas de desenho: fundo, peça de cristal e partículas.
 *
 * Este módulo guarda a geometria da órbita (ângulos, posições, raios) e calcula, a cada quadro,
 * o que o shader precisa: posição/raio/cor de cada estação e o trecho percorrido.
 */
import { Color, Group, Vector2, Vector3, Vector4 } from 'three'

/** Inclinação da órbita (igual ao anel 0 de partículas) */
export const ORBIT_TILT_X = 1.22
export const ORBIT_TILT_Z = -0.16
/** A órbita é uma elipse: raio 1 em profundidade e 1,5 na horizontal */
export const ORBIT_ASPECT = 1.5
/** Ângulo (no caminho) que fica na frente, mais perto da câmera e embaixo na tela */
export const FRONT = Math.PI / 2
const TAU = Math.PI * 2

export type JourneyState = {
  /** posição na jornada (0 = Agendamento … 4 = Acompanhamento), contínua */
  s: number
  /** estação sob o mouse/dedo (−1 = nenhuma) */
  hover: number
  /** 0–1: quanto a órbita aparece (entrada/saída do capítulo) */
  amount: number
}

export type Journey3D = {
  /** grupo posicionado/escalado pelo motor (só transformações: não desenha nada) */
  group: Group
  /** plano inclinado da órbita */
  ring: Group
  count: number
  /** por estação: centro (mundo) e raio (mundo) — vai para o shader das partículas */
  orbs: Vector4[]
  /** por estação: cor (rgb) e brilho próprio (0–1) */
  orbColors: Vector4[]
  /** trecho percorrido no caminho: (ângulo inicial, extensão), em radianos */
  path: Vector2
  /** ângulo de cada estação no caminho, para um estado */
  angleOf: (k: number, s: number) => number
  /** posição de uma estação no espaço da órbita (antes da escala/posição do grupo) */
  localPoint: (angle: number, out: Vector3) => Vector3
  /** raio da estação (espaço da órbita) — para o mouse e os rótulos */
  orbRadius: (k: number, s: number, hover: number) => number
  /** precisa do `group.updateMatrixWorld()` do quadro já feito */
  update: (st: JourneyState) => void
}

export function createJourney3D(stations = 5): Journey3D {
  const group = new Group()
  const ring = new Group()
  // mesma ordem do shader das partículas: primeiro rotX, depois rotZ
  ring.rotation.set(ORBIT_TILT_X, 0, ORBIT_TILT_Z, 'ZYX')
  group.add(ring)

  const orbs = Array.from({ length: stations }, () => new Vector4())
  const orbColors = Array.from({ length: stations }, () => new Vector4())
  const path = new Vector2()

  const porcelana = new Color().setRGB(0.95, 0.93, 0.92)
  const champ = new Color().setRGB(1, 0.84, 0.58)
  const c = new Color()
  const pv = new Vector3()
  const hoverAmt = new Float32Array(stations)

  const angleOf = (k: number, s: number) => FRONT + ((k - s) * TAU) / stations
  const localPoint = (a: number, out: Vector3) => out.set(Math.cos(a) * ORBIT_ASPECT, 0, Math.sin(a))
  /** quão "da vez" é cada estação (1 na frente, cai para 0 a meia estação) */
  const nearness = (k: number, s: number) => Math.max(0, 1 - Math.abs(k - s) * 1.6)
  const orbRadius = (k: number, s: number, hover: number) => 0.1 * (1 + 0.55 * nearness(k, s) + (k === hover ? 0.25 : 0))

  const update = (st: JourneyState) => {
    // escala do grupo (a órbita tem raio 1 no próprio espaço)
    const scale = group.scale.x
    for (let k = 0; k < stations; k++) {
      hoverAmt[k] += ((k === st.hover ? 1 : 0) - hoverAmt[k]) * 0.2
      const near = nearness(k, st.s)
      const r = 0.1 * (1 + 0.55 * near + 0.25 * hoverAmt[k]) * (0.4 + 0.6 * st.amount)
      localPoint(angleOf(k, st.s), pv).applyMatrix4(ring.matrixWorld)
      orbs[k].set(pv.x, pv.y, pv.z, r * scale)
      c.copy(porcelana).lerp(champ, near)
      orbColors[k].set(c.r, c.g, c.b, Math.min(1, near + hoverAmt[k] * 0.5))
    }
    // trecho percorrido: da 1ª estação (que já passou) até a frente
    path.set((((angleOf(0, st.s) % TAU) + TAU) % TAU), (Math.max(0, st.s) * TAU) / stations)
    group.visible = st.amount > 0.01
  }

  return { group, ring, count: stations, orbs, orbColors, path, angleOf, localPoint, orbRadius, update }
}
