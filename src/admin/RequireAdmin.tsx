import { Navigate, Outlet, useLocation } from 'react-router'
import { LogOut, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/brand/Logo'
import { PageLoader } from '@/components/layout/PageLoader'
import { useAuth } from '@/admin/AuthProvider'

/** Só deixa passar quem está logado E faz parte da equipe (tabela user_roles). */
export function RequireAdmin() {
  const { status, isTeam, user, signOut } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <PageLoader label="Verificando acesso…" />
  if (status === 'signed-out') return <Navigate to="/admin/login" replace state={{ from: location.pathname + location.search }} />
  if (!isTeam) {
    return (
      <div className="grid min-h-dvh place-items-center px-6">
        <div className="border-champ-gradient flex max-w-md flex-col items-center rounded-[1.75rem] bg-noite-800/60 p-10 text-center">
          <Logo size="sm" />
          <ShieldAlert className="mt-8 size-10 text-warning" strokeWidth={1.5} />
          <h1 className="mt-4 font-display text-3xl font-semibold text-porcelana">Acesso restrito</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            A conta <span className="text-porcelana">{user?.email}</span> ainda não faz parte da equipe da clínica. Peça ao
            responsável para liberar o acesso (tabela <code className="text-champ-light">user_roles</code> — o passo a passo
            está no README).
          </p>
          <Button variant="outline" className="mt-7" onClick={() => void signOut()}>
            <LogOut />
            Sair e entrar com outra conta
          </Button>
        </div>
      </div>
    )
  }
  return <Outlet />
}
