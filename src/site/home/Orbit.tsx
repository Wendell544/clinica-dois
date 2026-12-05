import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { useGSAP, ScrollTrigger } from '@/site/motion/gsap'
import { useSmoothScroll } from '@/site/motion/SmoothScroll'
import { useLive } from '@/site/motion/live'
import { ImplantLine } from '@/components/brand/ImplantMark'
import { cn } from '@/lib/utils'
import './journey.css'

/**
 * A jornada do paciente é uma órbita: depois do tratamento vem o acompanhamento — e cada
 * revisão começa um novo ciclo de cuidado. Etapas do atendimento na clínica
 * (confirme com a equipe se quiser outra divisão; os nomes aparecem também na cena 3D).
 */
const STAGES = [
  { name: 'Agendamento', text: 'Você escolhe o dia e o horário pelo site ou fala com a equipe pelo WhatsApp.' },
  { name: 'Avaliação', text: 'Uma conversa sem pressa e o exame para entender o que você sente e deseja.' },
  { name: 'Plano', text: 'As opções de tratamento explicadas com clareza, etapa por etapa.' },
  { name: 'Tratamento', text: 'Cada etapa no tempo certo, com técnica e conforto.' },
  { name: 'Acompanhamento', text: 'Revisões periódicas para cuidar do tratamento — e um novo ciclo começa.' },
]
const LAST = STAGES.length - 1

/** Posição de uma estação na órbita desenhada (versão sem 3D): a da vez fica na frente, embaixo */
function flatPoint(k: number, active: number) {
  const a = Math.PI / 2 + ((k - active) * Math.PI * 2) / STAGES.length
  return { x: 300 + Math.cos(a) * 250, y: 205 + Math.sin(a) * 118, front: (Math.sin(a) + 1) / 2 }
}

/**
 * "Como funciona" — a jornada em órbita 3D.
 *
 * A seção fica presa na tela (sticky, como a "Reabilitação") enquanto a rolagem percorre as 5
 * etapas. A cena 3D desenha, dentro do espaço `[data-scene-anchor="journey"]`, a coroa de cristal no
 * centro e a órbita com 5 estações (ver scene/journey3d.ts): a rolagem gira a órbita e traz a etapa
 * da vez para a frente. Clicar numa estação ou numa etapa da lista leva direto a ela.
 * Sem 3D, uma órbita desenhada faz o mesmo papel.
 */
export function Orbit() {
  const ref = useRef<HTMLElement>(null)
  useLive(ref)
  const barRef = useRef<HTMLDivElement>(null)
  const stRef = useRef<ScrollTrigger | null>(null)
  const activeRef = useRef(0)
  const [active, setActive] = useState(0)
  const scroll = useSmoothScroll()
  const titleId = `jornada-${useId().replace(/[^a-zA-Z0-9]/g, '')}`

  useGSAP(
    () => {
      const section = ref.current!
      const pin = section.querySelector<HTMLElement>('[data-pin]')!
      // presa na tela (sticky) ou, em tela muito baixa / movimento reduzido, rolando normalmente
      const sticky = () => getComputedStyle(pin).position === 'sticky'
      stRef.current = ScrollTrigger.create({
        trigger: section,
        start: () => (sticky() ? 'top top' : 'top 70%'),
        end: () => (sticky() ? `+=${Math.max(1, section.offsetHeight - pin.offsetHeight)}` : 'bottom 40%'),
        invalidateOnRefresh: true,
        onUpdate(self) {
          if (barRef.current) barRef.current.style.transform = `scaleX(${self.progress})`
          const i = Math.round(self.progress * LAST)
          if (i !== activeRef.current) {
            activeRef.current = i
            setActive(i)
          }
        },
      })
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

  const goTo = (i: number) => {
    const st = stRef.current
    if (!st) return
    scroll.scrollTo(st.start + (st.end - st.start) * (i / LAST), { duration: 1.2 })
  }

  // a cena 3D avisa quando uma estação é clicada/tocada
  const onStation = useEffectEvent((i: number) => goTo(i))
  useEffect(() => {
    const slot = ref.current!.querySelector('[data-scene-anchor="journey"]')!
    const go = (e: Event) => onStation((e as CustomEvent<number>).detail)
    slot.addEventListener('journey:go', go)
    return () => slot.removeEventListener('journey:go', go)
  }, [])

  return (
    <section ref={ref} data-scene="journey" className="journey" aria-labelledby={titleId}>
      <div data-pin className="journey__pin">
        <span className="journey__word" aria-hidden="true">
          Sorriso
        </span>
        <div className="journey__grid site-container">
          <div className="journey__copy">
            <p className="flex items-center gap-4">
              <span aria-hidden className="h-px w-10 bg-champ" />
              <span className="label-caps text-champ">Como funciona</span>
            </p>
            <h2 id={titleId} className="display-m mt-4 sm:mt-6">
              Sua jornada, <em className="text-champ">etapa por etapa.</em>
            </h2>

            {/* etapas: lista no computador (a da vez aberta) */}
            <ol className="journey__steps">
              {STAGES.map((s, i) => (
                <li key={s.name}>
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    aria-current={active === i ? 'step' : undefined}
                    className={cn('journey-step', active === i && 'is-active', i < active && 'is-done')}
                  >
                    <span className="journey-step__head">
                      <span className="journey-step__num">{String(i + 1).padStart(2, '0')}</span>
                      <span className="journey-step__name">{s.name}</span>
                    </span>
                    <span className="journey-step__body">
                      <span className="journey-step__text">
                        <span>{s.text}</span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>

          <div className="journey__stage">
            {/* espaço da órbita 3D (a cena desenha aqui dentro e recebe os gestos) */}
            <div data-scene-anchor="journey" data-cursor="Tocar" data-stage={active} aria-hidden="true" className="journey__orbit">
              <svg className="journey__svg" viewBox="0 0 600 410" focusable="false">
                <ellipse cx="300" cy="205" rx="250" ry="118" fill="none" stroke="currentColor" strokeOpacity=".18" />
                {STAGES.map((s, k) => {
                  const p = flatPoint(k, active)
                  return (
                    <g key={s.name} className={cn('journey__dot-svg', k === active && 'is-active')} style={{ transform: `translate(${p.x}px, ${p.y}px)` }}>
                      <circle r={k === active ? 16 : 9} opacity={0.45 + p.front * 0.55} />
                      <text
                        y={k === active ? 40 : 30}
                        // nas pontas da órbita o nome cresce para dentro (nunca sai da tela)
                        x={p.x > 440 ? 14 : p.x < 160 ? -14 : 0}
                        textAnchor={p.x > 440 ? 'end' : p.x < 160 ? 'start' : 'middle'}
                        opacity={0.45 + p.front * 0.55}
                      >
                        {s.name}
                      </text>
                    </g>
                  )
                })}
              </svg>
              <ImplantLine className="journey__svg-tooth" strokeWidth={1.4} />
              {STAGES.map((s, i) => (
                <span key={s.name} data-orbit-label className={cn('journey__label', i === active && 'is-active')}>
                  <span className="journey__label-num">{String(i + 1).padStart(2, '0')}</span>
                  {s.name}
                </span>
              ))}
            </div>

            <div className="journey__meter">
              <div className="journey__bar">
                <div ref={barRef} className="journey__bar-fill" style={{ transform: 'scaleX(0)' }} />
              </div>
              {/* celular: a etapa da vez + pontos para pular */}
              <div className="journey__now">
                <div className="flex gap-2" role="tablist" aria-label="Etapas">
                  {STAGES.map((s, i) => (
                    <button
                      key={s.name}
                      type="button"
                      role="tab"
                      aria-selected={active === i}
                      aria-label={s.name}
                      onClick={() => goTo(i)}
                      className={cn('h-1 flex-1 rounded-full transition-colors duration-500', i <= active ? 'bg-champ' : 'bg-porcelana/15')}
                    />
                  ))}
                </div>
                <p className="mt-4 font-display text-2xl">
                  <span className="label-caps mr-3 align-middle text-[0.62rem] text-champ">{String(active + 1).padStart(2, '0')}</span>
                  {STAGES[active].name}
                </p>
                <p className="mt-1.5 min-h-[2lh] text-sm leading-relaxed text-porcelana/70">{STAGES[active].text}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
