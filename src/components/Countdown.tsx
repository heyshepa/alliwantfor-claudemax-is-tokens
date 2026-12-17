import { useEffect, useState } from 'react'
import { Hourglass } from 'lucide-react'
import { cn } from '@/lib/utils'

const two = (n: number) => String(n).padStart(2, '0')

/** Compte à rebours menaçant affiché au-dessus de certaines énigmes. */
export function Countdown({ deadline }: { deadline: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [])
  const left = Math.max(0, Math.floor((deadline - now) / 1000))
  const h = Math.floor(left / 3600)
  const m = Math.floor((left % 3600) / 60)
  const s = left % 60
  const urgent = left < 10 * 60
  return (
    <div
      role="timer"
      aria-live="off"
      className={cn(
        'mb-3 flex items-center gap-3 border-4 border-christmas-red bg-christmas-red/8 p-2 sm:p-3',
        urgent && 'animate-shake',
      )}
    >
      <Hourglass
        className="size-7 shrink-0 text-christmas-red"
        strokeWidth={2.4}
        aria-hidden="true"
      />
      <div className="min-w-0">
        <p className="font-mono text-3xl font-black text-christmas-red tabular-nums sm:text-4xl">
          {two(h)}:{two(m)}:{two(s)}
        </p>
        <p className="font-semibold">
          {left > 0
            ? 'Si tu ne résous pas ça à temps, on sait qui n’aura pas de cadeau !'
            : 'Temps écoulé. On sait qui n’aura pas de cadeau.'}
        </p>
      </div>
    </div>
  )
}
