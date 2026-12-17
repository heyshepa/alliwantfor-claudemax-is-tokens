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
      className="group fixed bottom-8 left-1 z-30 flex animate-pop flex-col items-start outline-none sm:left-3"
    >
      {/* bulle au-dessus du diable, étroite pour ne pas recouvrir le contenu de la page */}
      <span className="relative mb-2 ml-2 w-36 border-2 border-christmas-night bg-christmas-snow px-2 py-1.5 text-left font-mono text-[11px] leading-snug font-bold text-christmas-night shadow-[3px_3px_0_var(--color-christmas-gold)] group-hover:bg-white group-focus-visible:outline-4 group-focus-visible:outline-christmas-gold sm:w-40 sm:text-xs">
        Ruiné pour les fêtes de fin d’année ? Je peux t’aider !
        {/* pointe de la bulle, tournée vers le diable */}
        <span
          aria-hidden="true"
          className="absolute -bottom-[7px] left-6 size-3 rotate-45 border-r-2 border-b-2 border-christmas-night bg-christmas-snow group-hover:bg-white"
        />
      </span>
      <span className="animate-env-float">
        <img
          src="/casino/mini-satan.webp"
          alt=""
          className="h-32 w-auto drop-shadow-[0_6px_18px_oklch(0.55_0.22_30/0.75)] transition-transform duration-300 ease-(--ease-back-out) group-hover:scale-110 group-hover:-rotate-3 group-focus-visible:scale-110 sm:h-44"
        />
      </span>
    </button>
  )
}
