import { useEffect, useRef, useState, type ComponentType, type SVGProps } from 'react'
import {
  CalendarDays,
  Cigarette,
  Coffee,
  Cookie,
  Croissant,
  Clapperboard,
  Crosshair,
  Dices,
  Dog,
  Eye,
  Flame,
  Gamepad2,
  Gift,
  KeyRound,
  Lock,
  OctagonX,
  Rabbit,
  Radar,
  Search,
  Skull,
  Spade,
  Sparkles,
  Star,
  Target,
  Trophy,
  UserX,
  X,
  Zap,
} from 'lucide-react'
import { EGGS, useEggs, type EggId } from '@/lib/eggs'
import { cn } from '@/lib/utils'

type Icon = ComponentType<SVGProps<SVGSVGElement>>
type Rarity = 'commun' | 'rare' | 'légendaire'
type Group = 'Au clavier' | 'À la souris' | 'Dans l’appli' | 'Dans la neige' | 'La chasse'

/** Habillage de chaque succès : icône, famille et rareté. */
const META: Partial<Record<EggId, { icon: Icon; group: Group; rarity: Rarity }>> = {
  konami: { icon: Gamepad2, group: 'Au clavier', rarity: 'rare' },
  hohoho: { icon: Sparkles, group: 'Au clavier', rarity: 'commun' },
  avent: { icon: CalendarDays, group: 'Au clavier', rarity: 'commun' },
  stoppaques: { icon: OctagonX, group: 'Au clavier', rarity: 'rare' },
  cadeau: { icon: Gift, group: 'À la souris', rarity: 'commun' },
  'lance-noel': { icon: Target, group: 'À la souris', rarity: 'rare' },
  'lance-fouettard': { icon: Flame, group: 'À la souris', rarity: 'légendaire' },
  'pole-nord': { icon: Star, group: 'À la souris', rarity: 'rare' },
  radar: { icon: Radar, group: 'À la souris', rarity: 'commun' },
  credits: { icon: Clapperboard, group: 'À la souris', rarity: 'commun' },
  voleur: { icon: Search, group: 'À la souris', rarity: 'rare' },
  satan: { icon: Skull, group: 'À la souris', rarity: 'rare' },
  casino: { icon: Spade, group: 'À la souris', rarity: 'rare' },
  espion: { icon: Eye, group: 'Dans l’appli', rarity: 'commun' },
  machine: { icon: Dices, group: 'Dans l’appli', rarity: 'commun' },
  nicolas: { icon: UserX, group: 'Dans l’appli', rarity: 'rare' },
  'objet-clope': { icon: Cigarette, group: 'Dans la neige', rarity: 'commun' },
  'objet-croissant': { icon: Croissant, group: 'Dans la neige', rarity: 'commun' },
  'objet-cafe': { icon: Coffee, group: 'Dans la neige', rarity: 'commun' },
  'objet-crepe': { icon: Cookie, group: 'Dans la neige', rarity: 'rare' },
  lapin: { icon: Rabbit, group: 'La chasse', rarity: 'commun' },
  chasse: { icon: Crosshair, group: 'La chasse', rarity: 'rare' },
  'arme-secrete': { icon: KeyRound, group: 'La chasse', rarity: 'rare' },
  kaiju: { icon: Zap, group: 'La chasse', rarity: 'légendaire' },
  chien: { icon: Dog, group: 'La chasse', rarity: 'légendaire' },
}
/** Un easter egg ajouté sans badge ne doit jamais faire planter la page : badge par défaut. */
const DEFAULT_META = {
  icon: Gift as Icon,
  group: 'À la souris' as Group,
  rarity: 'commun' as Rarity,
}
const metaOf = (id: string) => META[id as EggId] ?? DEFAULT_META
const GROUPS: Group[] = ['Au clavier', 'À la souris', 'Dans l’appli', 'Dans la neige', 'La chasse']

/** Couleurs par rareté : vert sapin, rouge, or. */
const TIER: Record<Rarity, { badge: string; tag: string }> = {
  commun: {
    badge: 'bg-linear-to-b from-[oklch(0.62_0.13_155)] to-christmas-green text-white',
    tag: 'text-christmas-green',
  },
  rare: {
    badge: 'bg-linear-to-b from-[oklch(0.62_0.2_27)] to-christmas-red text-white',
    tag: 'text-christmas-red',
  },
  légendaire: {
    badge:
      'bg-linear-to-b from-[oklch(0.9_0.12_90)] to-christmas-gold text-christmas-night shadow-[0_0_18px_oklch(0.82_0.15_85/0.6)]',
    tag: 'text-[oklch(0.55_0.12_75)]',
  },
}

const RANKS = [
  { at: 0, name: 'Lutin stagiaire' },
  { at: 0.25, name: 'Lutin confirmé' },
  { at: 0.5, name: 'Chef des lutins' },
  { at: 0.75, name: 'Renne en chef' },
  { at: 1, name: 'Père Noël légendaire' },
]
const rankOf = (r: number) => RANKS.filter((x) => r >= x.at).at(-1)!.name

function Badge({ id, ok, size = 'md' }: { id: EggId; ok: boolean; size?: 'md' | 'lg' }) {
  const m = metaOf(id)
  const I = ok ? m.icon : Lock
  return (
    <span
      className={cn(
        'relative grid shrink-0 place-items-center rounded-full border-2',
        size === 'lg' ? 'size-14' : 'size-11',
        ok
          ? cn(TIER[m.rarity].badge, 'border-white/70')
          : 'border-christmas-night/15 bg-christmas-night/8 text-christmas-night/35',
      )}
    >
      <I className={size === 'lg' ? 'size-7' : 'size-5'} strokeWidth={2.4} aria-hidden="true" />
    </span>
  )
}

/** Anneau de progression : trophée au centre, arc doré qui se remplit. */
function Ring({ ratio }: { ratio: number }) {
  const r = 26
  const c = 2 * Math.PI * r
  return (
    <span className="relative grid size-16 shrink-0 place-items-center">
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeOpacity=".12"
          strokeWidth="6"
        />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="var(--color-christmas-gold)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - ratio)}
          className="transition-[stroke-dashoffset] duration-700 ease-(--ease-out-quint)"
        />
      </svg>
      <Trophy className="size-6 text-christmas-gold" strokeWidth={2.4} aria-hidden="true" />
    </span>
  )
}

/** Compteur du pied de page, liste des succès, et bandeau « Succès débloqué ». */
export function EggCounter() {
  const found = useEggs()
  const [open, setOpen] = useState(false)
  const [pop, setPop] = useState(0)
  const [unlocked, setUnlocked] = useState<{ id: EggId; key: number } | null>(null)
  const hideTimer = useRef(0)

  useEffect(() => {
    const on = (e: Event) => {
      const id = (e as CustomEvent<EggId>).detail
      if (!EGGS.some((x) => x.id === id)) return
      setPop((p) => p + 1)
      // le message de l'easter egg lui-même passe d'abord
      window.clearTimeout(hideTimer.current)
      hideTimer.current = window.setTimeout(() => {
        setUnlocked({ id, key: Date.now() })
        hideTimer.current = window.setTimeout(() => setUnlocked(null), 4200)
      }, 700)
    }
    window.addEventListener('santa:egg', on)
    return () => {
      window.removeEventListener('santa:egg', on)
      window.clearTimeout(hideTimer.current)
    }
  }, [])
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open])

  const total = EGGS.length
  const ratio = found.length / total
  const all = found.length === total
  const egg = unlocked && EGGS.find((x) => x.id === unlocked.id)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Succès : ${found.length} sur ${total}`}
        className="inline-flex items-center gap-1.5 rounded-full border border-christmas-gold/30 bg-christmas-gold/8 py-0.5 pr-2 pl-1 align-middle transition-colors hover:border-christmas-gold/70 hover:text-christmas-gold"
      >
        <Trophy className="size-3.5 text-christmas-gold" strokeWidth={2.6} aria-hidden="true" />
        <span
          key={pop}
          className={cn('font-bold tabular-nums', pop > 0 && 'animate-shake text-christmas-gold')}
        >
          {found.length}/{total}
        </span>
        <span className="hidden sm:inline">succès</span>
      </button>

      {/* bandeau façon console de jeu */}
      {egg && unlocked && (
        <div
          key={unlocked.key}
          role="status"
          className="pointer-events-none fixed top-4 left-1/2 z-[95] w-[min(92vw,380px)] -translate-x-1/2 animate-rise"
        >
          <div className="relative flex items-center gap-3 overflow-hidden rounded-full border-2 border-christmas-gold bg-christmas-night py-2 pr-5 pl-2 text-left font-sans text-christmas-snow shadow-[0_10px_30px_oklch(0.1_0.05_260/.6),0_0_24px_oklch(0.82_0.15_85/.35)]">
            <span className="absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 animate-seal-shine bg-linear-to-r from-transparent via-white/20 to-transparent" />
            <Badge id={egg.id} ok size="lg" />
            <span className="min-w-0">
              <span className="block font-mono text-[11px] font-bold tracking-wide text-christmas-gold uppercase">
                Succès débloqué · {found.length}/{total}
              </span>
              <span className="block truncate font-display text-lg leading-tight font-black">
                {egg.name}
              </span>
            </span>
          </div>
        </div>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Succès"
          className="fixed inset-0 z-[85] grid place-items-center overflow-auto bg-christmas-night/80 p-3 text-left font-sans text-sm backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-2xl animate-rise flex-col overflow-hidden border-[3px] border-christmas-night bg-christmas-snow text-christmas-night shadow-[7px_7px_0_var(--color-christmas-gold)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* en-tête : rang et progression */}
            <div className="flex items-center gap-3 bg-christmas-night p-3 text-christmas-snow sm:p-4">
              <Ring ratio={ratio} />
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[11px] font-bold tracking-wide text-christmas-gold uppercase">
                  Chaussettes cachées · rang
                </p>
                <h2 className="font-display text-2xl leading-tight font-black sm:text-3xl">
                  {rankOf(ratio)}
                </h2>
                <p className="text-moon">
                  {all
                    ? 'Tout trouvé. Le père Noël est impressionné.'
                    : `${found.length} succès sur ${total} · ${Math.round(ratio * 100)} %`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fermer"
                className="grid size-9 shrink-0 place-items-center self-start rounded-full border-2 border-white/25 hover:bg-white/10"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-auto p-3 sm:p-4">
              {GROUPS.map((g) => {
                const list = EGGS.filter((x) => metaOf(x.id).group === g)
                const n = list.filter((x) => found.includes(x.id)).length
                return (
                  <section key={g} className="mb-4 last:mb-0">
                    <h3 className="mb-2 flex items-baseline gap-2 font-mono text-xs font-bold uppercase">
                      {g}
                      <span className="font-normal tabular-nums opacity-60">
                        {n}/{list.length}
                      </span>
                    </h3>
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {list.map((x) => {
                        const ok = found.includes(x.id)
                        const m = metaOf(x.id)
                        return (
                          <li
                            key={x.id}
                            className={cn(
                              'flex items-center gap-3 rounded-xl border-2 p-2 transition-colors',
                              ok
                                ? 'border-christmas-night/10 bg-white shadow-[0_2px_0_oklch(0.2_0.05_260/.08)]'
                                : 'border-dashed border-christmas-night/15',
                            )}
                          >
                            <Badge id={x.id} ok={ok} />
                            <span className="min-w-0">
                              <span
                                className={cn(
                                  'block leading-tight font-semibold',
                                  !ok && 'opacity-60',
                                )}
                              >
                                {ok ? x.name : '???'}
                              </span>
                              <span className="block text-xs leading-snug opacity-70">
                                {x.hint}
                              </span>
                              <span
                                className={cn(
                                  'mt-0.5 block font-mono text-[10px] font-bold uppercase',
                                  ok ? TIER[m.rarity].tag : 'opacity-40',
                                )}
                              >
                                {m.rarity}
                              </span>
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
