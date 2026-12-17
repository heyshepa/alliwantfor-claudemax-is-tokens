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
}

const AuthContext = createContext<AuthState>({
  user: null,
  unread: 0,
  loading: true,
  refresh: async () => {},
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)
  const lastUnread = useRef(0)

  const refresh = useCallback(async () => {
    try {
      const r = await api<{ user: User | null; unread?: number }>('GET', '/api/me')
      setUser(r.user)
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

  useEffect(() => {
    refresh()
    const t = setInterval(refresh, 30000)
    return () => clearInterval(t)
  }, [refresh])

  return (
    <AuthContext.Provider value={{ user, unread, loading, refresh }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <PageLoader />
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
