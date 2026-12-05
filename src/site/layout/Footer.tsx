import { useRef } from 'react'
import { gsap, useGSAP, prefersReducedMotion } from '@/site/motion/gsap'
import { SiteLink } from '@/site/motion/PageTransition'
import { Brand, NAV } from '@/site/layout/Header'
import { Button } from '@/site/ui/Button'
import { WhatsAppIcon, InstagramIcon } from '@/components/brand/icons'
import { CLINIC, MAP_DIRECTIONS_URL, PREENCHER, hasWhatsApp, orFill, technicalDirectorLine } from '@/lib/clinic'
import { hoursSummary } from '@/lib/schedule'
import { clinicWhatsAppUrl } from '@/lib/whatsapp'
import { useSchedule } from '@/hooks/useSchedule'

const YEAR = new Date().getFullYear()
const WORD = 'Sorrir.com'

/**
 * Rodapé: chamada final (as partículas da cena formam um coração), contatos, horários, o
 * responsável técnico (CFO) e o nome gigante "Sorrir.com", que sobe conforme a página chega
 * ao fim (scrub — só transform). Logo acima do nome, a coroa de cristal se remonta.
 */
export function Footer() {
  const ref = useRef<HTMLElement>(null)
  const schedule = useSchedule()

  useGSAP(
    () => {
      if (prefersReducedMotion()) return
      gsap.fromTo(
        '[data-wordmark] span',
        { yPercent: 70 },
        {
          yPercent: 0,
          ease: 'none',
          stagger: 0.04,
          scrollTrigger: { trigger: '[data-wordmark]', start: 'top bottom', end: 'bottom bottom', scrub: 0.5 },
        },
      )
    },
    { scope: ref },
  )

  return (
    <footer ref={ref} className="site-footer relative overflow-hidden bg-noite-950 text-porcelana">
      <div data-scene="heart" className="site-container grid gap-14 pt-24 sm:pt-32 lg:grid-cols-[1.3fr_1fr]">
        <div className="relative">
          <p className="label-caps text-champ">
            {CLINIC.name} · {CLINIC.cityState}
          </p>
          <p className="mt-6 max-w-xl font-display text-[clamp(2.3rem,5.2vw,4.4rem)] leading-[1] tracking-[-0.02em]">
            Um tratamento melhor começa por uma <em className="text-champ">decisão melhor.</em>
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button to="/agendar" size="lg" magnetic>
              Agendar avaliação
            </Button>
            <Button href={clinicWhatsAppUrl()} variant="outline" size="lg" icon={<WhatsAppIcon className="size-4" />} magnetic>
              WhatsApp
            </Button>
          </div>
          {/* espaço do coração de partículas (só a cena 3D usa: mede e desenha aqui) */}
          <span aria-hidden data-scene-anchor="heart" className="footer-heart" />
        </div>

        <div className="grid grid-cols-[0.75fr_1.25fr] gap-x-6 gap-y-10 text-sm sm:grid-cols-3 sm:gap-10 lg:grid-cols-2 xl:grid-cols-3">
          <div>
            <p className="label-caps text-[0.62rem] text-porcelana/55">Navegue</p>
            <ul className="mt-5 grid gap-3">
              {NAV.map((item) => (
                <li key={item.to}>
                  <SiteLink to={item.to} className="link-u text-porcelana/80 hover:text-porcelana">
                    {item.label}
                  </SiteLink>
                </li>
              ))}
              <li>
                <SiteLink to="/agendar" className="link-u text-porcelana/80 hover:text-porcelana">
                  Agendar
                </SiteLink>
              </li>
            </ul>
          </div>
          <div>
            <p className="label-caps text-[0.62rem] text-porcelana/55">Contato</p>
            <ul className="mt-5 grid gap-3 text-porcelana/80">
              <li>
                <a href={clinicWhatsAppUrl()} target="_blank" rel="noopener noreferrer" className="link-u inline-flex items-center gap-2 hover:text-porcelana">
                  <WhatsAppIcon className="size-3.5 shrink-0 text-champ" />
                  {hasWhatsApp() ? CLINIC.whatsappDisplay : `WhatsApp ${PREENCHER}`}
                </a>
              </li>
              <li>
                <a href={CLINIC.instagramUrl} target="_blank" rel="noopener noreferrer" className="link-u inline-flex items-center gap-2 hover:text-porcelana">
                  <InstagramIcon className="size-3.5 shrink-0 text-champ" />@{CLINIC.instagramHandle}
                </a>
              </li>
              <li>
                <a href={MAP_DIRECTIONS_URL} target="_blank" rel="noopener noreferrer" className="link-u hover:text-porcelana">
                  {CLINIC.address}
                  <br />
                  {CLINIC.cityState}
                </a>
              </li>
            </ul>
          </div>
          <div className="col-span-2 sm:col-span-1 lg:col-span-2 xl:col-span-1">
            <p className="label-caps text-[0.62rem] text-porcelana/55">Horários</p>
            <ul className="mt-5 grid gap-3 text-porcelana/80" aria-live="polite">
              {!schedule ? (
                <li className="text-porcelana/50">Carregando…</li>
              ) : !schedule.hoursConfirmed ? (
                <li>{PREENCHER}</li>
              ) : (
                hoursSummary(schedule).map((h) => (
                  <li key={h.label} className="flex justify-between gap-4 xl:block">
                    <span>{h.label}</span>
                    <span className="text-porcelana/60 xl:block">{h.value}</span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      </div>

      <div className="site-container mt-20 grid gap-4 border-t border-porcelana/10 py-6 text-xs text-porcelana/55 lg:grid-cols-[auto_1fr_auto] lg:items-center lg:gap-10">
        <Brand className="text-[1.45rem]" />
        <div className="grid gap-1 lg:text-center">
          <p>{technicalDirectorLine()}</p>
          <p>Inscrição da clínica no CRO-PB: {orFill(CLINIC.clinicRegistration)}</p>
        </div>
        <p>
          © {YEAR} {CLINIC.fullName} ·{' '}
          <SiteLink to="/privacidade" className="link-u hover:text-porcelana/80">
            Privacidade
          </SiteLink>{' '}
          ·{' '}
          <a href={`${import.meta.env.BASE_URL}admin`} className="link-u hover:text-porcelana/80">
            Área da equipe
          </a>
        </p>
      </div>

      {/* Palco do 3D ("contato final"): as partículas voltam e a coroa de cristal se remonta
          logo acima do nome. Só ganha altura com a cena ligada. */}
      <div aria-hidden className="footer-stage" data-scene="assemble" data-scene-anchor="footer" />

      <p data-wordmark aria-hidden className="footer-wordmark select-none overflow-hidden whitespace-nowrap text-center font-display leading-[0.8]">
        {Array.from(WORD).map((ch, i) => (
          <span key={i} className={ch === '.' ? 'inline-block text-rubi' : 'inline-block'}>
            {ch}
          </span>
        ))}
      </p>
    </footer>
  )
}
