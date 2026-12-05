import { useEffect, useRef, useState } from 'react'
import { IS_DEMO } from '@/lib/env'

/**
 * Selo discreto da versão de demonstração (sem Supabase configurado), ao lado do nome no
 * cabeçalho: nunca cobre o conteúdo. Tocar abre a explicação. Some sozinho quando o site é
 * ligado ao banco de verdade.
 */
export function DemoBadge() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  if (!IS_DEMO) return null
  return (
    <div ref={ref} className="relative z-10">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="aviso-demonstracao"
        className="whitespace-nowrap rounded-full border border-champ/35 px-2.5 py-1 text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-champ transition-colors hover:bg-champ/10"
      >
        <span className="sm:hidden">Demonstração</span>
        <span className="hidden sm:inline">Versão de demonstração</span>
      </button>
      {open && (
        <p
          id="aviso-demonstracao"
          role="status"
          className="absolute left-0 top-full mt-3 w-[min(20rem,calc(100vw-2.5rem))] rounded-2xl border border-porcelana/10 bg-noite-950/95 p-4 text-xs leading-relaxed text-porcelana/85 shadow-lux-md"
        >
          Este site ainda não está ligado ao sistema da clínica: os agendamentos feitos aqui ficam só neste navegador e{' '}
          <strong className="text-porcelana">não chegam à equipe</strong>. Para marcar de verdade, fale com a clínica pelo WhatsApp ou pelo
          Instagram.
        </p>
      )}
    </div>
  )
}
