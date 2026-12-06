import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, Clock, LoaderCircle, Pencil, Plus, Stethoscope, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { AdminPageHeader, EmptyState } from '@/admin/components/AdminUi'
import { ConfirmDelete } from '@/admin/components/ConfirmDelete'
import { MoneyInput } from '@/admin/components/MoneyInput'
import { api } from '@/lib/api'
import { toApiError } from '@/lib/errors'
import { formatCurrency } from '@/lib/format'
import type { Procedure } from '@/lib/types'
import { cn } from '@/lib/utils'

type Draft = { id?: string; name: string; price: number; duration_min: number; active: boolean; sort_order: number }
const EMPTY: Draft = { name: '', price: 0, duration_min: 60, active: true, sort_order: 0 }

const toInput = (p: Procedure): Draft => ({
  id: p.id,
  name: p.name,
  price: p.price,
  duration_min: p.duration_min,
  active: p.active,
  sort_order: p.sort_order,
})

/**
 * Serviços: nome, valor (sugerido nas comandas), duração (usada na agenda e nos horários livres
 * do site) e ordem. Os ativos aparecem no agendamento online.
 */
export default function Procedures() {
  const [procedures, setProcedures] = useState<Procedure[] | null>(null)
  const nextOrder = () => Math.max(0, ...(procedures ?? []).map((p) => p.sort_order)) + 1
  const [error, setError] = useState<string | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const [draft, setDraft] = useState<Draft | null>(() => (searchParams.get('novo') === '1' ? { ...EMPTY } : null))
  // Parâmetro chegando com a página já aberta (paleta de comandos): ajusta o estado durante a renderização
  const [lastParams, setLastParams] = useState(searchParams.toString())
  if (searchParams.toString() !== lastParams) {
    setLastParams(searchParams.toString())
    if (searchParams.get('novo') === '1') setDraft({ ...EMPTY })
  }
  // Limpa o parâmetro já usado da URL
  useEffect(() => {
    if (searchParams.has('novo')) setSearchParams({}, { replace: true })
  }, [searchParams, setSearchParams])
  const [saving, setSaving] = useState(false)

  const fetchProcedures = useCallback(async () => {
    try {
      setProcedures(await api.listProcedures())
      setError(null)
    } catch (err) {
      setError(toApiError(err).message)
    }
  }, [])

  useEffect(() => {
    let active = true
    api
      .listProcedures()
      .then((list) => active && setProcedures(list))
      .catch((err) => active && setError(toApiError(err).message))
    return () => {
      active = false
    }
  }, [])

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!draft) return
    if (draft.name.trim().length < 2) return toast.error('Informe o nome do serviço.')
    if (!(draft.duration_min >= 5 && draft.duration_min <= 600)) return toast.error('Duração entre 5 e 600 minutos.')
    setSaving(true)
    try {
      await api.saveProcedure({ ...draft, name: draft.name.trim() })
      toast.success(draft.id ? 'Serviço atualizado.' : 'Serviço criado.')
      setDraft(null)
      await fetchProcedures()
    } catch (err) {
      toast.error(toApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(p: Procedure, active: boolean) {
    setProcedures((list) => list?.map((x) => (x.id === p.id ? { ...x, active } : x)) ?? null)
    try {
      await api.saveProcedure({ ...toInput(p), active })
      toast.success(active ? `"${p.name}" visível no agendamento online.` : `"${p.name}" oculto do agendamento online.`)
    } catch (err) {
      setProcedures((list) => list?.map((x) => (x.id === p.id ? { ...x, active: !active } : x)) ?? null)
      toast.error(toApiError(err).message)
    }
  }

  async function remove(p: Procedure) {
    try {
      await api.deleteProcedure(p.id)
      setProcedures((list) => list?.filter((x) => x.id !== p.id) ?? null)
      toast.success('Serviço excluído.')
    } catch (err) {
      toast.error(toApiError(err).message)
    }
  }

  /** Sobe/desce o serviço na lista (a mesma ordem do site) */
  async function move(index: number, dir: -1 | 1) {
    const list = procedures ?? []
    const a = list[index]
    const b = list[index + dir]
    if (!a || !b) return
    // ordens repetidas (cadastros antigos) viram sequência antes da troca
    const orders = list.map((p, i) => ({ ...p, sort_order: i + 1 }))
    const next = [...orders]
    next[index] = { ...orders[index + dir], sort_order: orders[index].sort_order }
    next[index + dir] = { ...orders[index], sort_order: orders[index + dir].sort_order }
    setProcedures(next)
    try {
      const changed = next.filter((p) => list.find((x) => x.id === p.id)?.sort_order !== p.sort_order)
      for (const p of changed) await api.saveProcedure(toInput(p))
    } catch (err) {
      setProcedures(list)
      toast.error(toApiError(err).message)
    }
  }

  return (
    <div className="grid gap-8">
      <AdminPageHeader
        title="Serviços"
        description="Duração (usada na agenda e nos horários do site) e valor (sugerido nas comandas). Os ativos aparecem no agendamento online, nesta ordem."
        actions={
          <Button size="sm" onClick={() => setDraft({ ...EMPTY, sort_order: nextOrder() })}>
            <Plus />
            Novo serviço
          </Button>
        }
      />

      {error ? (
        <EmptyState icon={Stethoscope} title="Não foi possível carregar" description={error} action={<Button onClick={() => void fetchProcedures()}>Tentar novamente</Button>} />
      ) : !procedures ? (
        <div className="grid gap-3">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : procedures.length === 0 ? (
        <EmptyState
          icon={Stethoscope}
          title="Nenhum serviço cadastrado"
          action={
            <Button onClick={() => setDraft({ ...EMPTY, sort_order: nextOrder() })}>
              <Plus />
              Cadastrar o primeiro
            </Button>
          }
        />
      ) : (
        <div className="border-champ-gradient overflow-hidden rounded-[1.5rem] bg-noite-800/50">
          <div className="hidden grid-cols-[1fr_140px_120px_110px_96px] gap-4 xl:grid-cols-[1fr_140px_120px_110px_168px] border-b border-champ/12 px-6 py-3 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground md:grid">
            <span>Serviço</span>
            <span className="text-right">Valor</span>
            <span className="text-right">Duração</span>
            <span className="text-center">Online</span>
            <span />
          </div>
          <ul className="divide-y divide-champ/10">
            <AnimatePresence initial={false}>
              {procedures.map((p, index) => (
                <motion.li
                  key={p.id}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, x: -20 }}
                  className={cn(
                    'grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-4 md:grid-cols-[1fr_140px_120px_110px_96px] md:px-6 xl:grid-cols-[1fr_140px_120px_110px_168px]',
                    !p.active && 'opacity-60',
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-bold text-porcelana">{p.name}</p>
                    {!p.active && <Badge variant="outline" className="mt-1">Inativo</Badge>}
                  </div>
                  {p.price > 0 ? (
                    <span className="text-right font-display text-xl font-semibold text-champ-light md:order-none">{formatCurrency(p.price)}</span>
                  ) : (
                    <span className="text-right text-sm text-muted-foreground md:order-none" title="Sem valor cadastrado: o valor é informado na comanda">
                      Sem valor
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground md:justify-end">
                    <Clock className="size-3.5" />
                    {p.duration_min} min
                  </span>
                  <span className="flex items-center justify-end gap-2 md:justify-center">
                    <span className="text-xs text-muted-foreground md:hidden">Online</span>
                    <Switch checked={p.active} onCheckedChange={(v) => void toggleActive(p, v)} aria-label={`Mostrar ${p.name} no agendamento online`} />
                  </span>
                  <span className="col-span-2 flex justify-end gap-1 md:col-span-1">
                    <Button size="icon-sm" variant="ghost" aria-label={`Subir ${p.name}`} disabled={index === 0} onClick={() => void move(index, -1)} className="md:hidden xl:inline-flex">
                      <ArrowUp />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Descer ${p.name}`}
                      disabled={index === procedures.length - 1}
                      onClick={() => void move(index, 1)}
                      className="md:hidden xl:inline-flex"
                    >
                      <ArrowDown />
                    </Button>
                    <Button size="icon-sm" variant="ghost" aria-label={`Editar ${p.name}`} onClick={() => setDraft(toInput(p))}>
                      <Pencil />
                    </Button>
                    <ConfirmDelete
                      title="Excluir serviço?"
                      description={`"${p.name}" será removido. Agendamentos e comandas antigos continuam com o nome registrado. Para só esconder do site, desative-o.`}
                      onConfirm={() => void remove(p)}
                      trigger={
                        <Button size="icon-sm" variant="ghost" aria-label={`Excluir ${p.name}`} className="text-porcelana/50 hover:text-destructive">
                          <Trash2 />
                        </Button>
                      }
                    />
                  </span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
      )}

      <Dialog open={draft !== null} onOpenChange={(open) => !open && setDraft(null)}>
        <DialogContent>
          {draft && (
            <form onSubmit={save} className="grid gap-5">
              <DialogHeader>
                <DialogTitle>{draft.id ? 'Editar serviço' : 'Novo serviço'}</DialogTitle>
                <DialogDescription>A duração define os horários livres do site; o valor é sugerido nas comandas.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-2">
                <Label htmlFor="proc-name">Nome</Label>
                <Input id="proc-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Ex.: Implante dentário (elemento)" required maxLength={120} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="proc-price">Valor</Label>
                  <MoneyInput id="proc-price" value={draft.price} onChange={(price) => setDraft({ ...draft, price })} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="proc-duration">Duração (min)</Label>
                  <Input
                    id="proc-duration"
                    type="number"
                    min={5}
                    max={600}
                    step={5}
                    value={draft.duration_min}
                    onChange={(e) => setDraft({ ...draft, duration_min: Number(e.target.value) })}
                    required
                  />
                </div>
              </div>
              <label className="flex items-center justify-between gap-4 rounded-xl border border-champ/15 bg-white/[0.02] px-4 py-3">
                <span>
                  <span className="block text-sm font-semibold text-porcelana">Disponível no agendamento online</span>
                  <span className="block text-xs text-muted-foreground">Pacientes podem escolher este serviço no site.</span>
                </span>
                <Switch checked={draft.active} onCheckedChange={(active) => setDraft({ ...draft, active })} />
              </label>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setDraft(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving && <LoaderCircle className="animate-spin" />}
                  Salvar
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
