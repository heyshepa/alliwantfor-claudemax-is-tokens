import { useEffect, useState } from 'react'
import { Lock, X } from 'lucide-react'
import { useToast } from '@/components/Toaster'
import { EGGS, useEggs } from '@/lib/eggs'
import { cn } from '@/lib/utils'

/** Petite chaussette dans le pied de page : « 3 / 18 easter eggs », et la liste au clic. */
export function EggCounter() {
  const found = useEggs()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [pop, setPop] = useState(0)

  useEffect(() => {
    const on = (e: Event) => {
      const egg = EGGS.find((x) => x.id === (e as CustomEvent<string>).detail)
      if (!egg) return
      setPop((p) => p + 1)
      // le message de l'easter egg lui-même passe d'abord
      setTimeout(() => toast(`Easter egg trouvé : ${egg.name}.`), 900)
    }
    window.addEventListener('santa:egg', on)
    return () => window.removeEventListener('santa:egg', on)
  }, [toast])
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open])

  const all = found.length === EGGS.length
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Easter eggs trouvés : ${found.length} sur ${EGGS.length}`}
        className="inline-flex items-center gap-1 align-middle hover:text-christmas-gold"
      >
        <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
          <path
            d="M8 2h7v9l4 3.5a3.5 3.5 0 0 1-4.6 5.2L7.6 14A3 3 0 0 1 7 12V2z"
            fill="var(--color-christmas-red)"
          />
          <path d="M7 2h9v3H7z" fill="var(--color-christmas-snow)" />
        </svg>
        <span
          key={pop}
          className={cn('tabular-nums', pop > 0 && 'animate-shake text-christmas-gold')}
        >
          {found.length}/{EGGS.length}
        </span>
        <span className="hidden sm:inline">easter eggs</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Easter eggs"
          className="fixed inset-0 z-[85] grid place-items-center overflow-auto bg-christmas-night/80 p-3 text-left font-sans text-sm backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg animate-rise border-[3px] border-christmas-night bg-christmas-snow p-4 text-christmas-night shadow-[7px_7px_0_var(--color-christmas-gold)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-1 flex items-center gap-3">
              <h2 className="font-display text-2xl font-black">Chaussettes cachées</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fermer"
                className="ml-auto grid size-9 place-items-center border-2 border-christmas-night/30 hover:bg-christmas-night/5"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <p className="mb-2 font-mono text-xs">
              {all
                ? 'Tout trouvé. Le père Noël est impressionné.'
                : `${found.length} sur ${EGGS.length} trouvés. Les autres ont un indice.`}
            </p>
            <div className="mb-3 h-2 bg-christmas-night/10">
              <div
                className="h-full bg-christmas-red transition-[width] duration-500"
                style={{ width: `${(found.length / EGGS.length) * 100}%` }}
              />
            </div>
            <ul className="grid max-h-[60vh] gap-1 overflow-auto pr-1">
              {EGGS.map((egg) => {
                const ok = found.includes(egg.id)
                return (
                  <li
                    key={egg.id}
                    className={cn(
                      'flex items-start gap-2 border px-2 py-1.5',
                      ok
                        ? 'border-christmas-green/40 bg-christmas-green/10'
                        : 'border-christmas-night/15',
                    )}
                  >
                    {ok ? (
                      <span className="mt-0.5 size-4 shrink-0 rounded-full bg-christmas-green" />
                    ) : (
                      <Lock className="mt-0.5 size-4 shrink-0 opacity-50" aria-hidden="true" />
                    )}
                    <span>
                      <span className="font-semibold">{ok ? egg.name : '???'}</span>
                      {!ok && <span className="block text-xs opacity-70">{egg.hint}</span>}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      )}
    </>
  )
}
