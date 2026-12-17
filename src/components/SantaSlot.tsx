import { useEffect, useRef, useState } from 'react'
import { Dices } from 'lucide-react'
import { SANTAS } from '@/lib/peresNoel'
import { findEgg } from '@/lib/eggs'
import { trackStat } from '@/lib/stats'

/**
 * « Qui est ton père Noël ? » : les six visages défilent comme une machine à sous, puis
 * s'arrêtent sur « ??? ». Pure plaisanterie : le vrai nom ne quitte jamais le serveur.
 */
export function SantaSlot() {
  const [spin, setSpin] = useState<'idle' | 'running' | 'done'>('idle')
  const [i, setI] = useState(0)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const go = () => {
    trackStat('slot_spin')
    findEgg('machine')
    setSpin('running')
    let n = 0
    // ralentit peu à peu, comme une vraie machine à sous
    const step = () => {
      n++
      setI((v) => (v + 1) % SANTAS.length)
      if (n < 18) timer.current = window.setTimeout(step, 50 + n * n * 1.4)
      else setSpin('done')
    }
    step()
  }

  return (
    <div className="mt-2 flex items-center gap-3 border border-christmas-gold/30 bg-christmas-night/40 p-2">
      <div className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-christmas-gold bg-christmas-night">
        {spin === 'done' ? (
          <span className="font-display text-2xl font-black text-christmas-gold">???</span>
        ) : (
          <img
            src={SANTAS[i]}
            alt=""
            className={
              spin === 'running'
                ? 'size-full object-cover blur-[1px]'
                : 'size-full object-cover opacity-60 grayscale'
            }
          />
        )}
      </div>
      <div className="min-w-0 text-sm">
        <p className="font-semibold">Qui est ton père Noël ?</p>
        {spin === 'done' ? (
          <p className="text-moon/80">
            Secret jusqu’au jour J. Même cette machine ne le sait pas : le nom ne quitte jamais le
            serveur.{' '}
            <button
              type="button"
              onClick={go}
              className="font-semibold text-christmas-gold underline"
            >
              Relancer
            </button>
          </p>
        ) : (
          <button
            type="button"
            onClick={go}
            disabled={spin === 'running'}
            className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs font-bold text-christmas-gold uppercase disabled:opacity-60"
          >
            <Dices className="size-4" aria-hidden="true" />
            {spin === 'running' ? 'Ça tourne…' : 'Tenter de deviner'}
          </button>
        )}
      </div>
    </div>
  )
}
