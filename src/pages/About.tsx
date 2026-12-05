import { Reveal, ScrubText, SplitReveal } from '@/site/motion/reveal'
import { PageIntro } from '@/site/ui/PageIntro'
import { Team } from '@/site/home/Team'
import { Button } from '@/site/ui/Button'
import { Photo, hasPhoto } from '@/site/ui/Photo'
import { useSeo } from '@/hooks/useSeo'
import { CLINIC, MAP_DIRECTIONS_URL, fullAddress } from '@/lib/clinic'

/** Princípios — a partir de frases que a própria clínica publica no Instagram */
const VALUES = [
  {
    title: 'Prevenir é bem melhor que remediar',
    text: 'Revisões e cuidados em dia evitam tratamentos maiores. A prevenção faz parte de cada plano, em todas as idades.',
  },
  {
    title: 'Uma decisão melhor',
    text: 'Um tratamento melhor começa por uma decisão melhor: você entende as opções e cada etapa antes de começar — e decide com tranquilidade.',
  },
  {
    title: 'Um novo ciclo',
    text: 'Cada tratamento é acompanhado de perto, da avaliação às revisões. Quando um ciclo termina, o cuidado continua.',
  },
]

const CLINIC_PHOTOS = ['clinica-1', 'clinica-2', 'clinica-3'].filter(hasPhoto)

export default function About() {
  useSeo('/sobre')
  return (
    <div data-page="/sobre">
      <PageIntro
        label="Sobre"
        title={
          <>
            Aqui, um novo ciclo se <em className="text-champ">inicia.</em>
          </>
        }
        description={`A ${CLINIC.name} é uma clínica odontológica no ${CLINIC.neighborhood} de ${CLINIC.cityState}. Implantes e reabilitação oral estão no centro do trabalho — sem deixar de lado a prevenção e o cuidado de toda a família.`}
      />

      <Team cta="booking" />

      <section data-scene-cover className="bg-porcelana py-24 text-carvao sm:py-36" aria-labelledby="valores-titulo">
        <div className="site-container">
          <Reveal y={16} className="flex items-center gap-4">
            <span aria-hidden className="h-px w-10 bg-[var(--champ-ink)]" />
            <span className="label-caps text-[var(--champ-ink)]">O que nos guia</span>
          </Reveal>
          <SplitReveal id="valores-titulo" className="display-l mt-7 max-w-4xl">
            Três ideias em <em className="text-vinho">cada atendimento.</em>
          </SplitReveal>
          <Reveal stagger={0.1} y={40} className="mt-16 grid gap-5 lg:grid-cols-3">
            {VALUES.map((v, i) => (
              <article key={v.title} data-tilt="7" className="value-card relative flex min-h-[18rem] flex-col overflow-hidden rounded-[1.75rem] bg-carvao/[0.04] p-8 sm:p-10">
                <span className="font-display text-6xl leading-none text-vinho">0{i + 1}</span>
                <h3 className="mt-auto pt-10 font-display text-3xl">{v.title}</h3>
                <p className="mt-3 leading-relaxed text-carvao/75">{v.text}</p>
              </article>
            ))}
          </Reveal>
        </div>
      </section>

      {CLINIC_PHOTOS.length > 0 && (
        <section data-scene="drift" className="bg-noite-900 py-24 text-porcelana sm:py-36" aria-labelledby="clinica-titulo">
          <div className="site-container">
            <SplitReveal id="clinica-titulo" className="display-l">
              Um espaço pensado para o seu <em className="text-champ">conforto.</em>
            </SplitReveal>
            <Reveal stagger={0.1} y={50} className="mt-14 grid gap-5 sm:grid-cols-3">
              {CLINIC_PHOTOS.map((name) => (
                <div key={name} data-tilt="6" className="relative aspect-[4/5] overflow-hidden rounded-[1.5rem] bg-noite-800">
                  <div data-parallax="0.08" className="h-full w-full scale-[1.18]">
                    <Photo name={name} alt={`Estrutura da clínica ${CLINIC.name}`} className="h-full w-full object-cover" sizes="(min-width: 640px) 33vw, 100vw" />
                  </div>
                </div>
              ))}
            </Reveal>
          </div>
        </section>
      )}

      <section data-scene="orbit" className="bg-noite-950 py-24 text-porcelana sm:py-36" aria-label="Nosso compromisso">
        <div className="site-container">
          <ScrubText
            text="Ouvir com atenção, explicar com clareza e cuidar de cada *etapa* — para você voltar a sorrir com *tranquilidade.*"
            className="display-m max-w-[20ch] text-[clamp(2.1rem,5.2vw,5rem)] leading-[1.04]"
          />
          <Reveal y={20} className="mt-14 flex flex-col gap-6 border-t border-porcelana/10 pt-10 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="label-caps text-[0.62rem] text-champ">Onde estamos</p>
              <p className="mt-3 max-w-md text-lg text-porcelana/80">{fullAddress()}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button href={MAP_DIRECTIONS_URL} variant="outline" magnetic>
                Como chegar
              </Button>
              <Button to="/contato" variant="champ" magnetic>
                Contato e horários
              </Button>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  )
}
