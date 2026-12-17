import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { SANTAS } from '@/lib/peresNoel'
import { findEgg } from '@/lib/eggs'
import { trackStat } from '@/lib/stats'
import { cn } from '@/lib/utils'

// Calendrier de l'Avent caché (taper « avent ») : 24 cases, chacune cache un des pères Noël de
// l'équipe et une petite phrase. On n'ouvre que les cases jusqu'à la date du jour.
const DAYS = [
  'a déjà mangé tous les chocolats du calendrier.',
  'a perdu la liste. Encore.',
  'cherche toujours le bouton « annuler le tirage ».',
  'a confondu le sapin avec un portemanteau.',
  'répète son « Ho ho ho » devant le miroir.',
  'a été vu en train de secouer les cadeaux.',
  'refuse de descendre par la cheminée sans casque.',
  'a mis des chaussettes dans le lave-vaisselle.',
  'jure que le renne au nez rouge est un mythe.',
  'a été pris la main dans le sac (de cadeaux).',
  'tente de résoudre sa propre énigme.',
  'a acheté un GPS pour le traîneau. Il ne s’en sert pas.',
  'a demandé un cadeau à lui-même. Refusé.',
  's’est coincé dans la cheminée. Il va bien.',
  'a goûté tous les biscuits. Pour la science.',
  'chuchote aux lutins de faire grève.',
  'a emballé le chat. Le chat n’a pas aimé.',
  'confond toujours « gauche » et « droite » en vol.',
  'a perdu une moufle au-dessus de Colmar.',
  's’entraîne au lancer de cadeaux.',
  'a scotché sa barbe. Elle tient mieux.',
  'fait des heures sup’ au Pôle Nord.',
  'vérifie la liste. Deux fois. Trois fois.',
  'est prêt. Enfin presque. Bon, joyeux Noël.',
]
const KEY = 'sss:avent' // cases ouvertes (préférence d'affichage)

function openable(n: number, now = new Date()) {
  const m = now.getMonth()
  return (m === 11 && now.getDate() >= n) || m === 0
}

export function AdventCalendar({ onClose }: { onClose: () => void }) {
  useEffect(() => findEgg('avent'), [])
  const [opened, setOpened] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || '[]')
    } catch {
      return []
    }
  })
  const [shake, setShake] = useState(0)
  const [locked, setLocked] = useState(0) // dernière case refusée, pour le message
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  const open = (n: number) => {
    if (!openable(n)) {
      setShake(n)
      setLocked(n)
      return
    }
    const next = opened.includes(n) ? opened : [...opened, n]
    if (!opened.includes(n)) trackStat('advent_open')
    setOpened(next)
    localStorage.setItem(KEY, JSON.stringify(next))
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Calendrier de l’Avent"
      className="fixed inset-0 z-[85] grid place-items-center overflow-auto bg-christmas-night/80 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl animate-rise border-[3px] border-christmas-night bg-christmas-red p-3 shadow-[7px_7px_0_var(--color-christmas-gold)] sm:p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center gap-3 text-white">
          <h2 className="font-display text-2xl font-black sm:text-3xl">
            Le calendrier des pères Noël
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le calendrier"
            className="ml-auto grid size-9 place-items-center border-2 border-white/60 hover:bg-white/10"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <ol className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {DAYS.map((line, i) => {
            const n = i + 1
            const isOpen = opened.includes(n)
            return (
              <li key={n}>
                <button
                  type="button"
                  onClick={() => open(n)}
                  aria-label={isOpen ? `Jour ${n} : un père Noël ${line}` : `Ouvrir la case ${n}`}
                  className={cn(
                    'relative aspect-square w-full overflow-hidden border-2 border-christmas-gold text-left [perspective:600px]',
                    !isOpen && 'bg-christmas-green hover:brightness-110',
                    shake === n && 'animate-shake',
                  )}
                  onAnimationEnd={() => setShake(0)}
                >
                  {isOpen ? (
                    <>
                      <img
                        src={SANTAS[i % SANTAS.length]}
                        alt=""
                        className="absolute inset-0 size-full object-cover"
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-christmas-night/85 p-1 text-[10px] leading-tight text-white sm:text-[11px]">
                        Ce père Noël {line}
                      </span>
                    </>
                  ) : (
                    <span className="grid size-full place-items-center font-display text-3xl font-black text-christmas-gold">
                      {n}
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ol>
        <p className="mt-3 font-mono text-xs text-white/80">
          Une case par jour : pas de triche, même ici.{' '}
          {locked ? `Case ${locked} : pas avant le ${locked} décembre.` : ''}
        </p>
      </div>
    </div>
  )
}
