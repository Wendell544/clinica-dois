import { useState } from 'react'
import { Reveal, SplitReveal } from '@/site/motion/reveal'
import { FAQ } from '@/data/faq'
import { cn } from '@/lib/utils'

/** Perguntas frequentes: acordeão (abre suave; um de cada vez). */
export function Faq({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const [open, setOpen] = useState<number | null>(0)
  const light = tone === 'light'

  return (
    <section
      data-scene={light ? undefined : 'drift'}
      data-scene-cover={light ? '' : undefined}
      className={cn('py-24 sm:py-36', light ? 'bg-porcelana text-noite-900' : 'bg-noite-900 text-porcelana')}
      aria-labelledby="faq-titulo"
    >
      <div className="site-container grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div>
          <Reveal y={16} className="flex items-center gap-4">
            <span aria-hidden className={cn('h-px w-10', light ? 'bg-[var(--champ-ink)]' : 'bg-champ')} />
            <span className={cn('label-caps', light ? 'text-[var(--champ-ink)]' : 'text-champ')}>Dúvidas</span>
          </Reveal>
          <SplitReveal id="faq-titulo" className="display-l mt-7">
            Perguntas <em className={light ? 'text-[var(--champ-ink)]' : 'text-champ'}>frequentes.</em>
          </SplitReveal>
        </div>
        <Reveal stagger={0.06} y={24} className={cn('border-t', light ? 'border-noite-900/12' : 'border-porcelana/12')}>
          {FAQ.map((item, i) => {
            const isOpen = open === i
            return (
              <div key={item.q} data-open={isOpen} className={cn('border-b', light ? 'border-noite-900/12' : 'border-porcelana/12')}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`faq-${i}`}
                    id={`faq-q-${i}`}
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="group flex w-full items-center justify-between gap-6 py-6 text-left sm:py-7"
                  >
                    <span className="font-display text-[clamp(1.35rem,2.2vw,1.9rem)] leading-snug">{item.q}</span>
                    <span
                      aria-hidden
                      className={cn(
                        'faq-plus relative grid size-10 shrink-0 place-items-center rounded-full transition-[background-color,rotate] duration-500 ease-[var(--ease-out-expo)]',
                        isOpen ? 'rotate-45 bg-champ text-noite-900' : light ? 'bg-noite-900/[0.06]' : 'bg-porcelana/[0.06]',
                      )}
                    >
                      <span className="absolute h-px w-3.5 bg-current" />
                      <span className="absolute h-3.5 w-px bg-current" />
                    </span>
                  </button>
                </h3>
                <div id={`faq-${i}`} role="region" aria-labelledby={`faq-q-${i}`} className="acc-panel">
                  <div>
                    <p className={cn('max-w-2xl pb-7 leading-relaxed', light ? 'text-noite-900/70' : 'text-porcelana/70')}>{item.a}</p>
                  </div>
                </div>
              </div>
            )
          })}
        </Reveal>
      </div>
    </section>
  )
}
