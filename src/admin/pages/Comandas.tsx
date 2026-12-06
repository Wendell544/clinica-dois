import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { CalendarDays, Pencil, Plus, Printer, Receipt, ReceiptText, Search, Trash2, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { AdminPageHeader, EmptyState, StatCard } from '@/admin/components/AdminUi'
import { ConfirmDelete } from '@/admin/components/ConfirmDelete'
import { api } from '@/lib/api'
import { CLINIC } from '@/lib/clinic'
import { clinicNow, formatDateTime } from '@/lib/dates'
import { toApiError } from '@/lib/errors'
import { formatCurrency, padNumber } from '@/lib/format'
import type { Comanda } from '@/lib/types'

const monthKey = (iso: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: CLINIC.timezone, year: 'numeric', month: '2-digit' }).format(new Date(iso))

export default function Comandas() {
  const [comandas, setComandas] = useState<Comanda[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const fetchComandas = useCallback(async () => {
    try {
      setComandas(await api.listComandas())
      setError(null)
    } catch (err) {
      setError(toApiError(err).message)
    }
  }, [])

  useEffect(() => {
    let active = true
    api
      .listComandas()
      .then((list) => active && setComandas(list))
      .catch((err) => active && setError(toApiError(err).message))
    return () => {
      active = false
    }
  }, [])

  async function remove(c: Comanda) {
    try {
      await api.deleteComanda(c.id)
      setComandas((list) => list?.filter((x) => x.id !== c.id) ?? null)
      toast.success(`Comanda nº ${padNumber(c.number)} excluída.`)
    } catch (err) {
      toast.error(toApiError(err).message)
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (comandas ?? []).filter(
      (c) => !q || c.patient_name.toLowerCase().includes(q) || padNumber(c.number).includes(q.replace(/\D/g, '') || '#'),
    )
  }, [comandas, search])

  const stats = useMemo(() => {
    const current = clinicNow().date.slice(0, 7)
    const month = (comandas ?? []).filter((c) => monthKey(c.created_at) === current)
    const revenue = month.reduce((sum, c) => sum + c.total, 0)
    return { count: month.length, revenue, ticket: month.length ? revenue / month.length : 0 }
  }, [comandas])

  return (
    <div className="grid gap-8">
      <AdminPageHeader
        title="Comandas"
        description="Crie, edite e imprima comandas em A4 ou na impressora térmica (80 mm)."
        actions={
          <Button asChild size="sm">
            <Link to="/admin/comandas/nova">
              <Plus />
              Nova comanda
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard index={0} icon={TrendingUp} label="Faturado" value={formatCurrency(stats.revenue)} hint="neste mês" />
        <StatCard index={1} icon={ReceiptText} label="Comandas" value={stats.count} hint="neste mês" />
        <StatCard index={2} icon={Receipt} label="Ticket médio" value={formatCurrency(stats.ticket)} hint="por comanda, neste mês" />
      </div>

      <div className="relative sm:w-80">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-champ/70" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar paciente ou nº" className="h-10 pl-11" aria-label="Buscar comanda" />
      </div>

      {error ? (
        <EmptyState icon={Receipt} title="Não foi possível carregar" description={error} action={<Button onClick={() => void fetchComandas()}>Tentar novamente</Button>} />
      ) : !comandas ? (
        <div className="grid gap-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title={comandas.length ? 'Nenhuma comanda encontrada' : 'Nenhuma comanda ainda'}
          description="Gere comandas a partir da Agenda (botão de comanda em cada paciente) ou crie uma do zero."
          action={
            <Button asChild variant="outline">
              <Link to="/admin/comandas/nova">
                <Plus />
                Nova comanda
              </Link>
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-3">
          <AnimatePresence initial={false}>
            {filtered.map((c) => (
              <motion.li
                key={c.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="border-champ-gradient grid gap-4 rounded-2xl bg-noite-800/60 p-4 sm:grid-cols-[110px_1fr_auto] sm:items-center sm:p-5"
              >
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Comanda</span>
                  <span className="font-display text-2xl font-semibold text-champ-light">nº {padNumber(c.number)}</span>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[16px] font-bold text-porcelana">{c.patient_name}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="size-3.5" />
                      {formatDateTime(c.created_at)}
                    </span>
                    <span>
                      {c.items.length} {c.items.length === 1 ? 'item' : 'itens'}
                    </span>
                    <Badge variant="outline">
                      {c.payment_method}
                      {c.payment_method === 'Cartão de crédito' && c.installments > 1 ? ` · ${c.installments}x` : ''}
                    </Badge>
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                  <span className="font-display text-2xl font-semibold text-porcelana">{formatCurrency(c.total)}</span>
                  <div className="flex items-center gap-1.5">
                    <Button asChild size="sm" variant="outline" title="Imprimir em A4">
                      <Link to={`/admin/comandas/${c.id}/imprimir?formato=a4`}>
                        <Printer />
                        A4
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline" title="Imprimir na térmica 80 mm">
                      <Link to={`/admin/comandas/${c.id}/imprimir?formato=80mm`}>
                        <Printer />
                        80mm
                      </Link>
                    </Button>
                    <Button asChild size="icon-sm" variant="ghost" aria-label={`Editar comanda ${padNumber(c.number)}`}>
                      <Link to={`/admin/comandas/${c.id}`}>
                        <Pencil />
                      </Link>
                    </Button>
                    <ConfirmDelete
                      title="Excluir comanda?"
                      description={`A comanda nº ${padNumber(c.number)} de ${c.patient_name} (${formatCurrency(c.total)}) será excluída definitivamente.`}
                      onConfirm={() => void remove(c)}
                      trigger={
                        <Button size="icon-sm" variant="ghost" aria-label={`Excluir comanda ${padNumber(c.number)}`} className="text-porcelana/50 hover:text-destructive">
                          <Trash2 />
                        </Button>
                      }
                    />
                  </div>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  )
}
