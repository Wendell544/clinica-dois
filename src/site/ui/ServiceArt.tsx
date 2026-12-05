import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Dente genérico (molar estilizado) num quadro 64 × 72 — usado nas ilustrações dos serviços. */
export const TOOTH_SHAPE =
  'M18 8C11 8 7 13 7.5 20c.4 6 2.6 10 4.5 15.5 1.8 5.4 2.2 12.5 4.2 20.5 1 4.4 5.6 5.4 7.4.6 1.6-4.6 2.4-12.6 8.4-12.6s6.8 8 8.4 12.6c1.8 4.8 6.4 3.8 7.4-.6 2-8 2.4-15.1 4.2-20.5 1.9-5.5 4.1-9.5 4.5-15.5C57 13 53 8 46 8c-5.4 0-9.4 3.4-14 3.4S23.4 8 18 8Z'
const CROWN = 'M14 15C14 9 18.6 5.6 24 6.2c2.8.3 5 1.8 8 1.8s5.2-1.5 8-1.8C45.4 5.6 50 9 50 15c0 6.4-2.8 11.6-8.4 14H22.4C16.8 26.6 14 21.4 14 15Z'
const SCREW = 'M25.2 34.6h13.6l-1.5 29c-.2 3.2-2.4 5.4-5.3 5.4s-5.1-2.2-5.3-5.4Z'
const THREADS = 'M25.5 40.2l13-2M25.8 45.6l12.4-2M26.1 51l11.8-2M26.4 56.4l11.2-2M26.7 61.8l10.6-2'

/**
 * Ilustrações em linha champanhe, uma por serviço (SVG leve, sem imagens), num quadro 400 × 400.
 * Nenhuma foto de paciente: só desenho.
 */
export function ServiceArt({ slug, className }: { slug: string; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const champ = `c${uid}`
  const porcelana = `p${uid}`
  const metal = `m${uid}`
  const glow = `g${uid}`

  const tooth = (x: number, y: number, s: number, opts?: { fill?: string; opacity?: number; dash?: boolean }) => (
    <path
      d={TOOTH_SHAPE}
      transform={`translate(${x} ${y}) scale(${s})`}
      fill={opts?.fill ?? `url(#${porcelana})`}
      stroke={`url(#${champ})`}
      strokeWidth={2.2 / s}
      strokeLinejoin="round"
      strokeDasharray={opts?.dash ? `${3 / s} ${2.4 / s}` : undefined}
      opacity={opts?.opacity ?? 1}
    />
  )
  const implant = (x: number, y: number, s: number, withCrown = true) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M26.4 29l1 5.6h9.2l1-5.6Z" fill={`url(#${metal})`} />
      <path d={SCREW} fill={`url(#${metal})`} />
      <path d={THREADS} stroke="#5c4422" strokeOpacity={0.55} strokeWidth={1.1} strokeLinecap="round" />
      {withCrown && <path d={CROWN} fill={`url(#${porcelana})`} stroke={`url(#${champ})`} strokeWidth={2 / s} />}
    </g>
  )
  const sparkle = (x: number, y: number, r: number) => (
    <path
      d={`M${x} ${y - r}c${r * 0.08} ${r * 0.62} ${r * 0.38} ${r * 0.92} ${r} ${r}c-${r * 0.62} ${r * 0.08}-${r * 0.92} ${r * 0.38}-${r} ${r}c-${r * 0.08}-${r * 0.62}-${r * 0.38}-${r * 0.92}-${r}-${r}c${r * 0.62}-${r * 0.08} ${r * 0.92}-${r * 0.38} ${r}-${r}Z`}
      fill={`url(#${champ})`}
    />
  )

  let art: ReactNode
  switch (slug) {
    case 'implantes-dentarios':
      art = (
        <>
          <path d="M60 236 C130 220 270 220 340 236" stroke="#d6b582" strokeOpacity={0.35} strokeWidth={1.4} strokeDasharray="5 6" fill="none" />
          {implant(72, 40, 4)}
          {sparkle(316, 96, 14)}
          {sparkle(92, 300, 8)}
        </>
      )
      break
    case 'reabilitacao-oral':
      art = (
        <>
          {[-3, -2, -1, 0, 1, 2, 3].map((k) => {
            const a = (k / 3) * 1.05
            const x = 200 + Math.sin(a) * 150 - 32 * 1.25
            const y = 120 + (1 - Math.cos(a)) * 120
            return k === -1 || k === 2 ? (
              <g key={k}>{implant(x - 2, y - 8, 1.3)}</g>
            ) : (
              <g key={k}>{tooth(x, y, 1.25)}</g>
            )
          })}
          {sparkle(200, 76, 12)}
        </>
      )
      break
    case 'proteses-dentarias':
      art = (
        <>
          <rect x="86" y="170" width="228" height="22" rx="11" fill={`url(#${metal})`} opacity={0.85} />
          <path d={CROWN} transform="translate(64 96) scale(2.4)" fill={`url(#${porcelana})`} stroke={`url(#${champ})`} strokeWidth={0.9} />
          <path d={CROWN} transform="translate(124 104) scale(2.4)" fill={`url(#${porcelana})`} stroke={`url(#${champ})`} strokeWidth={0.9} />
          <path d={CROWN} transform="translate(184 96) scale(2.4)" fill={`url(#${porcelana})`} stroke={`url(#${champ})`} strokeWidth={0.9} />
          <path d="M114 196v84M286 196v84" stroke={`url(#${champ})`} strokeWidth={10} strokeLinecap="round" opacity={0.6} />
          {sparkle(318, 92, 12)}
        </>
      )
      break
    case 'clareamento-dental':
      art = (
        <>
          <circle cx="200" cy="180" r="128" fill={`url(#${glow})`} />
          {tooth(128, 82, 2.25)}
          {Array.from({ length: 6 }, (_, i) => (
            <rect key={i} x={98 + i * 36} y={318} width={28} height={36} rx={6} fill={['#c9a877', '#d8bd92', '#e4d0ad', '#efe2c9', '#f6eee1', '#fffaf3'][i]} stroke="#d6b582" strokeOpacity={0.4} />
          ))}
          {sparkle(300, 92, 16)}
          {sparkle(110, 120, 9)}
        </>
      )
      break
    case 'ortodontia':
      art = (
        <>
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              {tooth(60 + i * 72, 120 + (i === 1 ? -6 : i === 2 ? 4 : 0), 1.12)}
              <rect x={84 + i * 72} y={148} width={24} height={18} rx={4} fill={`url(#${metal})`} />
            </g>
          ))}
          <path d="M70 157 C150 153 250 153 334 157" stroke={`url(#${champ})`} strokeWidth={2.4} fill="none" />
          {sparkle(318, 96, 12)}
        </>
      )
      break
    case 'harmonizacao-orofacial':
      art = (
        <>
          <circle cx="210" cy="190" r="118" stroke="#d6b582" strokeOpacity={0.3} strokeDasharray="4 6" fill="none" />
          <circle cx="210" cy="190" r="73" stroke="#d6b582" strokeOpacity={0.22} strokeDasharray="4 6" fill="none" />
          <path
            d="M236 58c-34 0-62 22-70 56-4 16 0 26-8 38l-20 30c-4 6 0 12 8 13l14 2c-2 10 4 16 12 18-6 6-4 14 4 17 6 2 4 10 2 18-3 14 6 22 20 22 22 0 44-6 60-14"
            stroke={`url(#${champ})`}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path d="M150 292h120M210 70v240" stroke="#d6b582" strokeOpacity={0.25} strokeWidth={1} />
          {sparkle(312, 110, 13)}
        </>
      )
      break
    case 'tratamento-de-canal':
      art = (
        <>
          {tooth(114, 66, 2.7)}
          <path d="M200 150c-14 6-22 24-26 50-3 22-8 60-16 92M200 150c14 6 22 24 26 50 3 22 8 60 16 92" stroke="#e8798a" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.85} />
          <ellipse cx="200" cy="146" rx="26" ry="14" fill="#e8798a" opacity={0.35} />
          {sparkle(306, 88, 13)}
        </>
      )
      break
    case 'odontologia-infantil':
      art = (
        <>
          {tooth(66, 92, 2.4)}
          {tooth(236, 186, 1.35)}
          <path d="M268 160c6-14 24-12 24 2 0 10-14 18-24 26-10-8-24-16-24-26 0-14 18-16 24-2Z" fill="#e8798a" opacity={0.75} />
          {sparkle(320, 110, 11)}
          {sparkle(96, 312, 8)}
        </>
      )
      break
    case 'prevencao-e-saude-bucal':
      art = (
        <>
          <g transform="rotate(-32 200 200)">
            <rect x="70" y="190" width="200" height="22" rx="11" fill={`url(#${metal})`} />
            <rect x="262" y="176" width="78" height="40" rx="12" fill={`url(#${porcelana})`} stroke={`url(#${champ})`} strokeWidth={2} />
            {Array.from({ length: 7 }, (_, i) => (
              <path key={i} d={`M${270 + i * 10} 176v-26`} stroke="#f8f3ed" strokeWidth={4} strokeLinecap="round" />
            ))}
          </g>
          <path
            d="M120 92l52-20 52 20v42c0 40-28 66-52 76-24-10-52-36-52-76Z"
            fill="rgb(214 181 130 / 0.08)"
            stroke={`url(#${champ})`}
            strokeWidth={2.4}
          />
          <path d="M150 130l16 16 30-32" stroke="#d6b582" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          {sparkle(320, 300, 12)}
        </>
      )
      break
    default:
      art = implant(72, 40, 4)
  }

  return (
    <svg viewBox="0 0 400 400" className={cn('h-auto w-full', className)} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={champ} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f4e4c4" />
          <stop offset="0.45" stopColor="#d6b582" />
          <stop offset="1" stopColor="#a8864f" />
        </linearGradient>
        <radialGradient id={porcelana} cx="0.38" cy="0.3" r="0.85">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#f8f3ed" />
          <stop offset="0.85" stopColor="#e2d6cc" />
          <stop offset="1" stopColor="#c9b8ad" />
        </radialGradient>
        <linearGradient id={metal} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8a6a3a" />
          <stop offset="0.3" stopColor="#ead3aa" />
          <stop offset="0.55" stopColor="#d6b582" />
          <stop offset="1" stopColor="#7d5d2e" />
        </linearGradient>
        <radialGradient id={glow}>
          <stop offset="0" stopColor="#d6b582" stopOpacity={0.28} />
          <stop offset="1" stopColor="#d6b582" stopOpacity={0} />
        </radialGradient>
      </defs>
      {art}
    </svg>
  )
}
