import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { gsap, hasFinePointer, prefersReducedMotion } from '@/site/motion/gsap'
import { usePageEntered } from '@/site/motion/PageTransition'

/**
 * Interações espalhadas pelo site, ligadas por atributos (nenhum texto muda):
 *
 *  - data-tilt="graus": o cartão inclina em 3D sob o mouse e um brilho segue o cursor;
 *  - data-parallax="profundidade": a camada desliza mais devagar/rápido que a página.
 *
 * Um único ouvinte de ponteiro para todos os cartões; parallax com ScrollTrigger (scrub).
 * Tudo com transform/opacity. Sem mouse (celular) não há inclinação; com "reduzir
 * movimento", nada disso liga.
 */
export function MotionEnhancer() {
  const { pathname } = useLocation()
  const entered = usePageEntered()

  // Inclinação 3D + brilho (só computador)
  useEffect(() => {
    if (!hasFinePointer() || prefersReducedMotion()) return
    let current: HTMLElement | null = null
    let api: ReturnType<typeof engage> | null = null
    // posição do cartão em cache: só é relida depois de rolar (nada de medir a cada movimento)
    let rect: DOMRect | null = null
    const onScroll = () => {
      rect = null
    }

    function engage(el: HTMLElement) {
      let glare = el.querySelector<HTMLElement>(':scope > .tilt-glare')
      if (!glare) {
        glare = document.createElement('span')
        glare.className = 'tilt-glare'
        glare.setAttribute('aria-hidden', 'true')
        el.appendChild(glare)
      }
      gsap.set(el, { transformPerspective: 1100 })
      const max = Number(el.dataset.tilt) || 6
      return {
        el,
        glare,
        max,
        rx: gsap.quickTo(el, 'rotationX', { duration: 0.6, ease: 'power3.out' }),
        ry: gsap.quickTo(el, 'rotationY', { duration: 0.6, ease: 'power3.out' }),
        gx: gsap.quickTo(glare, 'x', { duration: 0.35, ease: 'power3.out' }),
        gy: gsap.quickTo(glare, 'y', { duration: 0.35, ease: 'power3.out' }),
      }
    }
    const release = (a: NonNullable<typeof api>) => {
      gsap.to(a.el, { rotationX: 0, rotationY: 0, duration: 1.1, ease: 'elastic.out(1, 0.6)', overwrite: 'auto' })
      a.glare.classList.remove('is-on')
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const el = (e.target as Element | null)?.closest?.<HTMLElement>('[data-tilt]') ?? null
      if (el !== current) {
        if (api) release(api)
        current = el
        api = el ? engage(el) : null
        rect = null
        if (api) {
          rect = el!.getBoundingClientRect()
          gsap.set(api.glare, { x: e.clientX - rect.left, y: e.clientY - rect.top })
          api.glare.classList.add('is-on')
        }
      }
      if (!api) return
      const r = (rect ??= api.el.getBoundingClientRect())
      const px = (e.clientX - r.left) / r.width
      const py = (e.clientY - r.top) / r.height
      api.ry((px - 0.5) * 2 * api.max)
      api.rx((0.5 - py) * 2 * api.max * 0.8)
      api.gx(e.clientX - r.left)
      api.gy(e.clientY - r.top)
    }
    const onLeave = () => {
      if (api) release(api)
      api = null
      current = null
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      onLeave()
    }
  }, [])

  // Parallax em camadas (a cada página nova)
  useEffect(() => {
    if (!entered || !pathname || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      document.querySelectorAll<HTMLElement>('main [data-parallax]').forEach((el) => {
        const depth = Number(el.dataset.parallax) || 0.1
        gsap.fromTo(
          el,
          { yPercent: -depth * 60 },
          {
            yPercent: depth * 60,
            ease: 'none',
            scrollTrigger: { trigger: el.parentElement ?? el, start: 'top bottom', end: 'bottom top', scrub: true },
          },
        )
      })
    })
    return () => ctx.revert()
  }, [pathname, entered])

  return null
}
