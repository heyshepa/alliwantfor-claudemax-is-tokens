// « Santa » dans le logo : chaque lettre se déplace à la souris ou au doigt. Remettre les
// lettres dans l'ordre « Satan » fait basculer tout le site en mode enfer ; revenir à « Santa »
// rallume Noël. Au clavier : Tab jusqu'à une lettre, puis flèches gauche / droite.
import { useRef, useState } from 'react'
import { switchHellMode, useHellMode } from '@/lib/hellMode'
import { useToast } from '@/components/Toaster'
import { cn } from '@/lib/utils'
import { trackStat } from '@/lib/stats'

const LETTERS = ['S', 'a', 'n', 't', 'a']
const SANTA = [0, 1, 2, 3, 4]
const SATAN = [0, 1, 3, 4, 2]
const word = (order: number[]) => order.map((i) => LETTERS[i]).join('')

export function LogoWord() {
  const hell = useHellMode()
  const toast = useToast()
  const [order, setOrder] = useState(() => (hell ? SATAN : SANTA))
  // Mode changé ailleurs (chasse aux lapins) : les lettres suivent
  const [seen, setSeen] = useState(hell)
  if (seen !== hell) {
    setSeen(hell)
    setOrder(hell ? SATAN : SANTA)
  }
  const [drag, setDrag] = useState<{ id: number; dx: number } | null>(null)
  const start = useRef({ x: 0, mids: [] as number[], from: 0 })
  const refs = useRef<(HTMLSpanElement | null)[]>([])

  const commit = (next: number[]) => {
    setOrder(next)
    const w = word(next)
    if (w === 'Satan' && !hell) {
      trackStat('hell_toggle')
      switchHellMode(true, () =>
        toast('Super Secret Satan. Bienvenue en enfer : ici, même les lutins brûlent.'),
      )
    } else if (w === 'Santa' && hell) {
      trackStat('hell_toggle')
      switchHellMode(false, () =>
        toast('Ouf, Noël est revenu. Les pères Noël ont retrouvé leur auréole.'),
      )
    }
  }

  /** Position où tomberait la lettre tirée, d'après le milieu des autres lettres. */
  const slotFor = (x: number) => start.current.mids.filter((m) => x > m).length

  const onDown = (e: React.PointerEvent, id: number) => {
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    const from = order.indexOf(id)
    start.current = {
      x: e.clientX,
      from,
      mids: order
        .filter((o) => o !== id)
        .map((o) => {
          const r = refs.current[o]!.getBoundingClientRect()
          return r.left + r.width / 2
        }),
    }
    setDrag({ id, dx: 0 })
  }
  const onMove = (e: React.PointerEvent) => {
    if (!drag) return
    setDrag({ ...drag, dx: e.clientX - start.current.x })
  }
  const onUp = (e: React.PointerEvent) => {
    if (!drag) return
    const r = refs.current[drag.id]!.getBoundingClientRect()
    const slot = slotFor(r.left + r.width / 2)
    const rest = order.filter((o) => o !== drag.id)
    rest.splice(slot, 0, drag.id)
    setDrag(null)
    if (Math.abs(e.clientX - start.current.x) > 3) commit(rest)
  }
  const onKey = (e: React.KeyboardEvent, id: number) => {
    const i = order.indexOf(id)
    const j = e.key === 'ArrowLeft' ? i - 1 : e.key === 'ArrowRight' ? i + 1 : -1
    if (j < 0 || j >= order.length) return
    e.preventDefault()
    const next = [...order]
    ;[next[i], next[j]] = [next[j], next[i]]
    commit(next)
    requestAnimationFrame(() => refs.current[id]?.focus())
  }

  return (
    <span
      className="inline-flex font-display text-[15px] leading-none font-bold tracking-tight text-christmas-gold italic sm:text-xl"
      aria-label={word(order)}
      role="group"
    >
      {order.map((id) => (
        <span
          key={id}
          ref={(el) => {
            refs.current[id] = el
          }}
          tabIndex={0}
          aria-label={`Lettre ${LETTERS[id]} : flèches pour la déplacer`}
          onPointerDown={(e) => onDown(e, id)}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => setDrag(null)}
          onKeyDown={(e) => onKey(e, id)}
          className={cn(
            'relative cursor-grab touch-none rounded-sm px-[0.02em] outline-none select-none focus-visible:ring-2 focus-visible:ring-christmas-gold/60',
            drag?.id === id
              ? 'z-10 scale-125 cursor-grabbing drop-shadow-[0_4px_10px_oklch(0.1_0.05_30/.6)]'
              : 'transition-transform duration-200 ease-(--ease-out-quint) hover:-translate-y-0.5',
          )}
          style={drag?.id === id ? { translate: `${drag.dx}px 0` } : undefined}
        >
          {LETTERS[id]}
        </span>
      ))}
    </span>
  )
}
