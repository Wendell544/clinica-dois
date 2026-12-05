import type { ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { SiteLink } from '@/site/motion/PageTransition'
import { Magnetic } from '@/site/motion/Magnetic'
import { cn } from '@/lib/utils'

type Variant = 'vinho' | 'champ' | 'outline' | 'dark' | 'light'

type Props = {
  children: string
  /** Link interno (com transição de cortina) */
  to?: string
  /** Link externo (WhatsApp, Instagram…) — abre em nova aba */
  href?: string
  onClick?: () => void
  type?: 'button' | 'submit'
  disabled?: boolean
  variant?: Variant
  size?: 'md' | 'lg'
  icon?: ReactNode
  magnetic?: boolean
  className?: string
  'aria-label'?: string
}

/**
 * Botão do site: o texto rola para cima no hover, um preenchimento sobe por trás,
 * a seta gira e o botão "afunda" ao clicar (scale 0.97). Tudo em CSS com transform.
 */
export function Button({
  children,
  to,
  href,
  onClick,
  type = 'button',
  disabled,
  variant = 'vinho',
  size = 'md',
  icon,
  magnetic = false,
  className,
  ...rest
}: Props) {
  const classes = cn('btn', `btn--${variant}`, size === 'lg' && 'btn--lg', className)
  const inner = (
    <>
      <span aria-hidden className="btn__fill" />
      <span className="btn__label">
        <span>{children}</span>
        <span aria-hidden>{children}</span>
      </span>
      <span aria-hidden className="btn__icon">
        {icon ?? <ArrowUpRight className="size-[1.1em]" strokeWidth={2} />}
      </span>
    </>
  )

  const el = to ? (
    <SiteLink to={to} className={classes} aria-label={rest['aria-label']}>
      {inner}
    </SiteLink>
  ) : href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={classes} aria-label={rest['aria-label']}>
      {inner}
    </a>
  ) : (
    <button type={type} onClick={onClick} disabled={disabled} className={classes} aria-label={rest['aria-label']}>
      {inner}
    </button>
  )

  return magnetic ? <Magnetic strength={0.22}>{el}</Magnetic> : el
}
