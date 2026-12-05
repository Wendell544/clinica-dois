import { useRef } from 'react'
import { gsap, ScrollTrigger, useGSAP, hasFinePointer, prefersReducedMotion } from '@/site/motion/gsap'
import { useLive } from '@/site/motion/live'

const WORDS = ['Implantes', 'Reabilitação oral', 'Próteses', 'Clareamento', 'Ortodontia', 'Harmonização', 'Canal', 'Odontologia infantil', 'Prevenção']

function Sparkle() {
  return (
    <svg viewBox="0 0 24 24" className="mx-[0.35em] inline-block size-[0.42em] shrink-0 text-champ" aria-hidden>
      <path d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0Z" fill="currentColor" />
    </svg>
  )
}

/**
 * Letreiro infinito que acelera, inverte o sentido e CURVA conforme a velocidade da rolagem
 * (descendo, a faixa vira um sorriso; subindo, se inverte). Só roda enquanto está visível;
 * move apenas `transform` (a faixa e cada palavra).
 */
export function Marquee() {
  const ref = useRef<HTMLElement>(null)
  useLive(ref)

  useGSAP(
    () => {
      const track = ref.current!.querySelector<HTMLElement>('.marquee__track')!
      if (prefersReducedMotion()) return
      let x = 0
      let direction = -1
      let boost = 0
      let half = track.scrollWidth / 2
      // posição + inclinação numa única escrita por quadro (e nenhuma se nada mudou)
      let skew = 0
      let lastTransform = ''
      const place = () => {
        const t = `translate3d(${x.toFixed(2)}px, 0, 0) skewX(${skew.toFixed(3)}deg)`
        if (t === lastTransform) return
        lastTransform = t
        track.style.transform = t
      }

      // Curva: cada palavra desce/sobe numa parábola (posição na tela²) e gira pela tangente.
      // Só no computador; no celular o letreiro apenas acelera (mais leve).
      const items = hasFinePointer() ? gsap.utils.toArray<HTMLElement>('[data-mq-item]', ref.current) : []
      const setY = items.map((el) => gsap.quickSetter(el, 'y', 'px'))
      const setRot = items.map((el) => gsap.quickSetter(el, 'rotation', 'deg'))
      let centers: number[] = []
      let viewW = window.innerWidth
      const measure = () => {
        half = track.scrollWidth / 2
        viewW = window.innerWidth
        centers = items.map((el) => el.offsetLeft + el.offsetWidth / 2)
      }
      measure()
      let bend = 0
      let curved = false

      const tick = (_t: number, deltaMs: number) => {
        const dt = Math.min(deltaMs, 50) / 1000
        boost *= Math.pow(0.04, dt) // a velocidade extra se dissipa em ~1 s
        x += direction * (70 + boost) * dt
        if (x <= -half) x += half
        if (x > 0) x -= half
        skew += (Math.max(-4, Math.min(4, -direction * boost * 0.008)) - skew) * Math.min(1, dt * 8)
        place()
        // descendo (direction -1) → sorriso: as pontas sobem
        const target = Math.max(-1, Math.min(1, boost / 600)) * (direction === -1 ? -1 : 1) * Math.min(90, viewW * 0.07)
        bend += (target - bend) * Math.min(1, dt * 6)
        if (Math.abs(bend) < 0.05) {
          if (curved) {
            items.forEach((_, i) => {
              setY[i](0)
              setRot[i](0)
            })
            curved = false
          }
          return
        }
        curved = true
        const halfW = viewW / 2
        for (let i = 0; i < items.length; i++) {
          const u = (centers[i] + x - halfW) / halfW
          if (u < -1.6 || u > 1.6) continue
          setY[i](bend * u * u)
          setRot[i]((Math.atan((2 * bend * u) / halfW) * 180) / Math.PI)
        }
      }

      ScrollTrigger.create({
        trigger: ref.current,
        start: 'top bottom',
        end: 'bottom top',
        onToggle: (self) => (self.isActive ? gsap.ticker.add(tick) : gsap.ticker.remove(tick)),
        onUpdate: (self) => {
          direction = self.direction === 1 ? -1 : 1
          boost = Math.min(900, Math.abs(self.getVelocity()) * 0.35)
        },
        onRefresh: measure,
      })
      return () => gsap.ticker.remove(tick)
    },
    { scope: ref },
  )

  const row = (
    <>
      {WORDS.map((word, i) => (
        <span key={word} data-mq-item className="inline-flex items-center">
          <span className={i % 2 ? 'marquee-outline italic' : undefined}>{word}</span>
          <Sparkle />
        </span>
      ))}
    </>
  )

  return (
    <section ref={ref} data-scene="burst" aria-label="Serviços" className="marquee relative overflow-hidden border-y border-porcelana/10 bg-noite-900 py-7 text-porcelana sm:py-10">
      <div className="marquee__track whitespace-nowrap font-display text-[clamp(2.6rem,7.5vw,7rem)] leading-none tracking-[-0.02em]">
        <span className="inline-flex items-center">{row}</span>
        <span className="inline-flex items-center" aria-hidden>
          {row}
        </span>
      </div>
    </section>
  )
}
