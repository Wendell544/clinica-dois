import { useRef } from 'react'
import { gsap, useGSAP, prefersReducedMotion } from '@/site/motion/gsap'
import { Reveal, SplitReveal } from '@/site/motion/reveal'
import { Button } from '@/site/ui/Button'
import { Photo, hasPhoto } from '@/site/ui/Photo'
import { ImplantLine } from '@/components/brand/ImplantMark'
import { InstagramIcon } from '@/components/brand/icons'
import { CLINIC, PREENCHER } from '@/lib/clinic'

/**
 * Quem cuida de você: Dra. Márcia e Dr. Rodolfo. Retratos revelados por uma "cortina" (transform).
 * Sem foto (src/assets/photos/dra-marcia, dr-rodolfo), fica uma arte com a inicial.
 * O registro no CRO aparece ao lado de cada nome, como o CFO pede.
 */
export function Team({ cta = 'about' }: { cta?: 'about' | 'booking' }) {
  const ref = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      if (prefersReducedMotion()) return
      const scrollTrigger = { trigger: '[data-portraits]', start: 'top 78%', once: true }
      gsap.fromTo('[data-cover]', { scaleY: 1 }, { scaleY: 0, duration: 1.4, ease: 'expo.inOut', stagger: 0.15, scrollTrigger })
      gsap.fromTo('[data-portrait-inner]', { scale: 1.25 }, { scale: 1, duration: 1.8, ease: 'expo.out', stagger: 0.15, scrollTrigger })
    },
    { scope: ref },
  )

  return (
    <section ref={ref} data-scene="drift" className="relative overflow-hidden bg-noite-950 py-24 text-porcelana sm:py-36" aria-labelledby="equipe-titulo">
      <div className="site-container grid items-center gap-14 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20">
        <div>
          <Reveal y={16} className="flex items-center gap-4">
            <span aria-hidden className="h-px w-10 bg-champ" />
            <span className="label-caps text-champ">Quem cuida de você</span>
          </Reveal>
          <SplitReveal id="equipe-titulo" className="display-l mt-7">
            Dra. Márcia & <em className="text-champ">Dr. Rodolfo.</em>
          </SplitReveal>
          <Reveal y={20} className="mt-8 max-w-xl text-lg leading-relaxed text-porcelana/75">
            <p>
              A {CLINIC.name} é conduzida pela Dra. Márcia e pelo Dr. Rodolfo, no {CLINIC.neighborhood} de {CLINIC.cityState}. Da
              prevenção aos implantes, o atendimento começa sempre por uma avaliação e por uma conversa sobre as opções para o seu caso.
            </p>
          </Reveal>
          <Reveal y={24} className="mt-10 border-t border-porcelana/10 pt-8">
            <blockquote className="max-w-xl font-display text-[clamp(1.5rem,2.4vw,2.1rem)] italic leading-snug text-porcelana/90">
              “Prevenir é bem melhor que remediar.”
            </blockquote>
            <p className="label-caps mt-4 text-[0.62rem] text-champ">Frase da clínica · @{CLINIC.instagramHandle}</p>
          </Reveal>
          <Reveal y={20} stagger={0.08} className="mt-10 flex flex-wrap gap-3">
            {cta === 'about' ? (
              <Button to="/sobre" magnetic>
                Conheça a clínica
              </Button>
            ) : (
              <Button to="/agendar" magnetic>
                Agendar avaliação
              </Button>
            )}
            <Button href={CLINIC.instagramUrl} variant="outline" icon={<InstagramIcon className="size-4" />} magnetic>
              {`@${CLINIC.instagramHandle}`}
            </Button>
          </Reveal>
        </div>

        <div data-portraits className="grid grid-cols-2 gap-3 sm:gap-5 lg:order-first">
          {CLINIC.team.map((member, i) => (
            <figure key={member.name} className={i === 1 ? 'mt-10 sm:mt-16' : undefined}>
              <div data-tilt="4" className="relative aspect-[4/5] overflow-hidden rounded-[1.5rem] bg-noite-800 sm:rounded-[2rem]">
                <div data-portrait-inner className="absolute inset-0">
                  {hasPhoto(member.photo) ? (
                    <Photo
                      name={member.photo}
                      alt={`${member.fullName || member.name}, ${member.role.toLowerCase()} da ${CLINIC.name}`}
                      className="h-full w-full object-cover"
                      sizes="(min-width: 1024px) 28vw, 50vw"
                    />
                  ) : (
                    <div className="portrait-art flex h-full w-full flex-col items-center justify-center gap-4 text-center sm:gap-6">
                      <ImplantLine className="h-12 w-11 text-champ sm:h-16 sm:w-14" strokeWidth={1.4} />
                      <span className="font-display text-[clamp(4rem,11vw,8rem)] italic leading-none text-champ">{member.initial}</span>
                      <span className="label-caps px-3 text-[0.56rem] text-porcelana/55 sm:text-[0.62rem]">Foto em breve</span>
                    </div>
                  )}
                </div>
                <div data-cover aria-hidden className="absolute inset-0 origin-top bg-champ" />
              </div>
              <figcaption className="mt-4 sm:mt-5">
                <span className="block font-display text-[clamp(1.35rem,2.6vw,2rem)] leading-tight">{member.fullName || member.name}</span>
                <span className="mt-1 block text-sm text-porcelana/70">{member.role}</span>
                <span className="mt-1 block text-xs font-semibold tracking-wide text-champ">{member.cro || `CRO-PB ${PREENCHER}`}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}
