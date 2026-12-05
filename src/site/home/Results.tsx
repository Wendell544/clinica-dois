import { useState } from 'react'
import { Reveal, SplitReveal } from '@/site/motion/reveal'
import { Photo, hasPhoto } from '@/site/ui/Photo'

/** Casos com as DUAS fotos (antes e depois) em src/assets/photos — veja o LEIA-ME.md da pasta. */
const CASES = Array.from({ length: 6 }, (_, i) => i + 1).filter((n) => hasPhoto(`caso-${n}-antes`) && hasPhoto(`caso-${n}-depois`))

/**
 * Antes e depois — SÓ aparece quando a clínica coloca fotos com autorização por escrito do
 * paciente (Resolução CFO 196/2019 e LGPD). Sem fotos, a seção não existe na página.
 */
export function Results() {
  if (CASES.length === 0) return null
  return (
    <section data-scene="calm" className="relative bg-noite-950 py-24 text-porcelana sm:py-36" aria-labelledby="resultados-titulo">
      <div className="site-container">
        <Reveal y={16} className="flex items-center gap-4">
          <span aria-hidden className="h-px w-10 bg-champ" />
          <span className="label-caps text-champ">Antes e depois</span>
        </Reveal>
        <SplitReveal id="resultados-titulo" className="display-l mt-7 max-w-3xl">
          Sorrisos que já <em className="text-champ">passaram por aqui.</em>
        </SplitReveal>
        <div className="mt-14 grid gap-8 md:grid-cols-2">
          {CASES.map((n) => (
            <Compare key={n} n={n} />
          ))}
        </div>
        <p className="mt-10 max-w-2xl text-sm leading-relaxed text-porcelana/60">
          Fotos publicadas com autorização por escrito dos pacientes. Cada caso é único: o resultado depende da avaliação e do
          tratamento indicado para você.
        </p>
      </div>
    </section>
  )
}

/** Comparador: arraste (ou use as setas do teclado) para revelar o antes e o depois. */
function Compare({ n }: { n: number }) {
  const [pos, setPos] = useState(50)
  return (
    <figure>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[1.5rem] bg-noite-800 sm:rounded-[2rem]">
        <Photo name={`caso-${n}-depois`} alt={`Caso ${n}, depois do tratamento`} className="absolute inset-0 h-full w-full object-cover" sizes="(min-width: 768px) 45vw, 100vw" />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          <Photo name={`caso-${n}-antes`} alt={`Caso ${n}, antes do tratamento`} className="h-full w-full object-cover" sizes="(min-width: 768px) 45vw, 100vw" />
        </div>
        <span aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-champ shadow-[0_0_12px_rgb(214_181_130/0.8)]" style={{ left: `${pos}%` }}>
          <span className="absolute left-1/2 top-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-champ bg-noite-950/80 text-champ backdrop-blur">
            ‹ ›
          </span>
        </span>
        <span className="label-caps pointer-events-none absolute left-4 top-4 rounded-full bg-noite-950/70 px-3 py-1 text-[0.6rem] text-porcelana">Antes</span>
        <span className="label-caps pointer-events-none absolute right-4 top-4 rounded-full bg-noite-950/70 px-3 py-1 text-[0.6rem] text-porcelana">Depois</span>
        <input
          type="range"
          min={0}
          max={100}
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          aria-label={`Comparar antes e depois do caso ${n}`}
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
    </figure>
  )
}
