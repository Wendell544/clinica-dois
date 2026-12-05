import { cn } from '@/lib/utils'

/**
 * Nome da clínica em tipografia (Playfair Display), com o ponto em rubi (fundo escuro) ou
 * vinho (fundo claro) — enquanto o arquivo original do logo não chega. Quando chegar,
 * troque só este componente.
 */
export function Wordmark({ className, tone = 'light' }: { className?: string; tone?: 'light' | 'dark' }) {
  return (
    <span className={cn('font-display font-medium leading-none tracking-[-0.012em]', className)}>
      Sorrir<span className={tone === 'light' ? 'text-rubi' : 'text-vinho'}>.</span>com
    </span>
  )
}

type LogoProps = {
  className?: string
  /** "light" para fundos escuros (site, painel) · "dark" para fundos claros (impressão) */
  tone?: 'light' | 'dark'
  showTagline?: boolean
  size?: 'sm' | 'md' | 'lg'
}

const sizes = {
  sm: { word: 'text-[1.5rem]', tag: 'text-[0.5rem] tracking-[0.34em]' },
  md: { word: 'text-[1.85rem]', tag: 'text-[0.55rem] tracking-[0.36em]' },
  lg: { word: 'text-[2.9rem]', tag: 'text-[0.74rem] tracking-[0.42em]' },
}

/** Logotipo Sorrir.com — nome + "Odontologia" embaixo. */
export function Logo({ className, tone = 'light', showTagline = true, size = 'md' }: LogoProps) {
  const s = sizes[size]
  return (
    <span className={cn('inline-flex flex-col leading-none', className)}>
      <Wordmark tone={tone} className={cn(s.word, tone === 'light' ? 'text-porcelana' : 'text-[#252429]')} />
      {showTagline && (
        <span className={cn('mt-1.5 font-sans font-semibold uppercase', s.tag, tone === 'light' ? 'text-champ/90' : 'text-[#7d5d2e]')}>
          Odontologia
        </span>
      )}
    </span>
  )
}
