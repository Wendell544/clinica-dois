import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { ArrowLeft, FileDown, LoaderCircle, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { A4Sheet, ThermalSheet } from '@/admin/components/ComandaSheets'
import { useSeo } from '@/hooks/useSeo'
import { CLINIC } from '@/lib/clinic'
import { api } from '@/lib/api'
import { toApiError } from '@/lib/errors'
import { padNumber } from '@/lib/format'
import type { Appointment, Comanda } from '@/lib/types'
import { cn } from '@/lib/utils'

type Format = 'a4' | '80mm'

/** A4 fixo; na térmica a altura da página acompanha o tamanho do cupom (uma única tira, sem quebra). */
const pageCss = (format: Format, thermalHeightMm: number) =>
  format === 'a4'
    ? '@page { size: A4 portrait; margin: 12mm; }'
    : `@page { size: 80mm ${thermalHeightMm}mm; margin: 3mm 2mm; }`

const PX_TO_MM = 25.4 / 96
const A4_WIDTH_PX = 210 / PX_TO_MM

/** Em telas estreitas mostra a folha A4 inteira, reduzida (como a prévia de um PDF). Na impressão, tamanho real. */
function FitA4({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setZoom(Math.min(1, entry.contentRect.width / A4_WIDTH_PX)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={ref} className="w-full print:w-auto">
      <div className="mx-auto w-[210mm] print:w-auto print:[zoom:1]!" style={{ zoom }}>
        {children}
      </div>
    </div>
  )
}

export default function ComandaPrint() {
  const { id } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const format: Format = searchParams.get('formato') === '80mm' ? '80mm' : 'a4'
  const autoPrint = searchParams.get('auto') === '1'
  const [comanda, setComanda] = useState<Comanda | null>(null)
  const [appointment, setAppointment] = useState<Appointment | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [thermalHeightMm, setThermalHeightMm] = useState(220)

  // Mede o cupom (80 mm) para que a página impressa tenha exatamente o comprimento dele.
  // Ref de callback com limpeza (React 19): observa enquanto o cupom estiver na tela.
  const measureThermal = useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      setThermalHeightMm(Math.ceil(entry.target.scrollHeight * PX_TO_MM) + 8)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // O título vira o nome sugerido do PDF ao "Salvar como PDF"
  const fileTitle = comanda
    ? `Comanda ${padNumber(comanda.number)} - ${comanda.patient_name} - ${CLINIC.name}`
    : `Comanda | ${CLINIC.name}`
  useSeo({ title: fileTitle, description: `Comanda de atendimento ${CLINIC.name}.`, noindex: true })

  useEffect(() => {
    if (!id) return
    let active = true
    api
      .getComanda(id)
      .then(async (c) => {
        if (!active) return
        if (!c) {
          setError('Comanda não encontrada.')
          return
        }
        setComanda(c)
        if (c.appointment_id) {
          const a = await api.getAppointment(c.appointment_id).catch(() => null)
          if (active) setAppointment(a)
        }
      })
      .catch((err) => active && setError(toApiError(err).message))
    return () => {
      active = false
    }
  }, [id])

  // "Salvar e imprimir": abre a janela de impressão automaticamente (uma única vez)
  useEffect(() => {
    if (!comanda || !autoPrint) return
    const timer = window.setTimeout(() => {
      window.print()
      setSearchParams({ formato: format }, { replace: true })
    }, 700)
    return () => window.clearTimeout(timer)
  }, [comanda, autoPrint, format, setSearchParams])

  return (
    <div className="min-h-dvh bg-[#1b1f29] print:min-h-0 print:bg-white">
      <style>{pageCss(format, thermalHeightMm)}</style>

      {/* Barra de ferramentas (não sai na impressão) */}
      <div className="glass sticky top-0 z-20 border-b border-champ/15 print:hidden">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link to="/admin/comandas" className="inline-flex items-center gap-2 text-sm text-porcelana/70 hover:text-champ-light">
            <ArrowLeft className="size-4" />
            Comandas
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-full border border-champ/25 bg-white/[0.03] p-1" role="radiogroup" aria-label="Formato de impressão">
              {(
                [
                  ['a4', 'A4'],
                  ['80mm', 'Térmica 80mm'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={format === value}
                  onClick={() => setSearchParams({ formato: value }, { replace: true })}
                  className={cn(
                    'h-8 rounded-full px-4 text-[13px] font-semibold transition-all',
                    format === value ? 'bg-champ-gradient text-noite' : 'text-porcelana/70 hover:text-porcelana',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <Button size="sm" onClick={() => window.print()} disabled={!comanda}>
              <Printer />
              Imprimir
            </Button>
            <Button size="sm" variant="outline" onClick={() => window.print()} disabled={!comanda} title='Na janela de impressão, escolha "Salvar como PDF"'>
              <FileDown />
              Salvar PDF
            </Button>
          </div>
        </div>
        <p className="pb-2 text-center text-[11px] text-muted-foreground">
          Para gerar PDF, escolha <strong className="text-porcelana/80">“Salvar como PDF”</strong> como destino na janela de
          impressão. {format === '80mm' && 'Na térmica, selecione o papel 80 mm e margens mínimas.'}
        </p>
      </div>

      <div className="flex justify-center px-3 py-8 print:block print:p-0">
        {error ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-5 py-4 text-sm text-porcelana">{error}</p>
        ) : !comanda ? (
          <LoaderCircle className="mt-20 size-8 animate-spin text-champ" />
        ) : format === 'a4' ? (
          <FitA4>
            <A4Sheet comanda={comanda} appointment={appointment} />
          </FitA4>
        ) : (
          <ThermalSheet comanda={comanda} appointment={appointment} contentRef={measureThermal} />
        )}
      </div>
    </div>
  )
}
