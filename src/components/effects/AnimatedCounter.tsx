import { useEffect, useRef } from 'react'
import { animate, useInView, useReducedMotion } from 'framer-motion'
import { formatNumber } from '@/lib/format'

type AnimatedCounterProps = {
  value: number
  prefix?: string
  suffix?: string
  duration?: number
  className?: string
}

/** Contador animado que dispara quando entra na tela. */
export function AnimatedCounter({ value, prefix = '', suffix = '', duration = 2.4, className }: AnimatedCounterProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -40px 0px' })
  const reduce = useReducedMotion()

  useEffect(() => {
    const el = ref.current
    if (!inView || !el) return
    if (reduce) {
      el.textContent = `${prefix}${formatNumber(value)}${suffix}`
      return
    }
    const controls = animate(0, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        el.textContent = `${prefix}${formatNumber(Math.round(v))}${suffix}`
      },
    })
    return () => controls.stop()
  }, [inView, reduce, value, prefix, suffix, duration])

  return (
    <span className={className}>
      <span ref={ref} aria-hidden="true">
        {prefix}0{suffix}
      </span>
      <span className="sr-only">
        {prefix}
        {formatNumber(value)}
        {suffix}
      </span>
    </span>
  )
}
