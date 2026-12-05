import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import Lenis from 'lenis'
import { gsap, ScrollTrigger, hasFinePointer, prefersReducedMotion } from '@/site/motion/gsap'

type ScrollTarget = number | string | HTMLElement
type ScrollOptions = { offset?: number; immediate?: boolean; duration?: number }

type ScrollApi = {
  scrollTo: (target: ScrollTarget, options?: ScrollOptions) => void
  /** Trava a rolagem (menu aberto, apresentação) */
  lock: () => void
  unlock: () => void
  /** Posição atual da rolagem suave (Lenis) — null quando a rolagem é a nativa */
  getY: () => number | null
}

/** Altura do cabeçalho fixo: âncoras param logo abaixo dele */
export const HEADER_OFFSET = -88

const ScrollContext = createContext<ScrollApi | null>(null)

function resolve(target: ScrollTarget): HTMLElement | number | null {
  if (typeof target === 'number') return target
  if (typeof target === 'string') return document.querySelector<HTMLElement>(target)
  return target
}

/**
 * Rolagem suave com inércia (Lenis) no computador.
 * No celular e com "reduzir movimento" fica a rolagem nativa — que já é a mais fluida.
 */
export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null)

  useEffect(() => {
    if (prefersReducedMotion() || !hasFinePointer()) return
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true, autoRaf: false })
    // Um só relógio: o Lenis avança no mesmo quadro do GSAP, e o ScrollTrigger lê a posição dele
    lenis.on('scroll', ScrollTrigger.update)
    const tick = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    lenisRef.current = lenis
    return () => {
      gsap.ticker.remove(tick)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [])

  const api = useMemo<ScrollApi>(
    () => ({
      scrollTo(target, { offset = 0, immediate = false, duration } = {}) {
        const el = resolve(target)
        if (el === null) return
        const lenis = lenisRef.current
        if (lenis) {
          lenis.scrollTo(el, { offset, immediate, duration, force: true })
          return
        }
        const top = typeof el === 'number' ? el : el.getBoundingClientRect().top + window.scrollY + offset
        window.scrollTo({ top, behavior: immediate || prefersReducedMotion() ? 'instant' : 'smooth' })
      },
      lock() {
        lenisRef.current?.stop()
        document.documentElement.classList.add('scroll-locked')
      },
      unlock() {
        lenisRef.current?.start()
        document.documentElement.classList.remove('scroll-locked')
      },
      getY() {
        return lenisRef.current ? lenisRef.current.scroll : null
      },
    }),
    [],
  )

  return <ScrollContext.Provider value={api}>{children}</ScrollContext.Provider>
}

export function useSmoothScroll() {
  const ctx = useContext(ScrollContext)
  if (!ctx) throw new Error('useSmoothScroll precisa do SmoothScrollProvider')
  return ctx
}
