import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { motion } from 'framer-motion'
import {
  BarChart3,
  CalendarDays,
  CalendarX,
  Clock,
  Ellipsis,
  ExternalLink,
  FlaskConical,
  LogOut,
  Receipt,
  Search,
  Stethoscope,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { PageLoader } from '@/components/layout/PageLoader'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useAuth } from '@/admin/AuthProvider'
import { CommandPalette } from '@/admin/components/CommandPalette'
import { useSeo } from '@/hooks/useSeo'
import { isDemoMode } from '@/lib/api'
import { CLINIC } from '@/lib/clinic'
import { cn } from '@/lib/utils'

type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean }

/** Dia a dia (também nas abas do celular) */
const NAV_MAIN: NavItem[] = [
  { to: '/admin', label: 'Agenda', icon: CalendarDays, end: true },
  { to: '/admin/pacientes', label: 'Pacientes', icon: UsersRound },
  { to: '/admin/comandas', label: 'Comandas', icon: Receipt },
  { to: '/admin/relatorios', label: 'Relatórios', icon: BarChart3 },
]
/** Ajustes da agenda e do site (no celular, dentro de "Mais") */
const NAV_SETTINGS: NavItem[] = [
  { to: '/admin/horarios', label: 'Horários', icon: Clock },
  { to: '/admin/bloqueios', label: 'Bloqueios', icon: CalendarX },
  { to: '/admin/servicos', label: 'Serviços', icon: Stethoscope },
]

export function AdminLayout() {
  const { user, signOut } = useAuth()
  const location = useLocation()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const inSettings = NAV_SETTINGS.some((n) => location.pathname.startsWith(n.to))
  useSeo({ title: `Painel | ${CLINIC.name}`, description: `Área restrita da equipe ${CLINIC.name}.`, noindex: true })

  // Fecha o "Mais" ao trocar de página
  const [lastPath, setLastPath] = useState(location.pathname)
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname)
    setMoreOpen(false)
  }

  // Atalhos: ⌘K / Ctrl+K em qualquer lugar; "/" quando não estiver digitando
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const typing = target?.closest('input, textarea, select, [contenteditable="true"]')
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      } else if (e.key === '/' && !typing) {
        e.preventDefault()
        setPaletteOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="min-h-dvh bg-noite-950/40 lg:pl-72">
      {/* Barra lateral (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col border-r border-champ/12 bg-noite-950/90 px-5 py-7 backdrop-blur-xl lg:flex">
        <Link to="/admin" className="px-2">
          <Logo size="sm" />
        </Link>
        <p className="mt-2 px-2 text-[10px] font-bold uppercase tracking-[0.3em] text-champ/70">Painel da clínica</p>
        {isDemoMode && <DemoBadge className="mx-2 mt-5" />}
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="group mx-1 mt-6 flex items-center gap-3 rounded-xl border border-champ/20 bg-white/[0.03] px-3.5 py-2.5 text-left text-sm text-porcelana/55 transition-[border-color,color,scale] duration-500 ease-lux hover:border-champ/50 hover:text-porcelana active:scale-[0.98]"
        >
          <Search className="size-4 text-champ" />
          <span className="flex-1">Buscar…</span>
          <kbd className="rounded-md border border-champ/25 px-1.5 py-0.5 text-[10px] font-semibold text-porcelana/50">Ctrl K</kbd>
        </button>
        <nav className="mt-5 grid gap-1" aria-label="Painel">
          {NAV_MAIN.map((item) => (
            <SideLink key={item.to} {...item} />
          ))}
          <p className="mb-1 mt-5 px-4 text-[10px] font-bold uppercase tracking-[0.28em] text-porcelana/40">Ajustes</p>
          {NAV_SETTINGS.map((item) => (
            <SideLink key={item.to} {...item} />
          ))}
        </nav>
        <div className="mt-auto grid gap-2 border-t border-champ/10 pt-5">
          <p className="truncate px-2 text-xs text-muted-foreground" title={user?.email ?? ''}>
            {user?.email}
          </p>
          <Link to="/" className="flex items-center gap-2 rounded-xl px-2 py-2 text-sm text-porcelana/70 hover:text-champ-light">
            <ExternalLink className="size-4" />
            Ver site
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className="flex items-center gap-2 rounded-xl px-2 py-2 text-left text-sm text-porcelana/70 hover:text-destructive"
          >
            <LogOut className="size-4" />
            Sair
          </button>
        </div>
      </aside>

      {/* Topo (celular/tablet) */}
      <header className="glass sticky top-0 z-30 flex h-16 items-center justify-between border-b border-champ/12 px-4 lg:hidden">
        <Link to="/admin">
          <Logo size="sm" showTagline={false} />
        </Link>
        <div className="flex items-center gap-2">
          {isDemoMode && <DemoBadge compact />}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Buscar ou executar"
            className="grid size-10 place-items-center rounded-full border border-champ/25 text-porcelana/80 transition-[scale] duration-300 active:scale-[0.94]"
          >
            <Search className="size-4" />
          </button>
          <Link to="/" aria-label="Ver site" className="grid size-10 place-items-center rounded-full border border-champ/25 text-porcelana/80">
            <ExternalLink className="size-4" />
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            aria-label="Sair"
            className="grid size-10 place-items-center rounded-full border border-champ/25 text-porcelana/80"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 sm:pt-10 lg:px-10 lg:pb-16">
        <Suspense fallback={<PageLoader />}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </Suspense>
      </main>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />

      {/* Abas inferiores (celular/tablet) */}
      <nav
        aria-label="Painel"
        className="glass fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-champ/12 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {NAV_MAIN.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'flex min-w-0 flex-col items-center gap-1 py-2.5 text-[10.5px] font-semibold transition-[color,scale] duration-300 active:scale-95',
                isActive ? 'text-champ-light' : 'text-porcelana/55',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span className={cn('grid h-7 w-11 place-items-center rounded-full transition-colors', isActive && 'bg-champ/15')}>
                  <Icon className="size-[18px]" />
                </span>
                <span className="max-w-full truncate">{label}</span>
              </>
            )}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          className={cn(
            'flex min-w-0 flex-col items-center gap-1 py-2.5 text-[10.5px] font-semibold transition-[color,scale] duration-300 active:scale-95',
            inSettings || moreOpen ? 'text-champ-light' : 'text-porcelana/55',
          )}
        >
          <span className={cn('grid h-7 w-11 place-items-center rounded-full transition-colors', (inSettings || moreOpen) && 'bg-champ/15')}>
            <Ellipsis className="size-[18px]" />
          </span>
          Mais
        </button>
      </nav>

      {/* "Mais" (celular/tablet): ajustes, site e sair */}
      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogContent className="bottom-0 left-0 top-auto w-full max-w-none translate-x-0 translate-y-0 gap-4 rounded-b-none rounded-t-[1.75rem] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] data-[state=open]:slide-in-from-bottom-10 data-[state=closed]:slide-out-to-bottom-10 data-[state=open]:zoom-in-100 data-[state=closed]:zoom-out-100 sm:p-6 lg:hidden">
          <span aria-hidden className="mx-auto -mt-1 h-1 w-10 rounded-full bg-porcelana/20" />
          <DialogTitle className="text-2xl">Mais opções</DialogTitle>
          <DialogDescription className="sr-only">Ajustes da agenda, ver o site e sair do painel.</DialogDescription>
          <nav aria-label="Ajustes" className="grid gap-2">
            {NAV_SETTINGS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-[15px] font-semibold transition-colors',
                    isActive ? 'border-champ/50 bg-champ/10 text-champ-light' : 'border-champ/12 bg-white/[0.03] text-porcelana/85',
                  )
                }
              >
                <Icon className="size-[18px] text-champ" />
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="grid grid-cols-2 gap-2 border-t border-champ/10 pt-4">
            <Link to="/" className="flex items-center justify-center gap-2 rounded-2xl border border-champ/12 px-4 py-3 text-sm font-semibold text-porcelana/80">
              <ExternalLink className="size-4" />
              Ver site
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              className="flex items-center justify-center gap-2 rounded-2xl border border-champ/12 px-4 py-3 text-sm font-semibold text-porcelana/80"
            >
              <LogOut className="size-4" />
              Sair
            </button>
          </div>
          {user?.email && <p className="truncate text-center text-xs text-muted-foreground">{user.email}</p>}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SideLink({ to, label, icon: Icon, end }: NavItem) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'relative flex items-center gap-3 rounded-xl px-4 py-2.5 text-[14.5px] font-semibold transition-[color,scale] duration-500 ease-lux active:scale-[0.98]',
          isActive ? 'text-noite' : 'text-porcelana/70 hover:bg-white/[0.04] hover:text-porcelana',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId="admin-nav"
              className="absolute inset-0 rounded-xl bg-champ-gradient shadow-[0_10px_30px_-12px_rgb(214_181_130/0.8)]"
              transition={{ type: 'spring', stiffness: 400, damping: 34 }}
            />
          )}
          <Icon className="relative size-[18px]" />
          <span className="relative">{label}</span>
        </>
      )}
    </NavLink>
  )
}

function DemoBadge({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span
      title="Sem Supabase configurado: os dados ficam salvos apenas neste navegador."
      className={cn(
        'inline-flex items-center gap-2 rounded-full border border-warning/30 bg-warning/10 font-semibold text-warning',
        compact ? 'px-2.5 py-1 text-[10px]' : 'px-3 py-1.5 text-[11px]',
        className,
      )}
    >
      <FlaskConical className="size-3.5" />
      {compact ? 'Demo' : 'Versão de demonstração'}
    </span>
  )
}
