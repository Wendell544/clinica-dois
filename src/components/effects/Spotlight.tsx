import { useEffect, useRef, type HTMLAttributes, type ReactNode } from 'react'
import { prefersReducedMotion } from '@/lib/motion'
import { cn } from '@/lib/utils'

/**
 * Faz um "holofote" dourado seguir o mouse (ou o dedo, ao tocar) dentro do elemento.
 * Os brilhos são <div data-spot> movidos com translate3d — sem repintura, 60fps.
 * Atualiza no máximo uma vez por frame (requestAnimationFrame).
 */
export function useSpotlight<T extends HTMLElement>(size: number) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return
    let frame = 0
    let x = 0
    let y = 0
    let hideTimer = 0
    const apply = () => {
      frame = 0
      el.querySelectorAll<HTMLElement>('[data-spot]').forEach((blob) => {
        blob.style.transform = `translate3d(${x - size / 2}px, ${y - size / 2}px, 0)`
      })
    }
    const move = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect()
      x = e.clientX - rect.left
      y = e.clientY - rect.top
      if (!frame) frame = requestAnimationFrame(apply)
    }
    const on = (e: PointerEvent) => {
      window.clearTimeout(hideTimer)
      move(e)
      el.dataset.spotlight = 'on'
    }
    const off = () => {
      delete el.dataset.spotlight
    }
    // No toque, o brilho acende onde o dedo encostou e apaga logo depois
    const touchEnd = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') hideTimer = window.setTimeout(off, 380)
    }
    el.addEventListener('pointerenter', on)
    el.addEventListener('pointerdown', on)
    el.addEventListener('pointermove', move, { passive: true })
    el.addEventListener('pointerleave', off)
    el.addEventListener('pointerup', touchEnd)
    el.addEventListener('pointercancel', off)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(hideTimer)
      el.removeEventListener('pointerenter', on)
      el.removeEventListener('pointerdown', on)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', off)
      el.removeEventListener('pointerup', touchEnd)
      el.removeEventListener('pointercancel', off)
    }
  }, [size])
  return ref
}

type SpotlightCardProps = HTMLAttributes<HTMLDivElement> & {
  children?: ReactNode
  /** diâmetro do brilho em px */
  size?: number
  /** acende também a borda (efeito Linear/Stripe) */
  edge?: boolean
}

/** Card com brilho que acompanha o cursor e borda iluminada. */
export function SpotlightCard({ className, children, size = 420, edge = true, ...rest }: SpotlightCardProps) {
  const ref = useSpotlight<HTMLDivElement>(size)
  return (
    <div ref={ref} className={cn('spot-card relative isolate', className)} {...rest}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
        <div data-spot className="spot-blob" style={{ width: size, height: size }} />
      </div>
      {children}
      {edge && (
        <div aria-hidden className="spot-edge">
          <div data-spot className="spot-blob spot-blob--edge" style={{ width: size * 0.7, height: size * 0.7 }} />
        </div>
      )}
    </div>
  )
}
