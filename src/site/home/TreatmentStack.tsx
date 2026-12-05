import { useRef } from 'react'
import { gsap, useGSAP, hasFinePointer, prefersReducedMotion } from '@/site/motion/gsap'
import { useSmoothScroll } from '@/site/motion/SmoothScroll'
import { watchLive } from '@/site/motion/live'
import { Reveal, SplitReveal, revealOnView } from '@/site/motion/reveal'
import { SiteLink } from '@/site/motion/PageTransition'
import { Button } from '@/site/ui/Button'
import { ServiceArt } from '@/site/ui/ServiceArt'
import { SERVICES } from '@/data/services'

const FEATURED = ['implantes-dentarios', 'reabilitacao-oral', 'proteses-dentarias', 'clareamento-dental', 'ortodontia']
const ITEMS = FEATURED.map((slug) => SERVICES.find((t) => t.slug === slug)!).filter(Boolean)

/**
 * Serviços num trilho 3D: ao descer, a seção fica parada e os cartões deslizam de lado.
 * O cartão da vez fica no centro, de frente e aceso; os vizinhos ficam girados em
 * profundidade (como páginas esperando a vez) e a arte de cada um corre em parallax.
 * Só transform/opacity. Sem animação ("reduzir movimento"), vira uma lista simples.
 */
export function TreatmentStack() {
  const ref = useRef<HTMLElement>(null)
  const scroll = useSmoothScroll()

  useGSAP(
    () => {
      if (prefersReducedMotion()) return
      const rail = ref.current!.querySelector<HTMLElement>('[data-rail]')!
      const track = rail.querySelector<HTMLElement>('[data-rail-track]')!
      const bar = rail.querySelector<HTMLElement>('[data-rail-bar]')!
      const cards = gsap.utils.toArray<HTMLElement>('[data-card]', rail)
      const n = cards.length
      const fine = hasFinePointer()
      rail.classList.add('is-rail')
      const unlive = watchLive(rail)

      const shades = cards.map((c) => c.querySelector<HTMLElement>('[data-card-shade]')!)
      const arts = cards.map((c) => c.querySelector<HTMLElement>('[data-card-art]')!)
      // cada valor só é escrito quando muda: os cartões longe do centro ficam parados (valores no
      // limite) e não custam nada a cada quadro
      const changed = (setter: unknown) => {
        const fn = setter as (v: number) => void
        let last = NaN
        return (v: number) => {
          const r = Math.round(v * 1000) / 1000
          if (r === last) return
          last = r
          fn(r)
        }
      }
      const set = {
        shade: shades.map((s) => changed(gsap.quickSetter(s, 'opacity'))),
        art: arts.map((a) => changed(gsap.quickSetter(a, 'x', 'px'))),
      }
      // giro + profundidade + escala do cartão numa única escrita (e nenhuma se nada mudou)
      const cardTf = cards.map(() => '')
      const place = (i: number, rot: number, z: number, scale: number) => {
        const tf = `perspective(1400px) translate3d(0px, 0px, ${z.toFixed(2)}px) rotateY(${rot.toFixed(3)}deg) scale(${scale.toFixed(4)})`
        if (tf === cardTf[i]) return
        cardTf[i] = tf
        cards[i].style.transform = tf
      }
      const origin: number[] = cards.map(() => 0)

      // Medidas em cache (só no início e quando o layout muda)
      let offs: number[] = []
      let widths: number[] = []
      let trackLeft = 0
      let viewW = 1
      let step = 1
      let x0 = 0
      let x1 = 0
      const measure = () => {
        viewW = window.innerWidth
        trackLeft = track.getBoundingClientRect().left - Number(gsap.getProperty(track, 'x'))
        offs = cards.map((c) => c.offsetLeft)
        widths = cards.map((c) => c.offsetWidth)
        step = n > 1 ? offs[1] - offs[0] : 1
        // começa com o 1º cartão no centro da tela e termina com o último
        x0 = viewW / 2 - (trackLeft + offs[0] + widths[0] / 2)
        x1 = viewW / 2 - (trackLeft + offs[n - 1] + widths[n - 1] / 2)
      }

      // Cada cartão se posiciona pela distância até o centro (em "cartões"): 0 = o da vez.
      // Perto do centro há uma "zona de descanso": o cartão fica reto e aceso (nada de apagado).
      const update = () => {
        const x = Number(gsap.getProperty(track, 'x'))
        const artShift = viewW < 1024 ? 22 : 44
        for (let i = 0; i < n; i++) {
          const d = (trackLeft + offs[i] + widths[i] / 2 + x - viewW / 2) / step
          const a = Math.max(-1.6, Math.min(1.6, d))
          const side = a < 0 ? -1 : 1
          const m = Math.max(0, Math.abs(a) - 0.16) / 0.84
          const e = Math.min(1, m)
          const soft = e * e * (3 - 2 * e)
          // gira pela borda de dentro: quem vem espera à direita, quem sai dobra para a esquerda
          if (side !== origin[i]) {
            origin[i] = side
            cards[i].style.transformOrigin = side < 0 ? '100% 50%' : '0% 50%'
          }
          place(i, side * (22 * soft + 8 * Math.max(0, m - 1)), -m * 80, 1 - soft * 0.08)
          set.shade[i](soft * 0.42)
          set.art[i](-a * artShift)
        }
      }

      measure()
      gsap.set(track, { x: x0 })
      update()

      const tween = gsap.fromTo(
        track,
        { x: () => x0 },
        {
          x: () => x1,
          ease: 'none',
          onUpdate: update,
          scrollTrigger: {
            trigger: rail,
            start: 'center center',
            end: () => `+=${Math.max(1, Math.round((x0 - x1) * 0.9))}`,
            pin: true,
            // no computador a rolagem já é suave (Lenis): sem segunda suavização, nada de atraso
            scrub: fine ? true : 0.35,
            anticipatePin: fine ? 0 : 1,
            invalidateOnRefresh: true,
            onRefreshInit: measure,
            onUpdate: (self) => {
              bar.style.transform = `scaleX(${self.progress})`
              queueSnap()
            },
          },
        },
      )

      // Ao parar de rolar no meio do caminho, o trilho assenta no cartão mais próximo
      let snapTimer = 0
      let touching = false
      const snap = () => {
        const st = tween.scrollTrigger
        if (!st || !st.isActive || touching || drag?.on || n < 2) return
        const target = Math.round(st.progress * (n - 1)) / (n - 1)
        const y = st.start + (st.end - st.start) * target
        const now = scroll.getY() ?? window.scrollY
        if (Math.abs(y - now) > 3) scroll.scrollTo(y, { duration: 0.7 })
      }
      function queueSnap() {
        window.clearTimeout(snapTimer)
        snapTimer = window.setTimeout(snap, 220)
      }
      const onTouchStart = () => {
        touching = true
      }
      const onTouchEnd = () => {
        touching = false
        queueSnap()
      }
      window.addEventListener('touchstart', onTouchStart, { passive: true })
      window.addEventListener('touchend', onTouchEnd, { passive: true })
      window.addEventListener('touchcancel', onTouchEnd, { passive: true })

      // Entrada: os cartões sobem quando o trilho aparece (no compositor; `translate` soma com o giro)
      const unreveal = revealOnView(rail, cards, { from: { opacity: 0, translate: '0 14%' }, duration: 1.2, stagger: 0.08, line: 0.85 })

      // Teclado: focar um botão de um cartão fora da tela rola até ele
      const onFocus = (e: FocusEvent) => {
        const i = cards.findIndex((c) => c.contains(e.target as Node))
        const st = tween.scrollTrigger
        if (i < 0 || !st) return
        rail.scrollLeft = 0
        scroll.scrollTo(st.start + (st.end - st.start) * (n > 1 ? i / (n - 1) : 0), { immediate: true })
      }

      // Arrastar para o lado (mouse ou dedo) também avança o trilho — converte em rolagem da página
      let drag: { id: number; x: number; y: number; from: number; on: boolean; dx: number; start: number } | null = null
      let dragged = false
      const onDown = (e: PointerEvent) => {
        if ((e.pointerType === 'mouse' && e.button !== 0) || (e.target as Element).closest('a, button')) return
        drag = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          from: scroll.getY() ?? window.scrollY,
          on: false,
          dx: 0,
          start: tween.scrollTrigger?.progress ?? 0,
        }
      }
      const onMove = (e: PointerEvent) => {
        const st = tween.scrollTrigger
        if (!drag || e.pointerId !== drag.id || !st) return
        const dx = e.clientX - drag.x
        drag.dx = dx
        if (!drag.on) {
          if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return
          drag.on = true
          dragged = true
          track.setPointerCapture(e.pointerId)
          rail.classList.add('is-dragging')
        }
        const ratio = (st.end - st.start) / Math.max(1, x0 - x1)
        scroll.scrollTo(Math.max(st.start, Math.min(st.end, drag.from - dx * ratio)), { immediate: true })
      }
      const onUp = () => {
        const st = tween.scrollTrigger
        if (drag?.on && st && n > 1) {
          rail.classList.remove('is-dragging')
          // gesto claro para o lado = próximo (ou anterior) cartão, como num carrossel
          const from = Math.round(drag.start * (n - 1))
          const to = Math.abs(drag.dx) > 30 ? Math.max(0, Math.min(n - 1, from + (drag.dx < 0 ? 1 : -1))) : Math.round(st.progress * (n - 1))
          drag = null
          window.clearTimeout(snapTimer)
          scroll.scrollTo(st.start + (st.end - st.start) * (to / (n - 1)), { duration: 0.7 })
          return
        }
        drag = null
      }
      // depois de arrastar, o clique que sobra não abre link
      const onClick = (e: MouseEvent) => {
        if (!dragged) return
        dragged = false
        e.preventDefault()
        e.stopPropagation()
      }
      const onPointerDownCapture = () => {
        dragged = false
      }
      track.addEventListener('focusin', onFocus)
      track.addEventListener('pointerdown', onPointerDownCapture, true)
      track.addEventListener('pointerdown', onDown)
      track.addEventListener('pointermove', onMove)
      track.addEventListener('pointerup', onUp)
      track.addEventListener('pointercancel', onUp)
      track.addEventListener('click', onClick, true)
      return () => {
        track.removeEventListener('focusin', onFocus)
        track.removeEventListener('pointerdown', onPointerDownCapture, true)
        track.removeEventListener('pointerdown', onDown)
        track.removeEventListener('pointermove', onMove)
        track.removeEventListener('pointerup', onUp)
        track.removeEventListener('pointercancel', onUp)
        track.removeEventListener('click', onClick, true)
        window.removeEventListener('touchstart', onTouchStart)
        window.removeEventListener('touchend', onTouchEnd)
        window.removeEventListener('touchcancel', onTouchEnd)
        window.clearTimeout(snapTimer)
        unlive()
        unreveal()
        cards.forEach((c) => {
          c.style.transform = ''
          c.style.transformOrigin = ''
        })
        rail.classList.remove('is-rail', 'is-dragging')
      }
    },
    { scope: ref, dependencies: [scroll] },
  )

  return (
    <section ref={ref} data-scene="rail" className="relative bg-noite-900 pb-24 pt-28 text-porcelana sm:pb-36 sm:pt-40" aria-labelledby="servicos-titulo">
      <div className="site-container">
        <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-end">
          <div>
            <Reveal y={16} className="flex items-center gap-4">
              <span aria-hidden className="h-px w-10 bg-champ" />
              <span className="label-caps text-champ">Serviços</span>
            </Reveal>
            <SplitReveal id="servicos-titulo" className="display-l mt-7">
              Cuidado para cada <em className="text-champ">etapa</em> do seu sorriso.
            </SplitReveal>
          </div>
          <Reveal y={24} className="max-w-md lg:justify-self-end">
            <p className="text-porcelana/70">
              Da prevenção aos implantes: cada tratamento começa com uma avaliação e um plano pensado para você.
            </p>
            <SiteLink to="/servicos" className="link-u mt-5 inline-flex items-center gap-2 font-semibold text-champ-light">
              Ver os {SERVICES.length} serviços →
            </SiteLink>
          </Reveal>
        </div>
      </div>

      <div data-rail className="treat-rail mt-16 sm:mt-24">
        <div className="site-container">
          <div data-rail-track className="treat-rail__track">
            {ITEMS.map((t, i) => (
              <div key={t.slug} data-card className="treat-rail__card">
                <article
                  data-card-inner
                  data-tilt="3"
                  className="relative grid h-full overflow-hidden rounded-[1.75rem] border border-porcelana/10 bg-noite-800 sm:rounded-[2.25rem] lg:min-h-[min(72svh,40rem)] lg:grid-cols-[1.1fr_0.9fr]"
                >
                  <div className="relative z-10 flex flex-col p-7 sm:p-12 lg:p-14">
                    <div className="flex items-center justify-between gap-4">
                      <span className="label-caps text-champ">
                        {String(i + 1).padStart(2, '0')} <span className="text-porcelana/35">/ {String(ITEMS.length).padStart(2, '0')}</span>
                      </span>
                      <t.icon className="size-5 text-champ/80 max-lg:hidden" strokeWidth={1.5} aria-hidden />
                    </div>
                    <h3 className="display-m mt-6 sm:mt-12">{t.name}</h3>
                    <p className="mt-4 max-w-lg text-[0.95rem] text-porcelana/70 sm:mt-5 sm:text-lg">{t.short}</p>
                    <ul className="mt-7 hidden gap-2.5 text-sm text-porcelana/80 sm:grid sm:grid-cols-2 sm:gap-x-6">
                      {t.benefits.slice(0, 4).map((b) => (
                        <li key={b} className="flex gap-3">
                          <span aria-hidden className="mt-[0.6em] h-px w-4 shrink-0 bg-champ" />
                          {b}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-7 flex flex-wrap gap-3 sm:mt-9 lg:mt-auto lg:pt-10">
                      <Button to={`/agendar?servico=${t.slug}`} magnetic>
                        Agendar
                      </Button>
                      <Button to={`/servicos#${t.slug}`} variant="outline" magnetic>
                        Saiba mais
                      </Button>
                    </div>
                  </div>
                  <div className="grid place-items-center border-porcelana/10 max-lg:absolute max-lg:right-3 max-lg:top-2 max-lg:size-[4.6rem] sm:max-lg:right-6 sm:max-lg:top-4 sm:max-lg:size-28 lg:relative lg:border-l lg:bg-noite-900/60 lg:p-8">
                    <div data-card-art className="grid w-full place-items-center">
                      <ServiceArt slug={t.slug} className="lg:max-w-[22rem]" />
                    </div>
                  </div>
                  <div data-card-shade aria-hidden className="pointer-events-none absolute inset-0 z-20 bg-noite-950 opacity-0" />
                </article>
              </div>
            ))}
          </div>
          <div aria-hidden className="treat-rail__progress">
            <span data-rail-bar />
          </div>
        </div>
      </div>
    </section>
  )
}
