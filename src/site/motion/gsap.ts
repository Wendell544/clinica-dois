/**
 * Motor de animação do site: GSAP + ScrollTrigger + SplitText (todos gratuitos).
 *
 * Regras de desempenho seguidas em todo o site:
 *  - só animamos `transform` e `opacity` (a GPU compõe, nada de recalcular layout);
 *  - nada de `filter: blur` animado nem `backdrop-filter` (os maiores vilões no celular);
 *  - animações contínuas só rodam enquanto estão visíveis;
 *  - um único relógio (gsap.ticker) move tudo: rolagem suave, cursor, dente 3D, letreiro.
 */
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)

// Curva padrão: "expo out" — sai rápido e assenta macio (a mesma sensação de Apple/Linear)
gsap.defaults({ ease: 'expo.out', duration: 1 })

// No celular a barra de endereço some/aparece ao rolar: não recalcular tudo por causa disso
ScrollTrigger.config({ ignoreMobileResize: true })

export { gsap, ScrollTrigger, SplitText, useGSAP }

const media = (query: string) =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches

/** A pessoa pediu "reduzir movimento" no sistema? */
export const prefersReducedMotion = () => media('(prefers-reduced-motion: reduce)')

/** Mouse de verdade (desktop/notebook) — cursor personalizado, ímã e rolagem suave */
export const hasFinePointer = () => media('(hover: hover) and (pointer: fine)')

/**
 * Aparelho modesto? (pouca memória ou poucos núcleos) → reduz resolução e detalhes do 3D.
 * No Safari (Mac, iPhone e iPad — e todo navegador do iPhone usa o motor dele) o número de núcleos
 * vem limitado de propósito (2 no iPhone) para dificultar a identificação do aparelho: ali ele não
 * diz nada sobre o desempenho e fica de fora. O regulador da cena ajusta a qualidade em tempo real.
 */
export function isLowEndDevice() {
  if (typeof navigator === 'undefined') return false
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  if (memory !== undefined && memory <= 3) return true
  if (navigator.vendor?.startsWith('Apple')) return false
  return (navigator.hardwareConcurrency ?? 8) <= 4
}

/** Vibração curtinha de confirmação (Android). No iPhone é ignorada, sem erro. */
export function haptic(pattern: number | number[] = 10) {
  try {
    if (!prefersReducedMotion() && 'vibrate' in navigator) navigator.vibrate(pattern)
  } catch {
    /* sem suporte */
  }
}
