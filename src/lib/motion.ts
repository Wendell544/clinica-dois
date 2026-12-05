/**
 * Tokens e utilitários de movimento compartilhados.
 * Curva padrão: cubic-bezier(0.16, 1, 0.3, 1) — "expo out", acelera e assenta suave.
 */
export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const

/** Curva de saída ("accelerate"): o elemento some rápido, sem disputar atenção com o que entra */
export const EASE_IN_QUICK = [0.4, 0, 1, 1] as const

/** Molas prontas para o Framer Motion */
export const SPRING_SOFT = { type: 'spring', stiffness: 240, damping: 28, mass: 0.8 } as const
export const SPRING_SNAPPY = { type: 'spring', stiffness: 420, damping: 32 } as const
export const SPRING_BOUNCY = { type: 'spring', stiffness: 320, damping: 18 } as const

const media = (query: string) => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches

/** Usuário pediu menos movimento no sistema? */
export const prefersReducedMotion = () => media('(prefers-reduced-motion: reduce)')

/** Dispositivo com mouse de verdade (desktop)? */
export const canHover = () => media('(hover: hover) and (pointer: fine)')

/**
 * Vibração curtinha como "feedback tátil" no celular (Android).
 * No iPhone o navegador não suporta e simplesmente ignora — sem erro.
 */
export function haptic(pattern: number | number[] = 12) {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator && !prefersReducedMotion()) navigator.vibrate(pattern)
  } catch {
    /* sem suporte */
  }
}
