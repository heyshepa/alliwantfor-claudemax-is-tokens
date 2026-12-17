import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { Eye, EyeOff } from 'lucide-react'
import { useAuth } from '@/components/AuthProvider'
import { useToast } from '@/components/Toaster'
import { Btn, Card, ErrorText, Label } from '@/components/kit'
import { api, ApiError, type User } from '@/lib/api'
import { play } from '@/lib/sounds'
import { findEgg } from '@/lib/eggs'
import { useHellMode } from '@/lib/hellMode'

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
  // champ fautif, pour l'encadrer en rouge ; et mot de passe affiché en clair ou non
  const [bad, setBad] = useState<'' | keyof typeof form | 'login'>('')
  const [showPass, setShowPass] = useState(false)

  if (user) return <Navigate to={next} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    // nos propres vérifications (le formulaire est en noValidate) : le message s'affiche
    // toujours dans la page, au lieu d'une bulle du navigateur facile à rater
    const fail = (field: typeof bad, msg: string) => {
      setBad(field)
      setError(msg)
      play('erreur')
    }
    if (!isLogin && !form.name.trim()) return fail('name', 'Indique ton prénom.')
    if (!form.email.trim()) return fail('email', 'Indique ton adresse e-mail.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      return fail('email', `« ${form.email.trim()} » n’est pas une adresse e-mail valide.`)
    if (!form.password) return fail('password', 'Indique ton mot de passe.')
    if (!isLogin && form.password.length < 6)
      return fail('password', 'Le mot de passe doit faire au moins 6 caractères.')
    setBusy(true)
    setError('')
    setBad('')
    try {
      const r = await api<{ user: User }>(
        'POST',
        isLogin ? '/api/auth/login' : '/api/auth/register',
        form,
      )
      await refresh()
      toast(isLogin ? `Connecté : ${r.user.name}` : `Compte créé : ${r.user.name}`)
      navigate(next, { replace: true })
    } catch (err) {
      if (isLogin && err instanceof ApiError && err.status === 401) {
        fail('login', 'Aucun compte ne correspond à cet e-mail et ce mot de passe.')
      } else {
        setError((err as Error).message)
        if ((err as Error).message.includes('6 décembre')) findEgg('nicolas')
        play('erreur')
      }
    } finally {
      setBusy(false)
    }
  }
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [k]: e.target.value })
    if (error) {
      setError('')
      setBad('')
    }
  }
  const q = params.get('next') ? `?next=${encodeURIComponent(next)}` : ''

  return (
    <div className="mx-auto max-w-md animate-rise pt-2">
      <PeekingSanta />
      <h1 className="mb-2 retro-title text-3xl font-black sm:text-4xl">
        {isLogin ? 'Connexion' : 'Inscription'}
      </h1>
      <Card>
        <form onSubmit={submit} noValidate className="grid gap-2">
          {!isLogin && (
            <Label label="Prénom">
              <input
                className="field"
                required
                maxLength={40}
                autoComplete="given-name"
                aria-invalid={bad === 'name' || undefined}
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
              aria-invalid={bad === 'email' || bad === 'login' || undefined}
              value={form.email}
              onChange={set('email')}
            />
          </Label>
          <Label label="Mot de passe" hint={isLogin ? undefined : '(6 caractères minimum)'}>
            <span className="relative block">
              <input
                className="field pr-12"
                type={showPass ? 'text' : 'password'}
                required
                minLength={isLogin ? 1 : 6}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                aria-invalid={bad === 'password' || bad === 'login' || undefined}
                value={form.password}
                onChange={set('password')}
              />
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault() // reste dans le label sans renvoyer le focus au champ
                  setShowPass((v) => !v)
                }}
                aria-label={showPass ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                aria-pressed={showPass}
                title={showPass ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                className="absolute inset-y-0 right-0 grid w-11 place-items-center text-ink-soft transition-colors hover:text-christmas-red focus-visible:text-christmas-red focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-christmas-gold"
              >
                {showPass ? (
                  <EyeOff className="size-5" aria-hidden="true" />
                ) : (
                  <Eye className="size-5" aria-hidden="true" />
                )}
              </button>
            </span>
          </Label>
          <ErrorText>
            {error || null}
            {error && bad === 'login' && (
              <>
                {' '}
                <Link to={'/inscription' + q} className="underline underline-offset-2">
                  Créer un compte ?
                </Link>
              </>
            )}
          </ErrorText>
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

// Le père Noël qui passe la tête par les bords des écrans de connexion et d'inscription (mode
// Noël seulement) : il entre par un bord tiré au hasard, attend un instant, fait la « sneak dance »
// de Minecraft (s'accroupir et se relever en boucle), puis repart par où il est venu.
// Photo détourée fournie par l'équipe (public/connexion/pere-noel.webp).
type Edge = 'left' | 'right' | 'bottom' | 'top'
const EDGES: Edge[] = ['left', 'right', 'bottom', 'top']
// Transforms caché (hors écran) et visible pour chaque bord. On ne montre que la moitié haute de
// l'image (translate de 50 %). Sur les côtés, il se penche vers l'intérieur depuis le bas de
// l'écran ; en haut, il pend la tête en bas. `crouch` s'ajoute à `shown` pour l'accroupir : on
// l'écrase en hauteur sans que ses pieds bougent (avec un pivot au centre, il faut le redescendre
// de la moitié de ce qu'il a perdu). Accroupi, il se plie aussi un peu sur le côté (vers
// l'intérieur de l'écran quand il vient d'un côté).
const SQUAT = 0.88 // hauteur accroupi / debout
const LEAN = 8 // inclinaison accroupi, en degrés
const PEEK: Record<Edge, { hidden: string; shown: string; origin: string; crouch: string }> = {
  left: {
    hidden: 'translate(-100%, 50%)',
    shown: 'translate(-25%, 50%) rotate(12deg)',
    origin: 'bottom',
    crouch: `rotate(${LEAN}deg) scaleY(${SQUAT})`,
  },
  right: {
    hidden: 'translate(100%, 50%)',
    shown: 'translate(25%, 50%) rotate(-12deg)',
    origin: 'bottom',
    crouch: `rotate(-${LEAN}deg) scaleY(${SQUAT})`,
  },
  bottom: {
    hidden: 'translateY(100%)',
    shown: 'translateY(50%)',
    origin: 'bottom',
    crouch: `rotate(${LEAN}deg) scaleY(${SQUAT})`,
  },
  top: {
    hidden: 'rotate(180deg) translateY(100%)',
    shown: 'rotate(180deg) translateY(50%)',
    origin: 'center',
    crouch: `rotate(${LEAN}deg) translateY(${((1 - SQUAT) / 2) * 100}%) scaleY(${SQUAT})`,
  },
}
// Chorégraphie, en ms. Comme dans le jeu, la descente et la remontée sont sèches, et il tient
// chaque position un moment.
const ENTER_MS = 700
const STILL_MS = 1200 // immobile une fois entré, avant de danser
const DIP_MS = 130 // passage debout ↔ accroupi
const HOLD_MS = 320 // temps passé dans chaque position
const DIPS = 5
const EXIT_MS = 700
const rand = (a: number, b: number) => a + Math.random() * (b - a)

/** Images clés du passage pour un bord : (instant en ms, transform, easing vers la suivante). */
function choreography({ hidden, shown, crouch }: (typeof PEEK)[Edge]) {
  const down = `${shown} ${crouch}`
  const keys: { ms: number; transform: string; easing?: string }[] = []
  let t = 0
  const at = (transform: string, easing?: string) => keys.push({ ms: t, transform, easing })
  at(hidden, 'ease-out')
  t += ENTER_MS
  at(shown)
  t += STILL_MS
  for (let i = 0; i < DIPS; i++) {
    at(shown, 'ease-in')
    t += DIP_MS
    at(down)
    t += HOLD_MS
    at(down, 'ease-out')
    t += DIP_MS
    at(shown)
    t += HOLD_MS
  }
  at(shown, 'ease-in')
  t += EXIT_MS
  at(hidden)
  return {
    duration: t,
    frames: keys.map((k) => ({ transform: k.transform, easing: k.easing, offset: k.ms / t })),
  }
}

function PeekingSanta() {
  const hell = useHellMode()
  const img = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const el = img.current
    if (hell || !el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let timer = 0
    let anim: Animation | undefined

    const peek = () => {
      const edge = EDGES[Math.floor(Math.random() * EDGES.length)]
      // position de départ sur le bord choisi
      Object.assign(el.style, {
        left: edge === 'left' ? '0' : edge === 'right' ? '' : `${rand(10, 75)}%`,
        right: edge === 'right' ? '0' : '',
        top: edge === 'top' ? '0' : '',
        bottom: edge === 'top' ? '' : '0',
        transformOrigin: PEEK[edge].origin,
        visibility: 'visible',
      })
      const { frames, duration } = choreography(PEEK[edge])
      anim = el.animate(frames, { duration, fill: 'both' })
      anim.finished.then(() => (timer = window.setTimeout(peek, rand(3000, 7000)))).catch(() => {})
    }

    timer = window.setTimeout(peek, 1200)
    return () => {
      window.clearTimeout(timer)
      anim?.cancel() // cancel() rejette finished : le catch évite de relancer un passage
    }
  }, [hell])

  if (hell) return null
  // Portail vers <body> : la page a une transform (animate-rise), qui ferait d'elle le repère du
  // position: fixed au lieu de la fenêtre.
  return createPortal(
    <img
      ref={img}
      src="/connexion/pere-noel.webp"
      alt=""
      aria-hidden="true"
      className="pointer-events-none invisible fixed z-50 h-[min(90vh,820px)] w-auto drop-shadow-[0_8px_16px_oklch(0_0_0/0.5)]"
    />,
    document.body,
  )
}
