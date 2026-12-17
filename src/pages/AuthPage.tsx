import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '@/components/AuthProvider'
import { useToast } from '@/components/Toaster'
import { Btn, Card, ErrorText, Label } from '@/components/kit'
import { api, type User } from '@/lib/api'

// Une seule page pour la connexion et l'inscription
export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const isLogin = mode === 'login'
  const [params] = useSearchParams()
  const raw = params.get('next') || '/familles'
  const next = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/familles'
  const { user, refresh } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={next} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const r = await api<{ user: User }>(
        'POST',
        isLogin ? '/api/auth/login' : '/api/auth/register',
        form,
      )
      await refresh()
      toast(isLogin ? `Bon retour, ${r.user.name}.` : `Bienvenue chez les lutins, ${r.user.name}.`)
      navigate(next, { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value })
  const q = params.get('next') ? `?next=${encodeURIComponent(next)}` : ''

  return (
    <div className="mx-auto max-w-md animate-rise pt-6">
      <h1 className="mb-6 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
        {isLogin ? 'Bon retour au Pôle Nord' : 'Rejoindre les lutins'}
      </h1>
      <Card>
        <form onSubmit={submit} className="grid gap-5">
          {!isLogin && (
            <Label label="Prénom" hint="(ou surnom de famille)">
              <input
                className="field"
                required
                maxLength={40}
                autoComplete="given-name"
                value={form.name}
                onChange={set('name')}
              />
            </Label>
          )}
          <Label label="E-mail">
            <input
              className="field"
              type="email"
              required
              autoComplete="email"
              value={form.email}
              onChange={set('email')}
            />
          </Label>
          <Label label="Mot de passe" hint={isLogin ? undefined : '(6 caractères minimum)'}>
            <input
              className="field"
              type="password"
              required
              minLength={isLogin ? 1 : 6}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              value={form.password}
              onChange={set('password')}
            />
          </Label>
          <ErrorText>{error}</ErrorText>
          <Btn size="lg" loading={busy}>
            {isLogin ? 'Entrer' : 'Créer mon compte'}
          </Btn>
        </form>
      </Card>
      <p className="mt-5 text-center text-moon">
        {isLogin ? 'Pas encore de compte ? ' : 'Déjà inscrit ? '}
        <Link
          className="font-semibold text-christmas-gold underline-offset-4 hover:underline"
          to={(isLogin ? '/inscription' : '/connexion') + q}
        >
          {isLogin ? 'Crée-le en 20 secondes' : 'Connecte-toi'}
        </Link>
      </p>
    </div>
  )
}
