import { useLayoutEffect, useRef, type CSSProperties, type ElementType, type ReactNode, type RefObject } from 'react'
import { gsap, ScrollTrigger, SplitText, useGSAP, prefersReducedMotion } from '@/site/motion/gsap'
import { usePageEntered } from '@/site/motion/PageTransition'

type Common = {
  as?: ElementType
  className?: string
  style?: CSSProperties
  id?: string
  children?: ReactNode
  /** atraso em segundos */
  delay?: number
  /** onde começa: 'top 88%' = quando o topo do elemento passa de 88% da altura da tela */
  start?: string
  /** 'scroll' (padrão) ou 'enter' — anima assim que a página entra (topo da página) */
  trigger?: 'scroll' | 'enter'
}

/* -------------------------------------------------------------------------------------------------
 * As entradas (Reveal / SplitReveal) usam a Web Animations API: o navegador entrega cada animação
 * ao compositor (placa de vídeo) e a página não faz trabalho nenhum a cada quadro. É o mesmo visual
 * de antes — mesmas durações, atrasos, sequências e a mesma curva expo.out —, só que sem disputar
 * a rolagem com o restante do site.
 * ---------------------------------------------------------------------------------------------- */

/** A curva expo.out do GSAP (1 − 2^−10t) como `linear()` do CSS; navegadores antigos usam a cúbica equivalente */
const EXPO_OUT = (() => {
  const cubic = 'cubic-bezier(0.16, 1, 0.3, 1)'
  try {
    if (!CSS.supports('animation-timing-function', 'linear(0, 1)')) return cubic
  } catch {
    return cubic
  }
  const N = 32
  const stops: string[] = []
  for (let i = 0; i <= N; i++) {
    const t = Math.pow(i / N, 1.5) // mais pontos no começo, onde a curva é mais íngreme
    const v = i === N ? 1 : 1 - Math.pow(2, -10 * t)
    stops.push(`${+v.toFixed(4)} ${+(t * 100).toFixed(2)}%`)
  }
  return `linear(${stops.join(', ')})`
})()

const canAnimate = () =>
  typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function' && !prefersReducedMotion()

/**
 * Segura o elemento no quadro inicial (escondido) sem escrever estilo nele: uma animação de duração
 * zero que fica "preenchida". Não ocupa a placa de vídeo, não dispara transições do CSS e não
 * atrapalha quem mexe no `transform` do elemento (inclinação 3D, ímã).
 */
function hold(el: Element, frame: Keyframe) {
  const a = el.animate([frame, frame], { duration: 0, fill: 'forwards' })
  a.persist?.()
  return a
}

/** Quando todas terminarem (se alguma for cancelada, não chama) */
function settle(anims: Animation[], fn: () => void) {
  if (!anims.length) return fn()
  Promise.all(anims.map((a) => a.finished)).then(fn, () => undefined)
}

/* ---- "quando aparecer na tela": um IntersectionObserver por linha para o site inteiro ---------- */

const watchers = new Map<number, { io: IntersectionObserver; cbs: Map<Element, () => void> }>()

/**
 * Chama `cb` uma vez, quando o topo do elemento passa da linha `line` (fração da altura da tela,
 * como o 'top 88%' do ScrollTrigger) — ou na hora, se ele já estiver acima dela (chegou por âncora
 * ou pela rolagem restaurada). O navegador calcula isso fora da thread principal.
 */
function onceInView(el: Element, line: number, cb: () => void) {
  let w = watchers.get(line)
  if (!w) {
    const cbs = new Map<Element, () => void>()
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const limit = e.rootBounds ? e.rootBounds.bottom : window.innerHeight * line
          if (!e.isIntersecting && e.boundingClientRect.top >= limit) continue
          const fn = cbs.get(e.target)
          cbs.delete(e.target)
          io.unobserve(e.target)
          fn?.()
        }
      },
      { rootMargin: `0px 0px ${-Math.round((1 - line) * 1000) / 10}% 0px` },
    )
    w = { io, cbs }
    watchers.set(line, w)
  }
  const { io, cbs } = w
  cbs.set(el, cb)
  io.observe(el)
  return () => {
    cbs.delete(el)
    io.unobserve(el)
  }
}

/** 'top 88%' → 0.88 (as formas que o site usa); qualquer outra coisa fica com o padrão */
function lineOf(start: string | undefined, fallback: number) {
  const s = start?.trim()
  if (!s) return fallback
  const m = /^top\s+(\d+(?:\.\d+)?)%$/.exec(s)
  if (m) return Number(m[1]) / 100
  return ({ 'top bottom': 1, 'top center': 0.5, 'top top': 0 } as Record<string, number>)[s] ?? fallback
}

/**
 * Dispara a entrada preparada em `go` quando a página já entrou (sem apresentação ou cortina na
 * frente): na hora ('enter') ou quando o elemento chega à linha ('scroll').
 */
function useStart(
  ref: RefObject<HTMLElement | null>,
  go: RefObject<(() => void) | null>,
  trigger: 'scroll' | 'enter',
  line: number,
  /** muda quando a preparação é refeita (então o disparo também é refeito) */
  version: string,
) {
  const entered = usePageEntered()
  useLayoutEffect(() => {
    const el = ref.current
    // `version` vazio nunca acontece: está aqui porque o disparo é refeito junto com a preparação
    if (!entered || !el || !go.current || !version) return
    if (trigger === 'enter') {
      go.current()
      return
    }
    return onceInView(el, line, () => go.current?.())
  }, [entered, trigger, line, ref, go, version])
}

/**
 * Entrada avulsa, para quem não usa os componentes abaixo: esconde `targets` já e, quando `trigger`
 * chega à linha, cada um surge a partir de `from` (em sequência, com `stagger`). Devolve a limpeza.
 */
export function revealOnView(
  trigger: Element,
  targets: Element[],
  { from, duration = 1.2, stagger = 0, delay = 0, line = 0.88 }: { from: Keyframe; duration?: number; stagger?: number; delay?: number; line?: number },
) {
  if (!canAnimate() || !targets.length) return () => undefined
  const holders = targets.map((t) => hold(t, from))
  let anims: Animation[] = []
  const stop = onceInView(trigger, line, () => {
    anims = targets.map((t, i) =>
      t.animate([{ ...from, offset: 0 }], {
        duration: duration * 1000,
        delay: (delay + i * stagger) * 1000,
        easing: EXPO_OUT,
        fill: 'backwards',
      }),
    )
    holders.forEach((h) => h.cancel())
  })
  return () => {
    stop()
    holders.forEach((h) => h.cancel())
    anims.forEach((a) => a.cancel())
  }
}

/**
 * Surge subindo (opacity + translateY). Com `stagger`, anima os filhos diretos em sequência.
 */
export function Reveal({
  as: Tag = 'div',
  y = 44,
  stagger,
  delay = 0,
  start,
  trigger = 'scroll',
  className,
  style,
  id,
  children,
}: Common & { y?: number; stagger?: number }) {
  const ref = useRef<HTMLElement>(null)
  const go = useRef<(() => void) | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !canAnimate()) return
    const targets = stagger ? (Array.from(el.children) as HTMLElement[]) : [el]
    const frame: Keyframe = { opacity: 0, transform: `translateY(${y}px)` }
    const holders = targets.map((t) => hold(t, frame))
    let anims: Animation[] = []
    go.current = () => {
      go.current = null
      anims = targets.map((t, i) =>
        t.animate([{ ...frame, offset: 0 }], {
          duration: 1200,
          delay: (delay + i * (stagger ?? 0)) * 1000,
          easing: EXPO_OUT,
          fill: 'backwards',
        }),
      )
      holders.forEach((h) => h.cancel())
    }
    return () => {
      go.current = null
      holders.forEach((h) => h.cancel())
      anims.forEach((a) => a.cancel())
    }
  }, [y, stagger, delay])

  useStart(ref, go, trigger, lineOf(start, 0.88), `${y}|${stagger}|${delay}`)

  return (
    <Tag ref={ref} className={className} style={style} id={id}>
      {children}
    </Tag>
  )
}

/** Cada letra sai de baixo da máscara da linha com um leve giro (origem no pé da letra, via CSS) */
const CHAR_FROM: Keyframe[] = [{ transform: 'translate(0, 118%) rotate(7deg)', offset: 0 }]

/**
 * Título que surge LETRA POR LETRA: cada letra sobe de trás de uma máscara (uma por linha),
 * com um leve giro que assenta no lugar. Refaz a divisão sozinho quando a fonte carrega ou a
 * largura muda. O texto continua o mesmo para leitores de tela (rótulo no elemento).
 *
 * Antes de começar, as letras ficam escondidas pelo CSS (`[data-split="hidden"]`); durante a
 * entrada (`run`) cada letra tem sua animação no compositor; no fim (`done`) não sobra nada.
 * (Sem `will-change` nas letras: medido, deixa cada quadro mais caro, não mais barato.)
 */
export function SplitReveal({
  as: Tag = 'h2',
  delay = 0,
  start,
  trigger = 'scroll',
  stagger = 0.022,
  duration = 1.25,
  className,
  style,
  id,
  children,
}: Common & { stagger?: number; duration?: number }) {
  const ref = useRef<HTMLElement>(null)
  const go = useRef<(() => void) | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !canAnimate()) return
    let chars: HTMLElement[] = []
    let anims: Animation[] = []
    let startedAt = -1
    const play = (elapsed: number) => {
      anims.forEach((a) => a.cancel())
      el.dataset.split = 'run'
      const mine = chars.map((c, i) => {
        const a = c.animate(CHAR_FROM, {
          duration: duration * 1000,
          delay: (delay + i * stagger) * 1000,
          easing: EXPO_OUT,
          fill: 'backwards',
        })
        if (elapsed > 0) a.currentTime = elapsed
        return a
      })
      anims = mine
      settle(mine, () => {
        if (anims !== mine) return
        anims = []
        el.dataset.split = 'done'
      })
    }
    el.dataset.split = 'hidden'
    const split = SplitText.create(el, {
      type: 'lines,words,chars',
      mask: 'lines',
      linesClass: 'split-line',
      charsClass: 'split-char',
      autoSplit: true,
      onSplit(self) {
        chars = self.chars as HTMLElement[]
        // refeito no meio da entrada (a fonte chegou, a largura mudou): as letras novas continuam
        // exatamente de onde as antigas estavam
        if (startedAt >= 0 && el.dataset.split === 'run') play(performance.now() - startedAt)
      },
    })
    go.current = () => {
      go.current = null
      startedAt = performance.now()
      if (chars.length) play(0)
      else el.dataset.split = 'done'
    }
    return () => {
      go.current = null
      anims.forEach((a) => a.cancel())
      anims = []
      split.revert()
      delete el.dataset.split
    }
  }, [delay, stagger, duration])

  useStart(ref, go, trigger, lineOf(start, 0.86), `${delay}|${stagger}|${duration}`)

  return (
    <Tag ref={ref} className={className} style={style} id={id}>
      {children}
    </Tag>
  )
}

/**
 * Texto que "acende" palavra por palavra conforme a rolagem (scrub).
 * Palavras entre *asteriscos* ficam em itálico dourado.
 */
export function ScrubText({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null)

  useGSAP(
    () => {
      const el = ref.current
      if (!el || prefersReducedMotion()) return
      const words = el.querySelectorAll('[data-word]')
      gsap.fromTo(
        words,
        { opacity: 0.16 },
        {
          opacity: 1,
          ease: 'none',
          stagger: 0.12,
          scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 52%', scrub: 0.6 },
        },
      )
    },
    { scope: ref },
  )

  const tokens = text.split(/\s+/)
  return (
    <p ref={ref} className={className}>
      {tokens.map((token, i) => {
        const accent = token.startsWith('*')
        const clean = token.replace(/\*/g, '')
        return (
          <span key={i}>
            <span data-word className={accent ? 'font-display italic text-champ' : undefined}>
              {clean}
            </span>{' '}
          </span>
        )
      })}
    </p>
  )
}

/** Número que conta até o valor quando aparece na tela */
export function Counter({
  value,
  prefix = '',
  suffix = '',
  duration = 2.2,
  delay = 0,
  trigger = 'scroll',
  className,
}: {
  value: number
  prefix?: string
  suffix?: string
  duration?: number
  delay?: number
  /** 'scroll' (padrão): conta ao aparecer · 'enter': conta assim que a página entra (topo) */
  trigger?: 'scroll' | 'enter'
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const go = useRef<(() => void) | null>(null)
  const format = (n: number) => `${prefix}${Math.round(n).toLocaleString('pt-BR')}${suffix}`

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return
    const text = (n: number) => `${prefix}${n.toLocaleString('pt-BR')}${suffix}`
    const state = { n: 0 }
    let shown = 0
    el.textContent = text(0)
    let tween: gsap.core.Tween | null = null
    go.current = () => {
      go.current = null
      tween = gsap.to(state, {
        n: value,
        duration,
        delay,
        ease: 'expo.out',
        onUpdate: () => {
          // só mexe no texto quando o número inteiro muda (no fim da curva ele fica igual por vários quadros)
          const n = Math.round(state.n)
          if (n === shown) return
          shown = n
          el.textContent = text(n)
        },
      })
    }
    return () => {
      go.current = null
      tween?.kill()
      el.textContent = text(Math.round(value))
    }
  }, [value, prefix, suffix, duration, delay])

  useStart(ref, go, trigger, 0.92, `${value}|${prefix}|${suffix}|${duration}|${delay}`)

  return (
    <span ref={ref} className={className}>
      {format(value)}
    </span>
  )
}

/** Recalcula as posições das animações (ex.: depois que imagens/fonte carregam) */
export const refreshScroll = () => ScrollTrigger.refresh()
