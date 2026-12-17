import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Navigate, useLocation } from 'react-router'
import { api, type User } from '@/lib/api'

type AuthState = {
  user: User | null
  unread: number
  loading: boolean
  refresh: () => Promise<void>
  /** Vrai juste après « Se déconnecter » : la garde renvoie alors à l'accueil, sans « next ». */
  loggedOut: boolean
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthState>({
  user: null,
  unread: 0,
  loading: true,
  refresh: async () => {},
  loggedOut: false,
  logout: async () => {},
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loggedOut, setLoggedOut] = useState(false)
  const lastUnread = useRef(0)

  const refresh = useCallback(async () => {
    try {
      const r = await api<{ user: User | null; unread?: number }>('GET', '/api/me')
      setUser(r.user)
      if (r.user) setLoggedOut(false)
      const n = r.unread ?? 0
      // Notification du navigateur quand une nouvelle notification arrive (si autorisée)
      if (
        n > lastUnread.current &&
        lastUnread.current >= 0 &&
        'Notification' in window &&
        Notification.permission === 'granted' &&
        document.hidden
      ) {
        new Notification('Super Secret Santa', {
          body: 'Du nouveau sous le sapin : ouvre tes notifications.',
          icon: '/favicon.svg',
        })
      }
      lastUnread.current = n
      setUnread(n)
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  const logout = useCallback(async () => {
    await api('POST', '/api/auth/logout')
    setLoggedOut(true)
    setUser(null)
    setUnread(0)
  }, [])

  useEffect(() => {
    refresh()
    const t = setInterval(refresh, 30000)
    return () => clearInterval(t)
  }, [refresh])

  return (
    <AuthContext.Provider value={{ user, unread, loading, refresh, loggedOut, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading, loggedOut } = useAuth()
  const loc = useLocation()
  if (loading) return <PageLoader />
  // Déconnexion volontaire depuis une page protégée : retour à l'accueil, sans « next ».
  // Sinon le compte suivant (nouvelle inscription, autre personne) serait renvoyé vers la
  // famille précédente, dont il ne fait pas partie.
  if (!user && loggedOut) return <Navigate to="/" replace />
  if (!user) return <Navigate to={`/connexion?next=${encodeURIComponent(loc.pathname)}`} replace />
  return <>{children}</>
}

export function PageLoader() {
  return (
    <div className="flex justify-center py-24" role="status" aria-label="Chargement">
      <span className="size-8 animate-spin rounded-full border-[3px] border-christmas-snow/20 border-t-christmas-gold" />
    </div>
  )
}
