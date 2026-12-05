import { useId } from 'react'
import { cn } from '@/lib/utils'

/**
 * Ilustração da reabilitação com implantes (versão sem 3D da seção "Reabilitação").
 *
 * Corte lateral de uma arcada: osso, gengiva, raízes e 7 dentes — dois deles ausentes.
 * O desenho em si é o estado FINAL (implantes e coroas no lugar); quem anima
 * (src/site/home/Rehab.tsx) aplica o estado inicial e conduz pela rolagem:
 * leitura (varredura) → implantes descem até o osso → coroas encaixam → brilho.
 *
 * Grupos animados: [data-scan] [data-mark] [data-implant] [data-thread] [data-abut]
 * [data-crown] [data-gloss] [data-sweep] [data-spark].
 */

/** Linha da gengiva (onde a coroa encontra a gengiva) */
const G = 200
const CENTERS = [112, 208, 304, 400, 496, 592, 688]
/** Posições sem dente no início (recebem implante + coroa) */
export const GAPS = [2, 4]

const HW = 40
const H = 100
const CROWN = `M${-HW + 2} -2C${-HW - 4} -34 ${-HW - 4} -72 ${-HW + 6} ${-(H - 8)}Q${-HW + 14} ${-(H + 4)} ${-HW * 0.42} ${-(H - 2)}Q-8 ${-(H - 8)} 0 ${-(H - 4)}Q8 ${-(H - 8)} ${HW * 0.42} ${-(H - 2)}Q${HW - 14} ${-(H + 4)} ${HW - 6} ${-(H - 8)}C${HW + 4} -72 ${HW + 4} -34 ${HW - 2} -2Q0 8 ${-HW + 2} -2Z`
const ROOT = 'M-32 -4C-30 36 -26 84 -16 110Q-10 120 -5 108Q-2 80 0 66Q2 80 5 108Q10 120 16 110C26 84 30 36 32 -4Z'
const IMPLANT = 'M-16 6L16 6L14 92Q12 104 0 110Q-12 104 -14 92Z'
const ABUTMENT = 'M-10 7L-8 -24Q0 -28 8 -24L10 7Z'
const THREADS = Array.from({ length: 16 }, (_, i) => 2 + i * 9)

function gumPath() {
  let d = `M40 ${G - 6}L64 ${G - 10}`
  for (const cx of CENTERS) d += `Q${cx} ${G + 10} ${cx + 48} ${G - 10}`
  return `${d}L760 ${G - 6}L760 ${G + 30}Q400 ${G + 42} 40 ${G + 30}Z`
}
function gumEdge() {
  let d = `M40 ${G - 6}L64 ${G - 10}`
  for (const cx of CENTERS) d += `Q${cx} ${G + 10} ${cx + 48} ${G - 10}`
  return `${d}L760 ${G - 6}`
}

const star = (x: number, y: number, r: number) =>
  `M${x} ${y - r}c${r * 0.08} ${r * 0.62} ${r * 0.38} ${r * 0.92} ${r} ${r}c-${r * 0.62} ${r * 0.08}-${r * 0.92} ${r * 0.38}-${r} ${r}c-${r * 0.08}-${r * 0.62}-${r * 0.38}-${r * 0.92}-${r}-${r}c${r * 0.62}-${r * 0.08} ${r * 0.92}-${r * 0.38} ${r}-${r}Z`

export function RehabMorph({ className }: { className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const id = (name: string) => `${name}-${uid}`
  const url = (name: string) => `url(#${id(name)})`

  return (
    <svg
      viewBox="0 0 800 340"
      className={cn('h-auto w-full overflow-visible', className)}
      role="img"
      aria-label="Ilustração: implantes e coroas preenchem os espaços dos dentes ausentes"
    >
      <defs>
        <linearGradient id={id('enamel')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFDF8" />
          <stop offset="0.6" stopColor="#F6EFE4" />
          <stop offset="1" stopColor="#E6DACA" />
        </linearGradient>
        <linearGradient id={id('root')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F3E9DA" stopOpacity="0.6" />
          <stop offset="1" stopColor="#D6B582" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id={id('metal')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6E5128" />
          <stop offset="0.35" stopColor="#EAD3AA" />
          <stop offset="0.6" stopColor="#B89660" />
          <stop offset="1" stopColor="#5E4422" />
        </linearGradient>
        <linearGradient id={id('gum')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#A63A50" />
          <stop offset="1" stopColor="#5A1220" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id={id('bone')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D6B582" stopOpacity="0.17" />
          <stop offset="1" stopColor="#D6B582" stopOpacity="0.03" />
        </linearGradient>
        <pattern id={id('trab')} width="22" height="18" patternUnits="userSpaceOnUse">
          <circle cx="5" cy="5" r="1.6" fill="#D6B582" fillOpacity="0.16" />
          <circle cx="16" cy="13" r="2.2" fill="#D6B582" fillOpacity="0.1" />
        </pattern>
        <radialGradient id={id('gloss')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('scan')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#E8798A" stopOpacity="0" />
          <stop offset="0.5" stopColor="#E8798A" stopOpacity="0.5" />
          <stop offset="1" stopColor="#E8798A" stopOpacity="0" />
        </linearGradient>
        <clipPath id={id('thread-clip')}>
          <path d={IMPLANT} />
        </clipPath>
        <clipPath id={id('crowns')}>
          {CENTERS.map((cx) => (
            <path key={cx} d={CROWN} transform={`translate(${cx} ${G})`} />
          ))}
        </clipPath>
      </defs>

      {/* osso (corte) */}
      <rect x="48" y={G + 14} width="704" height="118" rx="28" fill={url('bone')} stroke="#D6B582" strokeOpacity="0.18" />
      <rect x="48" y={G + 14} width="704" height="118" rx="28" fill={url('trab')} />

      {/* raízes dos dentes naturais */}
      {CENTERS.map((cx, i) =>
        GAPS.includes(i) ? null : (
          <path key={cx} d={ROOT} transform={`translate(${cx} ${G})`} fill={url('root')} stroke="#D6B582" strokeOpacity="0.3" />
        ),
      )}

      {/* implantes (descem até o osso) */}
      {GAPS.map((i) => (
        <g key={i} transform={`translate(${CENTERS[i]} ${G})`}>
          <g data-implant>
            <path d={IMPLANT} fill={url('metal')} />
            <g clipPath={url('thread-clip')}>
              <g data-thread>
                {THREADS.map((y) => (
                  <path key={y} d={`M-20 ${y}L20 ${y + 6}`} stroke="#4A3418" strokeOpacity="0.75" strokeWidth="2.4" />
                ))}
              </g>
            </g>
            <path d="M-16 6L16 6L15.6 13L-15.6 13Z" fill="#F3E3C4" fillOpacity="0.55" />
            <path data-abut d={ABUTMENT} fill={url('metal')} />
          </g>
        </g>
      ))}

      {/* gengiva */}
      <path d={gumPath()} fill={url('gum')} fillOpacity="0.92" />
      <path d={gumEdge()} fill="none" stroke="#E8798A" strokeOpacity="0.55" strokeWidth="1.5" />

      {/* coroas: naturais e sobre os implantes */}
      {CENTERS.map((cx, i) => {
        const crown = (
          <>
            <path d={CROWN} fill={url('enamel')} stroke="#3C301E" strokeOpacity="0.28" strokeWidth="1.5" />
            <ellipse data-gloss cx={-13} cy={-62} rx={8} ry={18} fill={url('gloss')} opacity="0" />
          </>
        )
        return (
          <g key={cx} transform={`translate(${cx} ${G})`}>
            {GAPS.includes(i) ? <g data-crown>{crown}</g> : crown}
          </g>
        )
      })}

      {/* brilho final percorrendo só as coroas */}
      <g clipPath={url('crowns')}>
        <rect data-sweep x="-160" y="60" width="90" height="170" fill={url('gloss')} opacity="0" transform="skewX(-18)" />
      </g>

      {/* marcações da avaliação (onde faltam dentes) */}
      {GAPS.map((i) => (
        <g key={i} data-mark opacity="0" transform={`translate(${CENTERS[i]} ${G})`} fill="none" stroke="#E8798A" strokeWidth="1.6" strokeDasharray="5 6">
          <path d={CROWN} />
          <path d={IMPLANT} />
        </g>
      ))}

      {/* leitura (varredura da avaliação) */}
      <g data-scan opacity="0">
        <rect x="-36" y="40" width="72" height="296" fill={url('scan')} />
        <line x1="0" y1="40" x2="0" y2="336" stroke="#E8798A" strokeOpacity="0.8" strokeWidth="1.2" />
      </g>

      {[
        [304, 74, 11],
        [496, 66, 13],
        [650, 98, 7],
      ].map(([x, y, r], i) => (
        <path key={i} data-spark d={star(x, y, r)} fill="#EAD3AA" opacity="0" />
      ))}
    </svg>
  )
}
