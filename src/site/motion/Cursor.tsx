import { useEffect, useRef, useState } from 'react'
import { gsap, hasFinePointer, prefersReducedMotion } from '@/site/motion/gsap'

const TRAIL = 12

/**
 * Cursor personalizado (só com mouse): um ponto que acompanha na hora, um anel que
 * vem atrás com inércia e um rastro de luz que segue o movimento. Elementos podem pedir
 * um rótulo: data-cursor="Arraste". Links e botões ampliam o anel (e o rastro some).
 * Tudo com transform — zero recálculo de layout; o rastro só anima enquanto se move.
 */
export function Cursor() {
  const [enabled] = useState(() => hasFinePointer() && !prefersReducedMotion())
  const rootRef = useRef<HTMLDivElement>(null)
  const dotRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)
  const trailRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!enabled) return
    const root = rootRef.current!
    const dot = dotRef.current!
    const ring = ringRef.current!
    const label = labelRef.current!
    document.documentElement.classList.add('has-cursor')

    const ringX = gsap.quickTo(ring, 'x', { duration: 0.5, ease: 'power3.out' })
    const ringY = gsap.quickTo(ring, 'y', { duration: 0.5, ease: 'power3.out' })
    let visible = false
    let state = ''
    let text = ''

    // Rastro: cada ponto persegue o anterior (o 1º persegue o mouse)
    const dots = Array.from(trailRef.current!.children) as HTMLElement[]
    const pts = dots.map(() => ({ x: -100, y: -100 }))
    const aim = { x: -100, y: -100 }
    let trailOn = false
    const trailTick = (_t: number, deltaMs: number) => {
      const f = Math.min(deltaMs, 50) / 16.67
      let lead = aim
      let moving = false
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]
        const k = 1 - Math.pow(1 - (0.5 - i * 0.018), f)
        p.x += (lead.x - p.x) * k
        p.y += (lead.y - p.y) * k
        if (Math.abs(lead.x - p.x) + Math.abs(lead.y - p.y) > 0.3) moving = true
        dots[i].style.transform = `translate3d(${p.x}px, ${p.y}px, 0) scale(${1 - i / (pts.length + 2)})`
        lead = p
      }
      if (!moving) {
        gsap.ticker.remove(trailTick)
        trailOn = false
      }
    }

    const setState = (next: string, nextText = '') => {
      if (next !== state) {
        root.dataset.state = next
        state = next
      }
      if (nextText !== text) {
        label.textContent = nextText
        text = nextText
      }
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      gsap.set(dot, { x: e.clientX, y: e.clientY })
      ringX(e.clientX)
      ringY(e.clientY)
      aim.x = e.clientX
      aim.y = e.clientY
      if (!visible) {
        visible = true
        gsap.set(ring, { x: e.clientX, y: e.clientY })
        pts.forEach((p) => {
          p.x = e.clientX
          p.y = e.clientY
        })
        root.dataset.visible = 'true'
      }
      if (!trailOn) {
        trailOn = true
        gsap.ticker.add(trailTick)
      }
    }
    const onOver = (e: PointerEvent) => {
      const target = e.target as Element | null
      if (!target?.closest) return
      const labelled = target.closest<HTMLElement>('[data-cursor]')
      if (labelled) return setState('label', labelled.dataset.cursor ?? '')
      if (target.closest('input, textarea, select, iframe, [contenteditable="true"]')) return setState('hidden')
      if (target.closest('a, button, [role="button"], [role="radio"], [role="tab"], label, summary')) return setState('hover')
      setState('')
    }
    const onLeave = () => {
      visible = false
      root.dataset.visible = 'false'
    }
    const onDown = () => root.classList.add('is-pressed')
    const onUp = () => root.classList.remove('is-pressed')

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerover', onOver, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('pointerup', onUp, { passive: true })
    return () => {
      document.documentElement.classList.remove('has-cursor')
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerover', onOver)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      gsap.ticker.remove(trailTick)
    }
  }, [enabled])

  if (!enabled) return null
  return (
    <div ref={rootRef} className="cursor" data-visible="false" aria-hidden>
      <div ref={trailRef} className="cursor__trail">
        {Array.from({ length: TRAIL }, (_, i) => (
          <span key={i} style={{ opacity: 0.55 * (1 - i / TRAIL) }} />
        ))}
      </div>
      <div ref={ringRef} className="cursor__ring">
        <div className="cursor__ring-inner">
          <span ref={labelRef} className="cursor__label" />
        </div>
      </div>
      <div ref={dotRef} className="cursor__dot" />
    </div>
  )
}
