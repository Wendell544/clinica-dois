import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { motion } from 'framer-motion'
import { ArrowLeft, Eye, EyeOff, LoaderCircle, Lock, Mail, Wand2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Logo } from '@/components/brand/Logo'
import { ChampDust } from '@/components/effects/FloatingElements'
import { useAuth } from '@/admin/AuthProvider'
import { useSeo } from '@/hooks/useSeo'
import { isDemoMode } from '@/lib/api'
import { DEMO_CREDENTIALS } from '@/lib/demo-api'
import { toApiError } from '@/lib/errors'
import { CLINIC } from '@/lib/clinic'

export default function AdminLogin() {
  useSeo({ title: `Entrar | Painel ${CLINIC.name}`, description: 'Acesso restrito à equipe da clínica.', noindex: true })
  const { status, isTeam, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/admin'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (status === 'signed-in' && isTeam) return <Navigate to={from} replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await signIn(email, password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(toApiError(err).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-12">
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgb(214_181_130/0.16),transparent_70%)]" />
      <ChampDust count={20} />
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className="border-champ-gradient relative w-full max-w-md rounded-[2rem] bg-gradient-to-b from-noite-700/70 to-noite-900/90 p-8 shadow-[0_40px_120px_-40px_rgb(0_0_0/0.9)] sm:p-10"
      >
        <div className="flex flex-col items-center text-center">
          <Logo size="md" />
          <span className="mt-6 grid size-12 place-items-center rounded-full border border-champ/30 bg-champ/10 text-champ-light">
            <Lock className="size-5" />
          </span>
          <h1 className="mt-4 font-display text-4xl font-semibold text-porcelana">Área restrita</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Acesso exclusivo da equipe da {CLINIC.name}.</p>
        </div>

        <form onSubmit={onSubmit} className="mt-8 grid gap-5">
          <div className="grid gap-2">
            <Label htmlFor="login-email">E-mail</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-champ/70" />
              <Input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
                className="pl-11"
                placeholder="voce@exemplo.com"
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="login-password">Senha</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-champ/70" />
              <Input
                id="login-password"
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                className="px-11"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}
                className="absolute right-3 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-porcelana/50 hover:text-champ-light"
              >
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
          {error && (
            <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" disabled={loading || status === 'loading'}>
            {loading && <LoaderCircle className="animate-spin" />}
            {loading ? 'Entrando…' : 'Entrar no painel'}
          </Button>
        </form>

        {isDemoMode && (
          <div className="mt-6 rounded-2xl border border-warning/25 bg-warning/[0.07] p-4 text-xs leading-relaxed text-warning/90">
            <p className="font-semibold">Versão de demonstração (Supabase não configurado)</p>
            <p className="mt-1">
              E-mail: <code>{DEMO_CREDENTIALS.email}</code> · Senha: <code>{DEMO_CREDENTIALS.password}</code>
            </p>
            <button
              type="button"
              onClick={() => {
                setEmail(DEMO_CREDENTIALS.email)
                setPassword(DEMO_CREDENTIALS.password)
              }}
              className="mt-2 inline-flex items-center gap-1.5 font-semibold text-champ-light hover:underline"
            >
              <Wand2 className="size-3.5" />
              Preencher dados de demonstração
            </button>
          </div>
        )}

        <Link to="/" className="mt-7 flex items-center justify-center gap-2 text-sm text-porcelana/60 hover:text-champ-light">
          <ArrowLeft className="size-4" />
          Voltar ao site
        </Link>
      </motion.div>
    </div>
  )
}
