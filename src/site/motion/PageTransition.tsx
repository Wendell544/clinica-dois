import { createContext, useCallback, useContext, useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { Link, useLocation, useNavigate, type LinkProps } from 'react-router'
import { gsap, ScrollTrigger, prefersReducedMotion } from '@/site/motion/gsap'
import { HEADER_OFFSET, useSmoothScroll } from '@/site/motion/SmoothScroll'
import { preloadRoute } from '@/site/routes'
import { ImplantLine } from '@/components/brand/ImplantMark'
import { Wordmark } from '@/components/brand/Logo'

type TransitionApi = {
  /** Navega com a cortina (ou só rola, se for a mesma página) */
  go: (to: string) => void
  /** `false` enquanto a página está coberta (apresentação/cortina): as entradas esperam */
  entered: boolean
  setEntered: (value: boolean) => void
}

const TransitionContext = createContext<TransitionApi | null>(null)

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))

/** Espera a nova página aparecer no DOM (máx. 1,5 s) */
async function waitForPage(path: string) {
  const start = performance.now()
  while (performance.now() - start < 1500) {
    if (document.querySelector(`[data-page="${path}"]`)) break
    await nextFrame()
  }
  await nextFrame()
}

const splitTo = (to: string) => {
  const [rest, hash = ''] = to.split('#')
  const path = rest.split('?')[0] || '/'
  return { path, hash }
}

/**
 * Transição entre páginas: duas cortinas (champanhe + noite) cobrem a tela,
 * a nova página monta por trás e a cortina sobe revelando-a.
 */
export function TransitionProvider({ initialEntered, children }: { initialEntered: boolean; children: ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const scroll = useSmoothScroll()
  const [entered, setEntered] = useState(initialEntered)
  const overlayRef = useRef<HTMLDivElement>(null)
  const busy = useRef(false)
  const viaTransition = useRef(false)

  // Rola até a âncora (#secao) depois que a página entra
  const scrollToHash = useCallback(
    (hash: string, immediate = false) => {
      if (!hash) return
      const el = document.getElementById(decodeURIComponent(hash))
      if (el) scroll.scrollTo(el, { offset: HEADER_OFFSET, immediate })
    },
    [scroll],
  )

  const go = useCallback(
    (to: string) => {
      const { path, hash } = splitTo(to)
      if (path === location.pathname) {
        if (hash) {
          navigate(to, { replace: true })
          scrollToHash(hash)
        } else scroll.scrollTo(0)
        return
      }
      if (busy.current) return
      if (prefersReducedMotion() || !overlayRef.current) {
        viaTransition.current = true
        navigate(to)
        scroll.scrollTo(0, { immediate: true })
        return
      }
      busy.current = true
      const loading = preloadRoute(path)
      const overlay = overlayRef.current
      const panels = overlay.querySelectorAll<HTMLElement>('[data-panel]')
      const mark = overlay.querySelector<HTMLElement>('[data-mark]')

      gsap
        .timeline({
          onComplete: async () => {
            setEntered(false)
            await Promise.race([loading, new Promise((r) => setTimeout(r, 1500))])
            viaTransition.current = true
            navigate(to)
            scroll.scrollTo(0, { immediate: true })
            await waitForPage(path)
            ScrollTrigger.refresh()
            if (hash) scrollToHash(hash, true)
            setEntered(true)
            gsap
              .timeline({
                onComplete: () => {
                  gsap.set(overlay, { visibility: 'hidden' })
                  busy.current = false
                },
              })
              .to(mark, { opacity: 0, y: -16, duration: 0.35, ease: 'power2.in' })
              .to(panels, { yPercent: -100, duration: 0.85, ease: 'power4.inOut', stagger: { each: 0.07, from: 'end' } }, 0.05)
          },
        })
        .set(overlay, { visibility: 'visible' })
        .fromTo(panels, { yPercent: 100 }, { yPercent: 0, duration: 0.7, ease: 'power4.inOut', stagger: 0.07 })
        .fromTo(mark, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' }, 0.45)
    },
    [location.pathname, navigate, scroll, scrollToHash],
  )

  // Página aberta direto com #âncora (ex.: /servicos#clareamento-dental): espera a página e rola até ela
  const initialHash = useEffectEvent(async (pathname: string, hash: string) => {
    await waitForPage(pathname)
    scrollToHash(hash, true)
    ScrollTrigger.refresh()
  })
  const firstLoad = useRef({ path: location.pathname, hash: location.hash.replace(/^#/, '') })
  useEffect(() => {
    const { path, hash } = firstLoad.current
    if (hash) void initialHash(path, hash)
  }, [])

  // Voltar/avançar do navegador (sem cortina): sobe para o topo (ou até a âncora) e recalcula as animações
  const lastPath = useRef(location.pathname)
  const onRouteChange = useEffectEvent((pathname: string) => {
    if (pathname === lastPath.current) return
    lastPath.current = pathname
    if (viaTransition.current) {
      viaTransition.current = false
      return
    }
    const hash = window.location.hash.replace(/^#/, '')
    if (hash) requestAnimationFrame(() => scrollToHash(hash, true))
    else scroll.scrollTo(0, { immediate: true })
    requestAnimationFrame(() => ScrollTrigger.refresh())
  })
  useEffect(() => {
    onRouteChange(location.pathname)
  }, [location.pathname])

  const api = useMemo(() => ({ go, entered, setEntered }), [go, entered])

  return (
    <TransitionContext.Provider value={api}>
      {children}
      <div ref={overlayRef} className="pointer-events-none fixed inset-0 z-[90] invisible" aria-hidden>
        <div data-panel className="absolute inset-0 bg-champ" />
        <div data-panel className="absolute inset-0 grid place-items-center bg-noite-950">
          <div data-mark className="flex flex-col items-center gap-3 opacity-0">
            <ImplantLine className="h-12 w-11 text-champ" />
            <Wordmark className="font-display text-2xl text-porcelana" />
          </div>
        </div>
      </div>
    </TransitionContext.Provider>
  )
}

export function usePageTransition() {
  const ctx = useContext(TransitionContext)
  if (!ctx) throw new Error('usePageTransition precisa do TransitionProvider')
  return ctx
}

/** `true` quando a página atual já está à mostra (depois da apresentação/cortina) */
export function usePageEntered() {
  return usePageTransition().entered
}

/**
 * Link interno com transição de cortina e pré-carregamento ao passar o mouse.
 * Cliques com Ctrl/⌘/Shift ou botão do meio continuam abrindo em nova aba normalmente.
 */
export function SiteLink({
  to,
  onClick,
  onPointerEnter,
  onTouchStart,
  ref,
  ...props
}: LinkProps & { to: string; ref?: Ref<HTMLAnchorElement> }) {
  const { go } = usePageTransition()
  return (
    <Link
      ref={ref}
      to={to}
      onPointerEnter={(e) => {
        onPointerEnter?.(e)
        void preloadRoute(to)
      }}
      onTouchStart={(e) => {
        onTouchStart?.(e)
        void preloadRoute(to)
      }}
      onClick={(e) => {
        onClick?.(e)
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        go(to)
      }}
      {...props}
    />
  )
}
