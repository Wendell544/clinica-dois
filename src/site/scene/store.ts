import { useSyncExternalStore } from 'react'

/**
 * Ponte entre o React e a cena 3D global (que só é baixada depois do conteúdo).
 * Fica num arquivo minúsculo, sem Three.js, para o resto do site poder importar à vontade.
 */
export type SceneStatus = 'loading' | 'ready' | 'fallback'

/** O que a página pode pedir à cena (o dente do topo: arrastar, tocar) */
export type SceneControls = {
  dragStart: () => void
  dragMove: (dxPx: number, dyPx: number, dtMs: number) => void
  dragEnd: () => void
  pulse: () => void
  /** Pede ao celular permissão para usar a inclinação (iPhone exige um toque) */
  enableTilt: () => void
  /** Remede capítulos e âncoras (troca de página, conteúdo que mudou de altura) */
  refresh: () => void
  /** Apresentação de abertura: 'show' começa o filme no centro · 'reveal' devolve o dente ao topo */
  intro?: (mode: 'show' | 'reveal') => void
}

let status: SceneStatus = 'loading'
let controls: SceneControls | null = null
const listeners = new Set<() => void>()

export const sceneStore = {
  get: () => status,
  set(next: SceneStatus) {
    if (next === status) return
    status = next
    // CSS: seções escuras ficam transparentes (deixam a cena aparecer) só com a cena pronta
    document.documentElement.dataset.scene = next === 'ready' ? 'ready' : next === 'fallback' ? 'off' : 'loading'
    listeners.forEach((listener) => listener())
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  controls: () => controls,
  setControls(next: SceneControls | null) {
    controls = next
  },
}

export function useSceneStatus() {
  return useSyncExternalStore(sceneStore.subscribe, sceneStore.get, () => 'loading' as SceneStatus)
}

/** Testes automatizados rodam sem placa de vídeo: ?webgl=1 (ou localStorage) força o 3D mesmo assim */
export function allowSoftwareWebGL() {
  try {
    return new URLSearchParams(window.location.search).get('webgl') === '1' || localStorage.getItem('sorrir-force-webgl') === '1'
  } catch {
    return false
  }
}

/** ?webgl=0 desliga a cena (para conferir a versão reserva) */
export function webglDisabled() {
  try {
    return new URLSearchParams(window.location.search).get('webgl') === '0'
  } catch {
    return false
  }
}
