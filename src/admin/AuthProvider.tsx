import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from '@/lib/api'
import type { AuthUser } from '@/lib/types'

type AuthState = {
  status: 'loading' | 'signed-out' | 'signed-in'
  user: AuthUser | null
  /** faz parte da equipe (tabela user_roles) — só a equipe entra no painel */
  isTeam: boolean
}

type AuthContextValue = AuthState & {
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

async function resolveState(user: AuthUser | null): Promise<AuthState> {
  if (!user) return { status: 'signed-out', user: null, isTeam: false }
  let isTeam = false
  try {
    isTeam = await api.isTeamMember()
  } catch {
    isTeam = false
  }
  return { status: 'signed-in', user, isTeam }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null, isTeam: false })

  useEffect(() => {
    let active = true
    api
      .getUser()
      .then(resolveState)
      .then((next) => active && setState(next))
      .catch(() => active && setState({ status: 'signed-out', user: null, isTeam: false }))
    const unsubscribe = api.onAuthChange((user) => {
      void resolveState(user).then((next) => active && setState(next))
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const value: AuthContextValue = {
    ...state,
    async signIn(email, password) {
      await api.signIn(email, password)
      setState(await resolveState(await api.getUser()))
    },
    async signOut() {
      await api.signOut()
      setState({ status: 'signed-out', user: null, isTeam: false })
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>')
  return ctx
}
