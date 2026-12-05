import { useMemo, type CSSProperties } from 'react'
import { cn } from '@/lib/utils'

/** Poeira dourada subindo lentamente (CSS puro, leve no celular). */
export function ChampDust({ count = 26, className }: { count?: number; className?: string }) {
  const particles = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const seed = Math.sin(i * 999.7) * 10000
        const r = (n: number) => {
          const v = Math.sin(seed + n) * 10000
          return v - Math.floor(v)
        }
        return {
          left: r(1) * 100,
          size: 1.5 + r(2) * 2.5,
          duration: 9 + r(3) * 12,
          delay: -r(4) * 20,
          drift: (r(5) - 0.5) * 60,
          opacity: 0.35 + r(6) * 0.5,
        }
      }),
    [count],
  )
  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}>
      {particles.map((p, i) => (
        <span
          key={i}
          className="champ-dust absolute bottom-[-10px] rounded-full bg-champ-light"
          style={
            {
              left: `${p.left}%`,
              width: p.size,
              height: p.size,
              animationDuration: `${p.duration}s`,
              animationDelay: `${p.delay}s`,
              '--drift': `${p.drift}px`,
              '--o': p.opacity,
              boxShadow: `0 0 ${p.size * 4}px rgb(234 211 170 / 0.8)`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
