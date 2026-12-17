// Le petit diable démarcheur (chaussette cachée du mode enfer) : en bas à gauche des pages,
// il propose de se refaire au blackjack. Un clic mène au casino des Enfers (/casino).
// C'est notre croupier en version chibi (public/casino/mini-satan.webp, généré par IA).
import { useLocation, useNavigate } from 'react-router'
import { useHellMode } from '@/lib/hellMode'

// Pages où il ne se montre pas : le casino (il y est déjà) et la connexion.
const HIDDEN_ON = ['/casino', '/connexion']

export function HellDealer() {
  const hell = useHellMode()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  if (!hell || HIDDEN_ON.includes(pathname)) return null
  return (
    <button
      type="button"
      onClick={() => navigate('/casino')}
      className="group fixed bottom-8 left-1 z-30 flex animate-pop items-start outline-none sm:left-3"
    >
      <span className="animate-env-float">
        <img
          src="/casino/mini-satan.webp"
          alt=""
          className="h-32 w-auto drop-shadow-[0_6px_18px_oklch(0.55_0.22_30/0.75)] transition-transform duration-300 ease-(--ease-back-out) group-hover:scale-110 group-hover:-rotate-3 group-focus-visible:scale-110 sm:h-44"
        />
      </span>
      <span className="relative mt-3 -ml-2 max-w-[10.5rem] border-2 border-christmas-night bg-christmas-snow px-2 py-1.5 text-left font-mono text-[11px] leading-snug font-bold text-christmas-night shadow-[3px_3px_0_var(--color-christmas-gold)] group-hover:bg-white group-focus-visible:outline-4 group-focus-visible:outline-christmas-gold sm:mt-5 sm:max-w-[13rem] sm:text-xs">
        Ruiné pour les fêtes de fin d’année ? Je peux t’aider !
        {/* pointe de la bulle, tournée vers le diable */}
        <span
          aria-hidden="true"
          className="absolute top-3 -left-[7px] size-3 rotate-45 border-b-2 border-l-2 border-christmas-night bg-christmas-snow group-hover:bg-white"
        />
      </span>
    </button>
  )
}
