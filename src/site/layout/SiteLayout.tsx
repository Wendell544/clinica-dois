import { Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { ScrollTrigger, prefersReducedMotion } from '@/site/motion/gsap'
import { SmoothScrollProvider, useSmoothScroll } from '@/site/motion/SmoothScroll'
import { TransitionProvider, usePageTransition } from '@/site/motion/PageTransition'
import { Cursor } from '@/site/motion/Cursor'
import { Header } from '@/site/layout/Header'
import { Footer } from '@/site/layout/Footer'
import { WhatsAppFloat } from '@/site/layout/WhatsAppFloat'
import { INTRO_KEY, Preloader } from '@/site/layout/Preloader'
import { loadToothMesh } from '@/site/webgl/load-mesh'
import { ImplantLine } from '@/components/brand/ImplantMark'
import { SceneLayer } from '@/site/scene/SceneLayer'
import { webglDisabled } from '@/site/scene/store'
import { MotionEnhancer } from '@/site/motion/Enhance'

/** A apresentação só toca na 1ª visita da sessão, na página inicial e sem "reduzir movimento" */
function shouldPlayIntro(pathname: string) {
  if (pathname !== '/' || prefersReducedMotion()) return false
  try {
    return !sessionStorage.getItem(INTRO_KEY)
  } catch {
    return true
  }
}

export function SiteLayout() {
  const { pathname } = useLocation()
  const [playIntro] = useState(() => {
    const play = shouldPlayIntro(pathname)
    // a apresentação é feita pela cena 3D: o 3D começa a baixar já, enquanto a página monta
    if (play && !webglDisabled()) void import('@/site/scene/engine').catch(() => undefined)
    return play
  })

  // Recalcula as animações de rolagem quando a fonte termina de carregar
  useEffect(() => {
    void document.fonts?.ready.then(() => ScrollTrigger.refresh())
  }, [])

  return (
    <SmoothScrollProvider>
      <TransitionProvider initialEntered={!playIntro}>
        <SceneLayer eager={playIntro} />
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[110] focus:rounded-full focus:bg-champ focus:px-5 focus:py-2 focus:text-noite"
        >
          Pular para o conteúdo
        </a>
        <Header />
        <main id="conteudo">
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </main>
        <Footer />
        <WhatsAppFloat />
        <Cursor />
        <MotionEnhancer />
        {playIntro && <IntroGate />}
      </TransitionProvider>
    </SmoothScrollProvider>
  )
}

/** Controla a apresentação: trava a rolagem, espera fontes + dente 3D e libera a página */
function IntroGate() {
  const { setEntered } = usePageTransition()
  const scroll = useSmoothScroll()
  const [mounted, setMounted] = useState(true)
  // Começa a gerar o dente 3D já na abertura: quando a cortina sobe, ele está pronto
  const [ready] = useState(() => Promise.all([document.fonts?.ready, loadToothMesh()]))

  useEffect(() => {
    scroll.lock()
    return () => scroll.unlock()
  }, [scroll])

  if (!mounted) return null
  return (
    <Preloader
      ready={ready}
      onReveal={() => {
        scroll.unlock()
        setEntered(true)
      }}
      onDone={() => setMounted(false)}
    />
  )
}

function RouteFallback() {
  return (
    <div className="grid min-h-svh place-items-center bg-noite-900" role="status" aria-label="Carregando">
      <ImplantLine className="h-10 w-9 animate-pulse text-champ" />
    </div>
  )
}
