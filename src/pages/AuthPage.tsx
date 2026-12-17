import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '@/components/AuthProvider'
import { useToast } from '@/components/Toaster'
import { Btn, Card, ErrorText, Label } from '@/components/kit'
import { api, type User } from '@/lib/api'

// Chaussette cachée : « Nicolas » est déjà pris, par le vrai (saint Nicolas, le 6 décembre).
// Simple blague côté navigateur : un faux refus s'affiche, puis l'inscription passe quand même.
const isNicolas = (name: string) =>
  /^(saint |st )?nicolas\b/.test(
    name
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/[-.\s]+/g, ' '),
  )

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
    const nicolas = !isLogin && isNicolas(form.name)
    setBusy(true)
    if (nicolas) {
      setError(
        'Ce prénom est déjà pris : il n’y a qu’un seul Nicolas, et il passe le 6 décembre. Toi, tu n’es qu’un faux père Noël.',
      )
      await new Promise((ok) => setTimeout(ok, 2200))
    }
    setError('')
    try {
      const r = await api<{ user: User }>(
        'POST',
        isLogin ? '/api/auth/login' : '/api/auth/register',
        form,
      )
      await refresh()
      toast(
        nicolas
          ? `Je rigole. Compte créé : ${r.user.name}, faux père Noël officiel.`
          : isLogin
            ? `Connecté : ${r.user.name}`
            : `Compte créé : ${r.user.name}`,
      )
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
    <div className="mx-auto max-w-md animate-rise pt-2">
      <h1 className="mb-2 retro-title text-3xl font-black sm:text-4xl">
        {isLogin ? 'Connexion' : 'Inscription'}
      </h1>
      <Card>
        <form onSubmit={submit} className="grid gap-2">
          {!isLogin && (
            <Label label="Prénom">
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
      <p className="mt-2 text-center text-moon">
        <Link
          className="font-semibold text-christmas-gold underline-offset-4 hover:underline"
          to={(isLogin ? '/inscription' : '/connexion') + q}
        >
          {isLogin ? 'Créer un compte' : 'Se connecter'}
        </Link>
      </p>
    </div>
  )
}
