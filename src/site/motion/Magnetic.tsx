import { useRef, type ReactNode } from 'react'
import { gsap, useGSAP, hasFinePointer, prefersReducedMotion } from '@/site/motion/gsap'
import { cn } from '@/lib/utils'

/**
 * Efeito ímã: o elemento é "puxado" na direção do mouse e volta com uma mola ao sair.
 * Só em computador (no toque não faz sentido). Move apenas `transform`.
 */
export function Magnetic({
  children,
  strength = 0.32,
  className,
}: {
  children: ReactNode
  /** fração da distância até o mouse (0.3 = 30%) */
  strength?: number
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)

  useGSAP(
    (_, contextSafe) => {
      const el = ref.current
      if (!el || !hasFinePointer() || prefersReducedMotion() || !contextSafe) return
      const xTo = gsap.quickTo(el, 'x', { duration: 0.7, ease: 'power3.out' })
      const yTo = gsap.quickTo(el, 'y', { duration: 0.7, ease: 'power3.out' })
      let rect: DOMRect | null = null

      // camada própria só enquanto o ímã está agindo (do mouse entrar até a mola assentar)
      const enter = () => {
        rect = el.getBoundingClientRect()
        el.style.willChange = 'transform'
      }
      const move = contextSafe((e: PointerEvent) => {
        if (!rect) rect = el.getBoundingClientRect()
        xTo((e.clientX - (rect.left + rect.width / 2)) * strength)
        yTo((e.clientY - (rect.top + rect.height / 2)) * strength)
      })
      const leave = contextSafe(() => {
        rect = null
        gsap.to(el, {
          x: 0,
          y: 0,
          duration: 1.1,
          ease: 'elastic.out(1, 0.35)',
          overwrite: true,
          onComplete: () => {
            el.style.willChange = ''
          },
        })
      })
      el.addEventListener('pointerenter', enter)
      el.addEventListener('pointermove', move)
      el.addEventListener('pointerleave', leave)
      return () => {
        el.removeEventListener('pointerenter', enter)
        el.removeEventListener('pointermove', move)
        el.removeEventListener('pointerleave', leave)
        el.style.willChange = ''
      }
    },
    { scope: ref },
  )

  return (
    <span ref={ref} className={cn('inline-block', className)}>
      {children}
    </span>
  )
}
