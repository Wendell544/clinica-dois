import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight, Plus, Search, UserRound, UsersRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { WhatsAppIcon } from '@/components/brand/icons'
import { AdminPageHeader, EmptyState } from '@/admin/components/AdminUi'
import { PatientFormDialog } from '@/admin/components/PatientFormDialog'
import { api } from '@/lib/api'
import { clinicDateOf, formatDateShort } from '@/lib/dates'
import { toApiError } from '@/lib/errors'
import { formatNumber, formatPhone } from '@/lib/format'
import type { Patient } from '@/lib/types'
import { greetingMessage, patientWhatsAppUrl } from '@/lib/whatsapp'

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')

/** Pacientes: busca por nome ou telefone, cadastro e acesso à ficha (histórico). */
export default function Patients() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [patients, setPatients] = useState<Patient[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(() => searchParams.get('novo') === '1')

  // "?novo=1" chegando com a página aberta (paleta de comandos)
  const [lastParams, setLastParams] = useState(searchParams.toString())
  if (searchParams.toString() !== lastParams) {
    setLastParams(searchParams.toString())
    if (searchParams.get('novo') === '1') setCreating(true)
  }
  useEffect(() => {
    if (searchParams.has('novo')) setSearchParams({}, { replace: true })
  }, [searchParams, setSearchParams])

  // Busca com uma pequena espera enquanto digita
  useEffect(() => {
    const t = window.setTimeout(() => setQuery(search.trim()), 250)
    return () => window.clearTimeout(t)
  }, [search])

  useEffect(() => {
    let active = true
    api
      .listPatients(query)
      .then((list) => {
        if (!active) return
        setPatients(list)
        setError(null)
      })
      .catch((err) => active && setError(toApiError(err).message))
    return () => {
      active = false
    }
  }, [query])

  const retry = useCallback(() => {
    api
      .listPatients(query)
      .then((list) => {
        setPatients(list)
        setError(null)
      })
      .catch((err) => setError(toApiError(err).message))
  }, [query])

  return (
    <div className="grid gap-8">
      <AdminPageHeader
        title="Pacientes"
        description="Quem agenda pelo site ou pela agenda entra aqui automaticamente. Abra a ficha para ver o histórico."
        actions={
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus />
            Novo paciente
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-96">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-champ/70" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou telefone"
            className="h-10 pl-11"
            aria-label="Buscar paciente"
            type="search"
          />
        </div>
        {patients && (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {patients.length === 1 ? '1 paciente' : `${formatNumber(patients.length)} pacientes`}
            {query ? ' encontrados' : ''}
          </p>
        )}
      </div>

      {error ? (
        <EmptyState
          icon={UsersRound}
          title="Não foi possível carregar"
          description={error}
          action={<Button onClick={retry}>Tentar novamente</Button>}
        />
      ) : !patients ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-[84px]" />
          ))}
        </div>
      ) : patients.length === 0 ? (
        <EmptyState
          icon={query ? Search : UsersRound}
          title={query ? 'Nenhum paciente encontrado' : 'Nenhum paciente ainda'}
          description={
            query
              ? 'Confira a grafia ou busque pelos últimos dígitos do telefone.'
              : 'Os pacientes aparecem aqui assim que agendarem pelo site ou forem lançados na agenda.'
          }
          action={
            <Button variant="outline" onClick={() => setCreating(true)}>
              <Plus />
              Cadastrar paciente
            </Button>
          }
        />
      ) : (
        <ul className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <AnimatePresence initial={false}>
            {patients.map((p) => (
              <motion.li
                key={p.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="border-champ-gradient group relative flex items-center gap-4 rounded-2xl bg-noite-800/60 p-4 transition-colors hover:bg-noite-700/60"
              >
                <span
                  aria-hidden
                  className="grid size-12 shrink-0 place-items-center rounded-full border border-champ/30 bg-champ/10 font-display text-lg font-semibold text-champ-light"
                >
                  {initials(p.name) || <UserRound className="size-5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/admin/pacientes/${p.id}`}
                    className="block truncate text-[16px] font-bold text-porcelana after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none group-focus-within:text-champ-light"
                  >
                    {p.name}
                  </Link>
                  <p className="mt-0.5 truncate text-sm text-muted-foreground">
                    {formatPhone(p.phone)}
                    {p.created_at && <span className="hidden sm:inline"> · desde {formatDateShort(clinicDateOf(p.created_at))}</span>}
                  </p>
                </div>
                <a
                  href={patientWhatsAppUrl(p.phone, greetingMessage(p.name))}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Conversar com ${p.name} no WhatsApp`}
                  className="relative z-10 grid size-10 shrink-0 place-items-center rounded-full border border-champ/25 text-porcelana/80 transition-[color,border-color,scale] duration-300 hover:border-[#25d366]/60 hover:text-[#25d366] active:scale-95"
                >
                  <WhatsAppIcon className="size-4" />
                </a>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-champ/60 transition-transform duration-300 group-hover:translate-x-0.5" />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      <PatientFormDialog
        open={creating}
        onOpenChange={setCreating}
        onSaved={(p) => navigate(`/admin/pacientes/${p.id}`)}
      />
    </div>
  )
}
