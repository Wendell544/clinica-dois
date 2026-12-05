import { useCallback, useState } from 'react'
import { motion } from 'framer-motion'
import { Eye } from 'lucide-react'
import { A4Sheet, ThermalSheet } from '@/admin/components/ComandaSheets'
import type { Comanda } from '@/lib/types'
import { cn } from '@/lib/utils'

const SHEET_WIDTH_PX = { a4: 794, '80mm': 302 } as const

/**
 * Pré-visualização AO VIVO da comanda: a folha (A4 ou cupom 80 mm) é renderizada
 * em tamanho real e reduzida com transform: scale — cada tecla digitada aparece na hora.
 */
export function ComandaLivePreview({ comanda, className }: { comanda: Comanda; className?: string }) {
  const [format, setFormat] = useState<'a4' | '80mm'>('a4')
  const [frameWidth, setFrameWidth] = useState(320)
  const [sheetHeight, setSheetHeight] = useState(1123)

  // Mede a largura disponível e a altura real da folha (ResizeObserver; callbacks assíncronos)
  const frameRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setFrameWidth(entry.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const sheetRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setSheetHeight((entry.target as HTMLElement).offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const width = SHEET_WIDTH_PX[format]
  const scale = Math.min(1, frameWidth / width)

  return (
    <div className={cn('border-champ-gradient rounded-[1.5rem] bg-noite-800/50 p-4', className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-champ">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-success/70" />
            <span className="relative inline-flex size-2 rounded-full bg-success" />
          </span>
          <Eye className="size-3.5" />
          Prévia ao vivo
        </p>
        <div className="relative flex rounded-full border border-champ/20 bg-white/[0.03] p-0.5 text-[11px] font-semibold" role="radiogroup" aria-label="Formato da prévia">
          {(['a4', '80mm'] as const).map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={format === f}
              onClick={() => setFormat(f)}
              className={cn('relative isolate rounded-full px-3 py-1 transition-colors duration-300', format === f ? 'text-noite' : 'text-porcelana/70')}
            >
              {format === f && (
                <motion.span layoutId="preview-format" className="absolute inset-0 -z-10 rounded-full bg-champ-gradient" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
              )}
              {f === 'a4' ? 'A4' : '80mm'}
            </button>
          ))}
        </div>
      </div>
      <div
        ref={frameRef}
        aria-label="Pré-visualização da comanda"
        className="pointer-events-none relative overflow-hidden rounded-xl bg-[#d9d6cf]"
        style={{ height: Math.round(sheetHeight * scale) }}
      >
        <div
          ref={sheetRef}
          className="absolute left-0 top-0 origin-top-left"
          style={{ width, transform: `translateX(${Math.max(0, (frameWidth - width * scale) / 2)}px) scale(${scale})` }}
        >
          {format === 'a4' ? <A4Sheet comanda={comanda} appointment={null} /> : <ThermalSheet comanda={comanda} appointment={null} />}
        </div>
      </div>
    </div>
  )
}
