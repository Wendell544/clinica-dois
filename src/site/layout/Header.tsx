import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from '@/site/motion/gsap'
import { SiteLink } from '@/site/motion/PageTransition'
import { useSmoothScroll } from '@/site/motion/SmoothScroll'
import { Button } from '@/site/ui/Button'
import { DemoBadge } from '@/site/layout/DemoBadge'
import { Wordmark } from '@/components/brand/Logo'
import { WhatsAppIcon, InstagramIcon } from '@/components/brand/icons'
import { CLINIC, hasWhatsApp } from '@/lib/clinic'
import { clinicWhatsAppUrl } from '@/lib/whatsapp'
import { cn } from '@/lib/utils'

export const NAV = [
  { to: '/', label: 'Início' },
  { to: '/servicos', label: 'Serviços' },
  { to: '/sobre', label: 'Sobre' },
  { to: '/contato', label: 'Contato' },
] as const

/** Nome da clínica no cabeçalho e no rodapé */
export function Brand({ className }: { className?: string }) {
  return <Wordmark className={cn('text-[1.7rem] text-porcelana', className)} />
}

/**
 * Cabeçalho fixo: transparente no topo, sólido ao rolar, se esconde ao descer e
 * volta ao subir. Sem `backdrop-filter` (pesado no celular): fundo sólido translúcido.
 */
export function Header() {
  const { pathname } = useLocation()
  const ref = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(false)
  const closeMenu = useCallback(() => setOpen(false), [])
  const [lastPath, setLastPath] = useState(pathname)
  // Fecha o menu quando a página muda (ajuste durante a renderização, sem efeito extra)
  if (pathname !== lastPath) {
    setLastPath(pathname)
    setOpen(false)
  }

  useGSAP(
    () => {
      const header = ref.current!
      const quick = gsap.quickTo(header, 'yPercent', { duration: 0.6, ease: 'power3.out' })
      // só mexe no cabeçalho quando o estado muda (a rolagem chama isto a cada quadro)
      let target = 0
      const show = (to: number) => {
        if (to === target) return
        target = to
        quick(to)
      }
      let scrolled = ''
      const mark = (y: number) => {
        const next = y > 40 ? 'true' : 'false'
        if (next === scrolled) return
        scrolled = next
        header.dataset.scrolled = next
      }
      ScrollTrigger.create({
        start: 0,
        end: 'max',
        onUpdate(self) {
          const y = self.scroll()
          mark(y)
          if (prefersReducedMotion()) return
          show(self.direction === 1 && y > 320 ? -110 : 0)
        },
        // a página pode abrir já rolada (link com #âncora, voltar do navegador)
        onRefresh: (self) => mark(self.scroll()),
      })
      mark(window.scrollY)
    },
    { scope: ref },
  )

  return (
    <>
      <header ref={ref} className="site-header fixed inset-x-0 top-0 z-50" data-scrolled="false">
        <div className="site-container flex h-[4.75rem] items-center justify-between gap-6">
          <div className="flex min-w-0 items-center gap-3">
            <SiteLink to="/" aria-label="Sorrir.com — início" className="relative z-10 shrink-0">
              <Brand />
            </SiteLink>
            <DemoBadge />
          </div>

          <nav aria-label="Principal" className="hidden items-center gap-9 lg:flex">
            {NAV.map((item) => {
              const active = item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)
              return (
                <SiteLink
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={cn('nav-link text-[0.92rem] font-medium', active ? 'text-porcelana' : 'text-porcelana/70')}
                >
                  {item.label}
                </SiteLink>
              )
            })}
          </nav>

          <div className="flex items-center gap-3">
            <Button to="/agendar" className="hidden sm:inline-flex" magnetic>
              Agendar avaliação
            </Button>
            <button
              type="button"
              className="menu-toggle relative z-10 lg:hidden"
              aria-expanded={open}
              aria-controls="menu-celular"
              aria-label={open ? 'Fechar menu' : 'Abrir menu'}
              data-open={open}
              onClick={() => setOpen((v) => !v)}
            >
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>
      <MobileMenu open={open} onClose={closeMenu} pathname={pathname} />
    </>
  )
}

function MobileMenu({ open, onClose, pathname }: { open: boolean; onClose: () => void; pathname: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const scroll = useSmoothScroll()
  const tl = useRef<gsap.core.Timeline | null>(null)

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref)
      gsap.set(ref.current, { yPercent: -100, visibility: 'hidden' })
      gsap.set(q('[data-item]'), { yPercent: 120 })
      gsap.set(q('[data-foot]'), { opacity: 0, y: 16 })
      tl.current = gsap
        .timeline({ paused: true })
        .set(ref.current, { visibility: 'visible' })
        .to(ref.current, { yPercent: 0, duration: 0.85, ease: 'power4.inOut' })
        .to(q('[data-item]'), { yPercent: 0, duration: 1, stagger: 0.06, ease: 'expo.out' }, 0.45)
        .to(q('[data-foot]'), { opacity: 1, y: 0, duration: 0.7, stagger: 0.05, ease: 'power3.out' }, 0.6)
    },
    { scope: ref },
  )

  const wasOpen = useRef(false)
  useEffect(() => {
    const timeline = tl.current
    if (!timeline) return
    if (open) {
      wasOpen.current = true
      scroll.lock()
      timeline.timeScale(1).play()
      ref.current?.querySelector<HTMLElement>('a')?.focus({ preventScroll: true })
      const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
      window.addEventListener('keydown', onKey)
      return () => window.removeEventListener('keydown', onKey)
    }
    if (wasOpen.current) {
      wasOpen.current = false
      scroll.unlock()
      timeline.timeScale(1.6).reverse()
    }
  }, [open, onClose, scroll])

  return (
    <div
      ref={ref}
      id="menu-celular"
      className="fixed inset-0 z-40 flex flex-col bg-noite-950 pt-[4.75rem] lg:hidden"
      aria-hidden={!open}
      inert={!open}
    >
      <div aria-hidden className="menu-glow pointer-events-none absolute inset-0" />
      <nav aria-label="Menu" className="site-container relative flex flex-1 flex-col justify-center gap-1">
        {NAV.map((item, i) => {
          const active = item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)
          return (
            <div key={item.to} className="overflow-hidden">
              <SiteLink
                to={item.to}
                data-item
                onClick={onClose}
                className={cn(
                  'flex items-baseline gap-4 py-1.5 font-display text-[clamp(2.7rem,12vw,4.5rem)] leading-[1.05] transition-colors active:text-champ',
                  active ? 'text-champ' : 'text-porcelana',
                )}
              >
                <span className="label-caps w-7 text-[0.62rem] text-champ/80">0{i + 1}</span>
                {item.label}
              </SiteLink>
            </div>
          )
        })}
        <div className="mt-8 overflow-hidden">
          <div data-item>
            <Button to="/agendar" size="lg" className="w-full justify-between">
              Agendar avaliação
            </Button>
          </div>
        </div>
      </nav>
      <div className="site-container relative flex flex-wrap items-center justify-between gap-4 border-t border-porcelana/10 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <a data-foot href={clinicWhatsAppUrl()} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-porcelana/80">
          <WhatsAppIcon className="size-4 text-champ" />
          {hasWhatsApp() ? CLINIC.whatsappDisplay : 'WhatsApp'}
        </a>
        <a data-foot href={CLINIC.instagramUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-porcelana/80">
          <InstagramIcon className="size-4 text-champ" />@{CLINIC.instagramHandle}
        </a>
      </div>
    </div>
  )
}
