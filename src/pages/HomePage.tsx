import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { useAuth, PageLoader } from '@/components/AuthProvider'
import { Envelope } from '@/components/Envelope'

const STEPS = [
  [
    'Réunir la famille',
    "Crée l'événement avec sa date, partage le lien d'invitation. Chacun s'inscrit de son côté.",
  ],
  [
    'Préparer le terrain',
    "Chacun coche ce qui lui fait plaisir, déclare en secret à qui il refuse d'offrir, et écrit son énigme.",
  ],
  ['Le tirage', "L'administrateur lance le tirage. Personne ne voit le résultat, pas même lui."],
  [
    'Résoudre pour révéler',
    'Tu reçois l’énigme de ton père Noël. Tant que tu ne la résous pas, il ignore à qui il offre.',
  ],
] as const

// Démo du geste signature : l'enveloppe s'ouvre au clic sur un destinataire d'exemple.
function EnvelopeDemo() {
  const [open, setOpen] = useState(false)
  return (
    <div className="animate-rise [animation-delay:150ms]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-pressed={open}
        aria-label={open ? 'Refermer l’enveloppe d’exemple' : 'Ouvrir l’enveloppe d’exemple'}
        className="block w-full cursor-pointer rounded-3xl pt-28 outline-none focus-visible:ring-2 focus-visible:ring-christmas-gold md:pt-40"
      >
        <Envelope open={open} tilt className="[--env-w:300px] md:[--env-w:500px]">
          <span className="text-xs text-ink-soft md:text-sm">Tu offres un cadeau à</span>
          <span className="mt-1 font-display text-2xl font-bold text-christmas-red md:text-4xl">
            Tante Odile
          </span>
          <span className="mt-1 text-[11px] text-ink-soft md:text-xs">
            Jardinage · Lecture · Thé
          </span>
        </Envelope>
      </button>
      <p className="mt-5 text-center text-sm text-moon">
        {open
          ? 'Voilà ce que voit un père Noël qui a mérité son destinataire.'
          : 'Touche l’enveloppe : c’est ce qui arrive quand l’énigme est résolue.'}
      </p>
    </div>
  )
}

export function HomePage() {
  const { user, loading } = useAuth()
  if (loading) return <PageLoader />
  if (user) return <Navigate to="/familles" replace />

  return (
    <div className="space-y-24 sm:space-y-32">
      <section className="grid items-center gap-6 pt-6 md:grid-cols-[1.1fr_1fr] md:gap-12 md:pt-14">
        <div className="animate-rise">
          <h1 className="font-display text-[clamp(2.6rem,6vw,4.75rem)] leading-[0.98] font-bold tracking-[-0.03em] text-white">
            Un père Noël chacun.
            <span className="mt-1 block text-christmas-gold italic">
              Encore <span className="whitespace-nowrap">faut-il</span> le mériter.
            </span>
          </h1>
          <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-moon">
            Le tirage au sort de pères Noël pour les familles trop nombreuses. Chaque père Noël
            cache le nom de son destinataire derrière une énigme : tant qu’elle n’est pas résolue,
            même lui ne sait pas à qui il offre.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link
              to="/inscription"
              className="inline-flex h-12 items-center rounded-xl glow-red px-6 font-semibold transition-[filter] hover:brightness-110"
            >
              Organiser le Noël de ma famille
            </Link>
            <Link
              to="/connexion"
              className="inline-flex h-12 items-center rounded-xl px-5 font-semibold text-moon transition-colors hover:text-white"
            >
              J’ai déjà un compte
            </Link>
          </div>
        </div>
        <EnvelopeDemo />
      </section>

      <section className="grid gap-10 md:grid-cols-[0.8fr_1.2fr]">
        <h2 className="font-display text-4xl leading-tight font-bold tracking-tight text-white sm:text-5xl">
          Quatre étapes,
          <br />
          zéro triche.
        </h2>
        <ol className="space-y-2">
          {STEPS.map(([title, text], i) => (
            <li
              key={title}
              className="grid grid-cols-[3.5rem_1fr] gap-4 border-t border-white/10 py-6 first:border-t-0 first:pt-0"
            >
              <span className="font-display text-4xl font-bold text-christmas-gold tabular-nums">
                {i + 1}
              </span>
              <div>
                <h3 className="text-lg font-semibold text-white">{title}</h3>
                <p className="mt-1 leading-relaxed text-moon">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-6 card-snow p-8 sm:grid-cols-[1fr_auto] sm:items-center sm:p-12">
        <div>
          <h2 className="font-display text-3xl font-bold tracking-tight">
            Et le cousin que personne ne veut ?
          </h2>
          <p className="mt-3 max-w-prose leading-relaxed text-ink-soft">
            Les refus sont toujours respectés. Si quelqu’un risque de rester sans cadeau,
            l’administrateur le voit avant le tirage et peut envoyer un appel à la bienveillance,
            sans jamais savoir qui a refusé qui.
          </p>
        </div>
        <Link
          to="/inscription"
          className="inline-flex h-12 items-center justify-center rounded-xl glow-red px-6 font-semibold"
        >
          Commencer
        </Link>
      </section>
    </div>
  )
}
