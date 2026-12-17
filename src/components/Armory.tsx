// Armurerie anti-lapins : s'ouvre quand un lapin de Pâques débarque (voir Bunny.tsx).
// On choisit une arme parmi les 204 (12 armes de base × 17 effets, src/lib/weapons.ts), on vise
// et on tire sur tout l'écran ; Échap ou « Ranger » pour retrouver la souris normale.
import { useMemo, useState } from 'react'
import { Bomb, Crosshair, Flame, Minus, Rabbit, Search, X, Zap } from 'lucide-react'
import { BASES, WEAPONS, type Kind, type Weapon } from '@/lib/weapons'
import { cn } from '@/lib/utils'

const ICON: Record<Kind, typeof Crosshair> = {
  hitscan: Crosshair,
  explode: Bomb,
  stream: Flame,
  beam: Zap,
}

type Props = {
  weapon: Weapon | null
  onPick: (w: Weapon | null) => void
  open: boolean
  onOpen: (open: boolean) => void
  alive: number
  kills: number
}

export function Armory({ weapon, onPick, open, onOpen, alive, kills }: Props) {
  const [q, setQ] = useState('')
  const [base, setBase] = useState<string | null>(null)
  const list = useMemo(() => {
    const words = q
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .split(/\s+/)
      .filter(Boolean)
    return WEAPONS.filter((w) => {
      if (base && w.base.id !== base) return false
      const n = w.name.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
      return words.every((x) => n.includes(x))
    })
  }, [q, base])

  if (!open)
    return (
      <button
        type="button"
        onClick={() => onOpen(true)}
        className="fixed right-3 bottom-3 z-[70] flex items-center gap-2 border-2 border-christmas-gold bg-christmas-night px-3 py-2 text-sm font-semibold text-christmas-snow shadow-[4px_4px_0_var(--color-christmas-red)] transition-transform duration-150 hover:-translate-y-0.5"
      >
        <Crosshair className="size-4 text-christmas-gold" aria-hidden="true" />
        {weapon ? weapon.name : `Armurerie (${WEAPONS.length})`}
      </button>
    )

  return (
    <section
      aria-label="Armurerie anti-lapins"
      className="fixed right-3 bottom-3 z-[70] flex max-h-[min(560px,calc(100svh-24px))] w-[min(340px,calc(100vw-24px))] animate-rise flex-col border-2 border-christmas-gold bg-christmas-night text-christmas-snow shadow-[5px_5px_0_var(--color-christmas-red)]"
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-christmas-gold/30 px-3 py-2.5">
        <Rabbit className="size-4 text-christmas-gold" aria-hidden="true" />
        <h2 className="flex-1 font-display text-base leading-none font-bold">
          Armurerie anti-lapins
        </h2>
        <span className="text-xs text-christmas-snow/70 tabular-nums">
          {alive} en vie · {kills} abattus
        </span>
        <button
          type="button"
          onClick={() => onOpen(false)}
          aria-label="Réduire l'armurerie"
          className="grid size-7 place-items-center text-christmas-snow/80 hover:text-christmas-gold"
        >
          <Minus className="size-4" />
        </button>
      </header>

      <div className="flex shrink-0 items-center gap-2 px-3 pt-2.5">
        <p className="min-w-0 flex-1 truncate text-sm">
          {weapon ? (
            <>
              <span className="text-christmas-snow/60">En main : </span>
              <b style={{ color: weapon.color }}>{weapon.name}</b>
            </>
          ) : (
            <span className="text-christmas-snow/70">Choisis une arme, puis vise un lapin.</span>
          )}
        </p>
        {weapon && (
          <button
            type="button"
            onClick={() => onPick(null)}
            className="flex shrink-0 items-center gap-1 border border-christmas-snow/30 px-2 py-1 text-xs font-semibold hover:border-christmas-gold hover:text-christmas-gold"
          >
            <X className="size-3.5" aria-hidden="true" />
            Ranger (Échap)
          </button>
        )}
      </div>

      <label className="mx-3 mt-2.5 flex shrink-0 items-center gap-2 border border-christmas-snow/25 bg-black/25 px-2.5 py-1.5 focus-within:border-christmas-gold">
        <Search className="size-4 text-christmas-snow/60" aria-hidden="true" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={`Chercher parmi ${WEAPONS.length} armes`}
          className="w-full bg-transparent text-sm text-christmas-snow outline-none placeholder:text-christmas-snow/45"
        />
      </label>

      <div className="mt-2 flex shrink-0 [scrollbar-width:thin] gap-1.5 overflow-x-auto px-3 pb-1.5">
        {[{ id: null, name: 'Toutes' }, ...BASES].map((b) => (
          <button
            key={b.id ?? 'all'}
            type="button"
            onClick={() => setBase(b.id)}
            className={cn(
              'shrink-0 border px-2 py-0.5 text-xs whitespace-nowrap transition-colors duration-150',
              base === b.id
                ? 'border-christmas-gold bg-christmas-gold text-christmas-night'
                : 'border-christmas-snow/25 hover:border-christmas-gold',
            )}
          >
            {b.name}
          </button>
        ))}
      </div>

      <ul className="min-h-0 flex-1 [scrollbar-width:thin] overflow-y-auto px-2 pb-2">
        {list.map((w) => {
          const Icon = ICON[w.kind]
          const on = weapon?.id === w.id
          return (
            <li key={w.id}>
              <button
                type="button"
                onClick={() => onPick(w)}
                aria-pressed={on}
                className={cn(
                  'flex w-full items-center gap-2.5 px-2 py-1.5 text-left text-sm transition-colors duration-100',
                  on ? 'bg-christmas-gold/20' : 'hover:bg-white/8',
                )}
              >
                <Icon className="size-4 shrink-0" style={{ color: w.color }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{w.name}</span>
                <span className="shrink-0 text-[11px] text-christmas-snow/55 tabular-nums">
                  {w.dmg * w.pellets} dég · {Math.round(60000 / w.rate)}/min
                </span>
              </button>
            </li>
          )
        })}
        {!list.length && (
          <li className="px-2 py-4 text-center text-sm text-christmas-snow/60">
            Aucune arme ne porte ce nom.
          </li>
        )}
      </ul>
    </section>
  )
}
