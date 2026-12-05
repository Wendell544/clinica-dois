import { useRef } from 'react'
import { useLocation } from 'react-router'
import { gsap, ScrollTrigger, useGSAP } from '@/site/motion/gsap'
import { WhatsAppIcon } from '@/components/brand/icons'
import { clinicWhatsAppUrl } from '@/lib/whatsapp'

/** Botão flutuante do WhatsApp: aparece depois que a pessoa começa a rolar. */
export function WhatsAppFloat() {
  const { pathname } = useLocation()
  const ref = useRef<HTMLAnchorElement>(null)

  useGSAP(
    () => {
      const el = ref.current!
      gsap.set(el, { scale: 0, autoAlpha: 0 })
      const show = (visible: boolean) =>
        gsap.to(el, { scale: visible ? 1 : 0, autoAlpha: visible ? 1 : 0, duration: 0.6, ease: visible ? 'back.out(1.8)' : 'power3.in', overwrite: true })
      ScrollTrigger.create({ start: () => window.innerHeight * 0.6, end: 'max', onToggle: (self) => show(self.isActive) })
    },
    { scope: ref, dependencies: [pathname], revertOnUpdate: true },
  )

  return (
    <a
      ref={ref}
      href={clinicWhatsAppUrl()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Conversar no WhatsApp"
      data-cursor="WhatsApp"
      className={`wa-float fixed bottom-[max(1.1rem,env(safe-area-inset-bottom))] right-4 z-40 grid size-14 place-items-center rounded-full bg-vinho text-porcelana ring-1 ring-rubi/40 sm:right-6 ${
        pathname === '/agendar' ? 'max-sm:hidden' : ''
      }`}
    >
      <WhatsAppIcon className="size-6" />
    </a>
  )
}
