import { useEffect, useRef } from 'react'
import { haptic } from '@/site/motion/gsap'
import { ImplantArt } from '@/components/brand/ImplantMark'
import { cn } from '@/lib/utils'
import { sceneStore, useSceneStatus } from './store'

/**
 * Lugar da peça 3D no topo da página (coroa de cristal sobre implante). A peça em si é
 * desenhada pela cena 3D global (atrás do conteúdo); este bloco só diz à cena ONDE ela fica e
 * recebe os gestos: arrastar gira (com inércia), tocar faz brilhar. Sem 3D, mostra a ilustração.
 */
export function HeroTooth({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const status = useSceneStatus()

  useEffect(() => {
    const el = ref.current!
    let dragging = false
    let lastX = 0, lastY = 0, lastT = 0, moved = 0
    const controls = () => sceneStore.controls()

    const onDown = (e: PointerEvent) => {
      const c = controls()
      if (!c || (e.pointerType === 'mouse' && e.button !== 0)) return
      dragging = true
      moved = 0
      lastX = e.clientX
      lastY = e.clientY
      lastT = e.timeStamp
      el.setPointerCapture(e.pointerId)
      c.dragStart()
      el.dataset.dragging = 'true'
    }
    const onMove = (e: PointerEvent) => {
      if (!dragging) return
      const dx = e.clientX - lastX
      const dy = e.clientY - lastY
      controls()?.dragMove(dx, dy, e.timeStamp - lastT)
      moved += Math.abs(dx) + Math.abs(dy)
      lastX = e.clientX
      lastY = e.clientY
      lastT = e.timeStamp
    }
    const onUp = () => {
      if (!dragging) return
      dragging = false
      delete el.dataset.dragging
      const c = controls()
      c?.dragEnd()
      if (c && moved < 6) {
        c.pulse()
        c.enableTilt()
        haptic(12)
      }
    }
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
    }
  }, [])

  return (
    <div ref={ref} className={cn('tooth-stage relative', className)} data-status={status} data-scene-anchor="hero">
      {/* brilho estático enquanto o 3D carrega (ou na versão em vetor) */}
      <div aria-hidden className="tooth-stage__glow" />
      <div
        className="tooth-stage__canvas"
        data-cursor="Arraste"
        role="img"
        aria-label="Coroa de cristal sobre implante, em 3D. Arraste para girar."
      />
      {status === 'fallback' && <ImplantArt className="tooth-stage__fallback" title="Coroa sobre implante" />}
    </div>
  )
}
