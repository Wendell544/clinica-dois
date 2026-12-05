import { cn } from '@/lib/utils'

/**
 * Coroa sobre implante em traço (a peça 3D do site, desenhada): usada na abertura enquanto
 * o 3D carrega, nos lugares sem 3D e como ícone. Um único <path> (dá para "desenhar" o traço).
 * viewBox 64 × 72.
 */
export const IMPLANT_PATH = [
  // coroa
  'M14 15C14 9 18.6 5.6 24 6.2c2.8.3 5 1.8 8 1.8s5.2-1.5 8-1.8C45.4 5.6 50 9 50 15c0 6.4-2.8 11.6-8.4 14H22.4C16.8 26.6 14 21.4 14 15Z',
  // conector (pilar)
  'M26.4 29l1 5.6h9.2l1-5.6',
  // corpo do implante
  'M25.2 34.6h13.6l-1.5 29c-.2 3.2-2.4 5.4-5.3 5.4s-5.1-2.2-5.3-5.4Z',
  // roscas
  'M25.5 40.2l13-2',
  'M25.8 45.6l12.4-2',
  'M26.1 51l11.8-2',
  'M26.4 56.4l11.2-2',
  'M26.7 61.8l10.6-2',
].join('')

export function ImplantLine({ className, strokeWidth = 2 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 64 72" className={cn('shrink-0', className)} fill="none" aria-hidden="true">
      <path d={IMPLANT_PATH} stroke="currentColor" strokeWidth={strokeWidth} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

/**
 * A peça em versão ilustrada (sem 3D): coroa perolada com brilho rubi por dentro sobre o
 * implante champanhe com roscas.
 */
export function ImplantArt({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 64 72"
      className={cn('shrink-0', className)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      fill="none"
    >
      {title && <title>{title}</title>}
      <defs>
        <radialGradient id="ia-crown" cx="0.4" cy="0.32" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#f8f3ed" />
          <stop offset="0.82" stopColor="#e3d6cf" />
          <stop offset="1" stopColor="#c9b5ae" />
        </radialGradient>
        <radialGradient id="ia-core" cx="0.5" cy="0.55" r="0.5">
          <stop offset="0" stopColor="#e8798a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#e8798a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ia-metal" x1="25" y1="0" x2="39" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8a6a3a" />
          <stop offset="0.3" stopColor="#ead3aa" />
          <stop offset="0.55" stopColor="#d6b582" />
          <stop offset="1" stopColor="#7d5d2e" />
        </linearGradient>
      </defs>
      <path d="M26.4 29l1 5.6h9.2l1-5.6Z" fill="url(#ia-metal)" />
      <path d="M25.2 34.6h13.6l-1.5 29c-.2 3.2-2.4 5.4-5.3 5.4s-5.1-2.2-5.3-5.4Z" fill="url(#ia-metal)" />
      <path
        d="M25.5 40.2l13-2M25.8 45.6l12.4-2M26.1 51l11.8-2M26.4 56.4l11.2-2M26.7 61.8l10.6-2"
        stroke="#5c4422"
        strokeOpacity="0.55"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M14 15C14 9 18.6 5.6 24 6.2c2.8.3 5 1.8 8 1.8s5.2-1.5 8-1.8C45.4 5.6 50 9 50 15c0 6.4-2.8 11.6-8.4 14H22.4C16.8 26.6 14 21.4 14 15Z"
        fill="url(#ia-crown)"
        stroke="#d6b582"
        strokeWidth="0.8"
      />
      <ellipse cx="32" cy="18" rx="12" ry="8" fill="url(#ia-core)" />
      <path d="M19.5 11.5c-2.2 1.6-3 4-2.6 6.8" stroke="#fff" strokeOpacity="0.9" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
