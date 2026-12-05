import { useRef, useState } from 'react'
import { gsap, useGSAP, hasFinePointer, prefersReducedMotion, ScrollTrigger } from '@/site/motion/gsap'
import { useSmoothScroll } from '@/site/motion/SmoothScroll'
import { RehabMorph } from '@/site/ui/RehabMorph'
import { SiteLink } from '@/site/motion/PageTransition'
import { cn } from '@/lib/utils'

/**
 * Etapas da reabilitação com implantes. Texto informativo (o que acontece em cada etapa),
 * sem prometer resultado: cada caso é avaliado individualmente.
 */
const STEPS = [
  { name: 'Avaliação', text: 'Exame clínico e, quando indicado, exames de imagem para conhecer o osso, a gengiva e os espaços a reabilitar.' },
  { name: 'Implante', text: 'O implante — um pino de titânio — é instalado no osso e passa a fazer o papel da raiz do dente.' },
  { name: 'Coroa', text: 'No tempo certo de cicatrização, a prótese (coroa) é fixada sobre o implante, no formato e na cor dos seus dentes.' },
  { name: 'Sorriso completo', text: 'O objetivo é devolver função e estética ao sorriso — com revisões periódicas para cuidar do tratamento.' },
]
/** Em que ponto (0–1) da rolagem cada etapa começa */
const STARTS = [0, 0.27, 0.51, 0.75]

/**
 * Seção-assinatura "Reabilitação": a seção fica fixa na tela enquanto a rolagem conduz a arcada
 * dos espaços vazios ao sorriso completo — implantes descem até o osso e as coroas se encaixam.
 * Tocar numa etapa leva direto a ela.
 *
 * Quem segura a tela é o CSS (`position: sticky`, ver `.story` em site.css); o GSAP só acompanha a
 * rolagem. Com 3D, a arcada de porcelana é desenhada pela cena global dentro de `.story-arch`
 * (ver scene/arch3d.ts); sem 3D, fica a ilustração (RehabMorph).
 */
export function Rehab() {
  const ref = useRef<HTMLElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<ScrollTrigger | null>(null)
  const activeRef = useRef(0)
  const [active, setActive] = useState(0)
  const scroll = useSmoothScroll()

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref)
      const scan = q('[data-scan]')
      const marks = q('[data-mark]')
      const implants = q('[data-implant]')
      const threads = q('[data-thread]')
      const abuts = q('[data-abut]')
      const crowns = q('[data-crown]')
      const gloss = q('[data-gloss]')
      const sparks = q('[data-spark]')
      const sweep = q('[data-sweep]')

      if (prefersReducedMotion()) {
        // sem movimento: mostra o resultado final
        gsap.set(gloss, { opacity: 0.8 })
        gsap.set(sparks, { opacity: 1 })
        return
      }

      // estado inicial: espaços vazios
      gsap.set(implants, { y: -130, opacity: 0 })
      gsap.set(abuts, { scaleY: 0, transformOrigin: '50% 100%' })
      gsap.set(crowns, { y: -70, opacity: 0 })

      const section = ref.current!
      const pin = section.querySelector<HTMLElement>('[data-pin]')!
      // fixa na tela (sticky) ou, em tela muito baixa, rolando normalmente — o CSS decide
      const sticky = () => getComputedStyle(pin).position === 'sticky'

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: section,
          start: () => (sticky() ? 'top top' : 'top 75%'),
          // trecho em que o bloco fica fixo = altura da seção − altura da tela
          end: () => (sticky() ? `+=${Math.max(1, section.offsetHeight - pin.offsetHeight)}` : 'bottom 40%'),
          // computador: a rolagem suave (Lenis) já amacia; celular: um respiro curto
          scrub: hasFinePointer() ? true : 0.35,
          invalidateOnRefresh: true,
          onUpdate(self) {
            barRef.current!.style.transform = `scaleX(${self.progress})`
            const index = STARTS.reduce((acc, start, i) => (self.progress >= start ? i : acc), 0)
            if (index !== activeRef.current) {
              activeRef.current = index
              setActive(index)
            }
          },
        },
      })
      gsap.set(scan, { x: 40, opacity: 0 })
      tl.to(scan, { opacity: 1, duration: 0.02 }, 0.02)
        .to(scan, { x: 760, duration: 0.19 }, 0.03)
        .to(scan, { opacity: 0, duration: 0.03 }, 0.2)
        .to(marks, { opacity: 1, duration: 0.06, stagger: 0.03 }, 0.1)
        .to(implants, { opacity: 1, duration: 0.04, stagger: 0.03 }, 0.27)
        .to(implants, { y: 0, duration: 0.17, stagger: 0.03, ease: 'power1.inOut' }, 0.28)
        // as roscas "giram" enquanto o implante desce
        .fromTo(threads, { y: 0 }, { y: -36, duration: 0.17, stagger: 0.03, ease: 'power1.inOut' }, 0.28)
        .to(marks, { opacity: 0.3, duration: 0.05 }, 0.46)
        .to(abuts, { scaleY: 1, duration: 0.05, stagger: 0.03 }, 0.51)
        .to(crowns, { opacity: 1, duration: 0.05, stagger: 0.03 }, 0.55)
        .to(crowns, { y: 0, duration: 0.14, stagger: 0.03, ease: 'power2.out' }, 0.55)
        .to(marks, { opacity: 0, duration: 0.05 }, 0.68)
        .to(gloss, { opacity: 0.85, duration: 0.1, stagger: 0.008 }, 0.76)
        .fromTo(sweep, { x: 0, opacity: 0.85 }, { x: 1050, duration: 0.14 }, 0.78)
        .fromTo(sparks, { opacity: 0, scale: 0, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: 0.06, stagger: 0.025, ease: 'back.out(2)' }, 0.86)
        .to({}, { duration: 0.06 })
      triggerRef.current = tl.scrollTrigger ?? null
      // enquanto a seção ocupa a tela (presa e saindo), o botão do WhatsApp (celular) sai da frente do texto
      ScrollTrigger.create({
        trigger: section,
        start: 'top top',
        end: 'bottom top',
        onToggle: (self) => document.documentElement.classList.toggle('stage-active', self.isActive && sticky()),
      })
      return () => document.documentElement.classList.remove('stage-active')
    },
    { scope: ref },
  )

  const goToStep = (i: number) => {
    const st = triggerRef.current
    if (!st) return
    const target = st.start + (st.end - st.start) * Math.min(0.99, STARTS[i] + 0.13)
    scroll.scrollTo(target, { duration: 1.4 })
  }

  return (
    <section ref={ref} id="reabilitacao" data-scene="arch" className="story bg-noite-950 text-porcelana" aria-labelledby="reabilitacao-titulo">
      <div data-pin className="story__pin">
        <div aria-hidden className="story-glow pointer-events-none absolute inset-0" />
        <div data-scene-content className="story__grid site-container">
          <div>
            <p className="flex items-center gap-4">
              <span aria-hidden className="h-px w-10 bg-champ" />
              <span className="label-caps text-champ">Implantes e reabilitação oral</span>
            </p>
            <h2 id="reabilitacao-titulo" className="display-m mt-4 sm:mt-7">
              Do espaço vazio ao <em className="text-champ">sorriso completo.</em>
            </h2>

            {/* Etapas: lista no computador, indicador compacto no celular */}
            <ol className="mt-10 hidden gap-1 lg:grid">
              {STEPS.map((step, i) => (
                <li key={step.name}>
                  <button
                    type="button"
                    onClick={() => goToStep(i)}
                    aria-current={active === i ? 'step' : undefined}
                    className={cn('story-step group w-full rounded-2xl px-5 py-4 text-left', active === i && 'is-active')}
                  >
                    <span className="flex items-baseline gap-4">
                      <span className="label-caps text-[0.62rem] text-champ">0{i + 1}</span>
                      <span className="font-display text-2xl">{step.name}</span>
                    </span>
                    <span className="story-step__body">
                      <span className="story-step__text">
                        <span className="block pl-9 pt-2 text-sm leading-relaxed text-porcelana/70">{step.text}</span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            <SiteLink to="/servicos#implantes-dentarios" className="link-u mt-8 hidden items-center gap-2 text-sm font-semibold text-champ-light lg:inline-flex">
              Saiba mais sobre implantes →
            </SiteLink>
          </div>

          {/* coluna da arcada: ilustração (sem 3D) ou arcada de porcelana 3D (a cena desenha dentro do
              espaço reservado, que também recebe os gestos: arrastar gira, tocar faz uma onda) e andamento */}
          <div data-scene-anchor="smile" className="story__stage">
            <RehabMorph className="story__smile" />
            <div data-scene-anchor="arch" data-cursor="Arraste" aria-hidden className="story-arch" />
            <div className="story__meter">
              <div className="flex items-center justify-between text-[0.62rem]">
                <span className="label-caps text-porcelana/55">Início</span>
                <span className="label-caps text-champ">Sorriso completo</span>
              </div>
              <div className="relative mt-3 h-px bg-porcelana/15">
                <div ref={barRef} className="absolute inset-0 origin-left bg-champ" style={{ transform: 'scaleX(0)' }} />
              </div>
              <div className="mt-4 lg:hidden">
                <div className="flex gap-2" role="tablist" aria-label="Etapas">
                  {STEPS.map((step, i) => (
                    <button
                      key={step.name}
                      type="button"
                      role="tab"
                      aria-selected={active === i}
                      aria-label={step.name}
                      onClick={() => goToStep(i)}
                      className={cn('h-1 flex-1 rounded-full transition-colors duration-500', i <= active ? 'bg-champ' : 'bg-porcelana/15')}
                    />
                  ))}
                </div>
                <p className="mt-3 font-display text-2xl">
                  <span className="label-caps mr-3 align-middle text-[0.62rem] text-champ">0{active + 1}</span>
                  {STEPS[active].name}
                </p>
                <p className="mt-1.5 min-h-[3lh] text-sm leading-relaxed text-porcelana/70">{STEPS[active].text}</p>
              </div>
              <p className="mt-3 text-center text-[0.68rem] leading-snug text-porcelana/45 sm:text-xs lg:mt-6">Ilustração do processo — cada plano de tratamento é individual.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
