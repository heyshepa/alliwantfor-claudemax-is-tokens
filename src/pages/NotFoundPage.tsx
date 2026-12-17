import { useState } from 'react'
import { Link } from 'react-router'
import { SANTAS } from '@/lib/peresNoel'
import { findEgg } from '@/lib/eggs'
import { cn } from '@/lib/utils'

const ALIBIS = [
  'Innocent : il était coincé dans une cheminée.',
  'Innocent : il emballait des chaussettes.',
  'Innocent : les rennes confirment son alibi.',
  'Innocent : il comptait les biscuits.',
  'Innocent : il était en pause carotte.',
]
// hauteurs affichées au mur, en cm (pour le tapis d'identification)
const MARKS = [200, 180, 160, 140]

/** 404 : une page volée par un père Noël. Les six suspects sont alignés ; à toi de trouver. */
export function NotFoundPage() {
  const [culprit] = useState(() => Math.floor(Math.random() * SANTAS.length))
  const [picked, setPicked] = useState<number | null>(null)
  const found = picked === culprit

  return (
    <div className="mx-auto max-w-4xl animate-rise space-y-3 text-center">
      <h1 className="retro-title text-3xl font-black sm:text-5xl">Page introuvable</h1>
      <p className="text-moon">
        Un père Noël a volé cette page. Les suspects sont alignés : clique sur le coupable.
      </p>

      <div className="relative overflow-hidden border-[3px] border-christmas-night bg-[oklch(0.3_0.03_250)] px-3 pt-10 pb-3 shadow-[7px_7px_0_var(--color-christmas-gold)]">
        {/* traits de hauteur au mur */}
        {MARKS.map((cm, i) => (
          <div
            key={cm}
            aria-hidden="true"
            className="absolute inset-x-0 border-t border-dashed border-white/25 text-left font-mono text-[10px] text-white/50"
            style={{ top: `${14 + i * 20}%` }}
          >
            <span className="pl-1">{cm} cm</span>
          </div>
        ))}
        <ul className="relative grid grid-cols-3 gap-3 sm:grid-cols-6">
          {SANTAS.map((src, i) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => {
                  setPicked(i)
                  if (i === culprit) findEgg('voleur')
                }}
                disabled={found}
                aria-label={`Suspect numéro ${i + 1}`}
                className={cn(
                  'group w-full transition-transform hover:-translate-y-1 disabled:cursor-default',
                  picked === i && !found && 'animate-shake opacity-60',
                )}
              >
                <img
                  src={src}
                  alt=""
                  className={cn(
                    'aspect-square w-full border-4 object-cover',
                    found && i === culprit ? 'border-christmas-red' : 'border-christmas-snow',
                    found && i !== culprit && 'opacity-40 grayscale',
                  )}
                />
                <span className="mt-1 block bg-christmas-night px-1 py-0.5 font-mono text-xs font-bold text-christmas-snow">
                  N° {i + 1}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <p role="status" className="min-h-6 font-mono text-sm font-bold">
        {picked === null ? (
          ''
        ) : found ? (
          <span className="text-christmas-gold">
            Coupable ! Il rendra la page à Noël prochain. En attendant :
          </span>
        ) : (
          <span className="text-christmas-snow">{ALIBIS[picked % ALIBIS.length]}</span>
        )}
      </p>
      <Link
        to="/"
        className="inline-flex h-10 items-center glow-red px-4 font-mono font-bold uppercase"
      >
        Retour au sapin
      </Link>
    </div>
  )
}
