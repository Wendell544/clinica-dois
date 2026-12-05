import { useEffect, useEffectEvent, useRef } from 'react'
import { IMPLANT_PATH } from '@/components/brand/ImplantMark'
import { gsap, haptic } from '@/site/motion/gsap'
import { sceneStore } from '@/site/scene/store'
import { CLINIC } from '@/lib/clinic'

export const INTRO_KEY = 'sorrir-com-intro-v1'

type Props = {
  /** Tudo o que precisa estar pronto antes de abrir (fontes, peça 3D) */
  ready: Promise<unknown>
  /** A apresentação começou a sair: hora das animações do topo da página */
  onReveal: () => void
  /** A apresentação terminou e pode ser removida */
  onDone: () => void
}

/** Quanto esperar o 3D ficar pronto antes de usar a versão desenhada */
const WAIT_3D = 3600

/**
 * Apresentação de abertura (1ª visita da sessão, só na página inicial) — celular e computador.
 *
 * Com 3D (o normal): é a própria cena 3D do site que faz o "filme" — a poeira surge e espirala,
 * a coroa de cristal sobre o implante se forma no centro com bordas douradas; enquanto isso as
 * letras da marca sobem, uma linha champanhe se estende e a cidade aparece. Ao sair, a peça
 * desliza para o topo do site e a página surge por baixo. Nada de vídeo nem segunda cena:
 * leve e nítido em qualquer tela. O contador (000 → 100) acompanha o carregamento real.
 *
 * Sem 3D (aparelho sem WebGL, ou se demorar): a peça desenhada em traço champanhe e cortina.
 * Pode ser pulada (botão, toque, Esc/Enter/Espaço).
 */
export function Preloader({ ready, onReveal, onDone }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const exiting = useRef(false)
  const reveal = useEffectEvent(() => onReveal())
  const done = useEffectEvent(() => onDone())

  useEffect(() => {
    const root = rootRef.current!
    const html = document.documentElement
    const q = gsap.utils.selector(root)
    const counter = q('[data-counter]')[0] as HTMLElement
    const path = root.querySelector<SVGPathElement>('[data-path]')!
    const length = path.getTotalLength()
    const progress = { value: 0 }
    const render = () => {
      counter.textContent = String(Math.round(progress.value * 100)).padStart(3, '0')
    }
    try {
      sessionStorage.setItem(INTRO_KEY, '1')
    } catch {
      /* navegação privada */
    }
    let mode: 'loading' | '3d' | '2d' = 'loading'
    let cancelled = false
    const timers: number[] = []
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms))

    // ---- carregando: o contorno da peça se desenha, o contador sobe com o carregamento real
    gsap.set(path, { strokeDasharray: length, strokeDashoffset: length })
    gsap.set(q('[data-char]'), { yPercent: 118, rotate: 6 })
    gsap.set(q('[data-fade]'), { opacity: 0, y: 12 })
    gsap.set(q('[data-line]'), { scaleX: 0 })
    gsap.set(q('[data-bar]'), { scaleX: 0 })
    gsap.set(q('[data-top]'), { opacity: 0, y: -8 })
    const intro = gsap
      .timeline()
      .to(path, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut' }, 0.1)
      .to(q('[data-top]'), { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08 }, 0.15)
    const loading = gsap.to(progress, { value: 0.86, duration: 2.2, ease: 'power2.inOut', onUpdate: render })
    const bar = gsap.to(q('[data-bar]'), { scaleX: 0.86, duration: 2.2, ease: 'power2.inOut' })

    const brandIn = (at: number) =>
      gsap
        .timeline({ delay: at })
        .to(q('[data-char]'), { yPercent: 0, rotate: 0, duration: 1.15, stagger: 0.05, ease: 'expo.out' }, 0)
        .to(q('[data-line]'), { scaleX: 1, duration: 1.2, ease: 'expo.inOut' }, 0.45)
        .to(q('[data-fade]'), { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08 }, 0.65)
    const finishLoading = (d = 0.6) => {
      loading.kill()
      bar.kill()
      gsap.to(progress, { value: 1, duration: d, ease: 'power2.out', onUpdate: render })
      gsap.to(q('[data-bar]'), { scaleX: 1, duration: d, ease: 'power2.out' })
    }

    // ---- saída
    const exit = (quick = false) => {
      if (exiting.current) return
      exiting.current = true
      timers.forEach(clearTimeout)
      intro.progress(1)
      finishLoading(quick ? 0.2 : 0.45)
      if (mode === '3d') {
        // a peça desliza para o topo do site e a página aparece por baixo; a camada da apresentação
        // deixa de receber cliques na hora (o 1º clique já vai para a página)
        root.style.pointerEvents = 'none'
        gsap
          .timeline({ onComplete: done })
          // a marca já quase sumiu quando a página começa a surgir (não se sobrepõem)
          .to(q('[data-brand]'), { y: -32, opacity: 0, duration: quick ? 0.3 : 0.55, ease: 'power2.inOut' }, 0)
          .to(q('[data-top], [data-bottom]'), { opacity: 0, duration: 0.35, ease: 'power2.in' }, 0)
          .add(() => {
            sceneStore.controls()?.intro?.('reveal')
            html.classList.add('intro-fade')
            html.classList.remove('intro-3d')
            // a transição suave da página termina sozinha (mesmo depois de a apresentação sair)
            window.setTimeout(() => html.classList.remove('intro-fade'), 1300)
            reveal()
          }, quick ? 0.15 : 0.35)
          .to(root, { opacity: 0, duration: 0.6, ease: 'power2.out' }, quick ? 0.25 : 0.55)
        return
      }
      // versão desenhada: cortina sobe
      gsap
        .timeline({ onComplete: done })
        .to(q('[data-brand], [data-tooth]'), { y: -36, opacity: 0, duration: 0.6, ease: 'power3.in' }, quick ? 0.05 : 0.4)
        .to(q('[data-top], [data-bottom]'), { opacity: 0, duration: 0.4, ease: 'power2.in' }, quick ? 0.05 : 0.4)
        .add(() => reveal(), quick ? 0.35 : 0.75)
        .to(root, { yPercent: -100, duration: 1.15, ease: 'power4.inOut' }, quick ? 0.3 : 0.7)
    }

    // ---- 3D pronto: o filme começa (a mesma cena do site)
    const start3d = () => {
      if (mode !== 'loading' || cancelled || exiting.current) return
      mode = '3d'
      root.dataset.mode = '3d'
      html.classList.add('intro-3d')
      sceneStore.controls()?.intro?.('show')
      // o contorno desenhado dá lugar ao cristal, que se forma no mesmo lugar
      gsap.to(q('[data-tooth]'), { opacity: 0, scale: 1.08, duration: 1.1, ease: 'power2.inOut', delay: 0.5 })
      brandIn(1.25)
      later(() => finishLoading(0.9), 1600)
      later(() => exit(), 4300)
    }
    // ---- sem 3D: versão desenhada
    const start2d = () => {
      if (mode !== 'loading' || cancelled || exiting.current) return
      mode = '2d'
      root.dataset.mode = '2d'
      gsap.to(q('[data-fill]'), { opacity: 1, duration: 0.8, ease: 'power2.out' })
      brandIn(0)
      later(() => exit(), 1900)
    }

    // Espera fontes + malha da peça (com limite) e então o 3D — ou desiste e usa a versão desenhada
    const status = () => sceneStore.get()
    const fontsReady = Promise.race([ready.catch(() => undefined), new Promise((r) => setTimeout(r, 3000))])
    const unsubscribe = sceneStore.subscribe(() => {
      if (status() === 'ready') void fontsReady.then(start3d)
      else if (status() === 'fallback') void fontsReady.then(start2d)
    })
    void fontsReady.then(() => {
      if (status() === 'ready') start3d()
      else if (status() === 'fallback') start2d()
    })
    later(() => start2d(), WAIT_3D)
    // limite de segurança: a página nunca fica presa atrás da apresentação
    later(() => exit(true), 9000)

    const skip = () => {
      haptic(8)
      if (mode === 'loading') {
        mode = '2d'
        root.dataset.mode = '2d'
      }
      exit(true)
    }
    const onKey = (e: KeyboardEvent) => {
      if (['Escape', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        skip()
      }
    }
    root.addEventListener('click', skip)
    window.addEventListener('keydown', onKey)
    q<HTMLButtonElement>('[data-skip]')[0]?.focus({ preventScroll: true })
    return () => {
      cancelled = true
      unsubscribe()
      timers.forEach(clearTimeout)
      root.removeEventListener('click', skip)
      window.removeEventListener('keydown', onKey)
      intro.kill()
      loading.kill()
      bar.kill()
      html.classList.remove('intro-3d')
    }
  }, [ready])

  const word = (text: string, className?: string) =>
    Array.from(text).map((ch, i) => (
      <span key={i} data-char className={`inline-block ${className ?? ''}`}>
        {ch}
      </span>
    ))

  return (
    <div ref={rootRef} className="intro" data-mode="loading" role="dialog" aria-label="Apresentação Sorrir.com">
      <div aria-hidden className="intro__bg" />
      <div aria-hidden className="preloader-glow intro__glow" />

      {/* contorno da coroa sobre o implante: desenha enquanto carrega e vira o cristal 3D no mesmo lugar */}
      <svg data-tooth viewBox="0 0 64 72" className="intro__tooth" fill="none" aria-hidden>
        <path data-fill d={IMPLANT_PATH} fill="rgb(214 181 130 / 0.12)" style={{ opacity: 0 }} />
        <path data-path d={IMPLANT_PATH} stroke="#d6b582" strokeWidth={1.2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>

      <div data-brand className="intro__brand">
        <p className="intro__word overflow-hidden pb-[0.12em] font-display font-medium leading-none tracking-[-0.02em]">
          {word('Sorrir')}
          {word('.', 'text-rubi')}
          {word('com')}
        </p>
        <span data-line aria-hidden className="intro__line" />
        <p data-fade className="label-caps mt-5 text-[0.62rem] text-champ sm:text-[0.7rem]">
          Odontologia · {CLINIC.city}
        </p>
      </div>

      <div className="intro__top site-container">
        <span data-top className="label-caps text-[0.6rem] text-porcelana/60" aria-hidden>
          {CLINIC.name}
        </span>
        <button
          type="button"
          data-skip
          data-top
          className="label-caps rounded-full border border-porcelana/20 px-5 py-3 text-[0.66rem] text-porcelana/80 transition-colors hover:border-champ hover:text-champ"
        >
          Pular
        </button>
      </div>

      <div data-bottom className="intro__bottom site-container">
        <span data-counter className="font-display text-[clamp(2.6rem,7vw,5.5rem)] font-light leading-none text-porcelana/85 tabular-nums lining-nums">
          000
        </span>
        <span className="label-caps mb-2 text-[0.58rem] text-porcelana/45" aria-hidden>
          {CLINIC.cityState}
        </span>
      </div>
      <div data-bottom className="intro__bar">
        <div data-bar className="absolute inset-0 origin-left bg-champ" />
      </div>
    </div>
  )
}
