import { Counter, Reveal, ScrubText } from '@/site/motion/reveal'
import { SERVICES } from '@/data/services'
import { CLINIC } from '@/lib/clinic'

const TEXT =
  'Aqui, um novo ciclo se *inicia.* Cada plano começa por uma conversa sem pressa: entender o que incomoda você, explicar as opções e cuidar de cada etapa — para o seu sorriso *voltar a ser seu.*'

/** Manifesto em fundo porcelana: o texto "acende" palavra por palavra conforme a rolagem. */
export function Manifesto() {
  return (
    <section data-scene-cover className="relative z-10 -mt-8 rounded-t-[2.25rem] bg-porcelana text-carvao sm:-mt-10 sm:rounded-t-[3rem]" aria-label="Nosso jeito de cuidar">
      <div className="site-container py-24 sm:py-36">
        <Reveal y={16} className="flex items-center gap-4">
          <span aria-hidden className="h-px w-10 bg-[var(--champ-ink)]" />
          <span className="label-caps text-[var(--champ-ink)]">Nosso jeito de cuidar</span>
        </Reveal>

        <ScrubText text={TEXT} className="display-m mt-10 max-w-[23ch] text-[clamp(2rem,5vw,4.8rem)] leading-[1.06] sm:mt-14" />

        <Reveal y={20} className="mt-12 flex items-center gap-4 sm:mt-16">
          <span aria-hidden className="flex -space-x-3">
            {CLINIC.team.map((m) => (
              <span key={m.name} className="grid size-12 place-items-center rounded-full bg-vinho font-display text-lg italic text-porcelana ring-2 ring-porcelana">
                {m.initial}
              </span>
            ))}
          </span>
          <span>
            <span className="block font-semibold">Dra. Márcia & Dr. Rodolfo</span>
            <span className="block text-sm text-carvao/70">
              {CLINIC.fullName} · {CLINIC.cityState}
            </span>
          </span>
        </Reveal>

        <Reveal stagger={0.1} y={30} className="mt-20 grid gap-10 border-t border-carvao/10 pt-12 sm:mt-28 sm:grid-cols-3">
          <div>
            <Counter value={Math.floor(CLINIC.stats.smiles / 1000)} prefix="+" suffix=" mil" className="font-display text-[clamp(3.4rem,7vw,6rem)] leading-none text-vinho" />
            <p className="mt-3 max-w-[16rem] text-sm text-carvao/75">sorrisos transformados — número informado pela clínica no perfil @{CLINIC.instagramHandle}</p>
          </div>
          <div>
            <Counter value={SERVICES.length} className="font-display text-[clamp(3.4rem,7vw,6rem)] leading-none text-vinho" />
            <p className="mt-3 max-w-[16rem] text-sm text-carvao/75">serviços, da prevenção e da odontologia infantil aos implantes</p>
          </div>
          <div>
            <Counter value={CLINIC.team.length} className="font-display text-[clamp(3.4rem,7vw,6rem)] leading-none text-vinho" />
            <p className="mt-3 max-w-[16rem] text-sm text-carvao/75">dentistas à frente da clínica: a Dra. Márcia e o Dr. Rodolfo</p>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
