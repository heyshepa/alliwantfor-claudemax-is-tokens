import { useEffect, useRef, useState } from 'react'
import { findEgg } from '@/lib/eggs'
import { trackStat } from '@/lib/stats'
import { Gift } from 'lucide-react'
import { Btn, Card } from '@/components/kit'

// Le bureau secret des lutins (7 clics sur l'étoile du logo) : attrape un maximum de cadeaux.
type Drop = { id: number; x: number; dur: number; hue: number }

export function PoleNordPage() {
  useEffect(() => findEgg('pole-nord'), [])
  const [time, setTime] = useState(0)
  const [score, setScore] = useState(0)
  const [best, setBest] = useState(() => Number(localStorage.getItem('sss-best') || 0))
  const [drops, setDrops] = useState<Drop[]>([])
  const nextId = useRef(0)
  const playing = time > 0

  useEffect(() => {
    if (!playing) return
    const tick = setTimeout(() => setTime((t) => t - 1), 1000)
    return () => clearTimeout(tick)
  }, [time, playing])
  useEffect(() => {
    if (!playing) {
      setDrops([])
      if (score > best) {
        setBest(score)
        localStorage.setItem('sss-best', String(score))
      }
      return
    }
    const spawn = setInterval(() => {
      const id = nextId.current++
      setDrops((d) => [
        ...d,
        {
          id,
          x: 4 + Math.random() * 88,
          dur: 1.8 + Math.random() * 1.6,
          hue: [27, 155, 85][id % 3],
        },
      ])
      setTimeout(() => setDrops((d) => d.filter((x) => x.id !== id)), 4000)
    }, 420)
    return () => clearInterval(spawn)
  }, [playing]) // le record ne doit pas relancer la pluie de cadeaux

  return (
    <Card className="mx-auto max-w-2xl animate-rise">
      <h1 className="retro-title-card text-4xl font-black">Le bureau secret des lutins</h1>
      <p className="mt-2 text-ink-soft">
        Tu as trouvé une chaussette cachée. Ici, pas d’œufs : à Noël, on cache des chaussettes.
        Attrape un maximum de cadeaux avant que la cheminée ne refroidisse.
      </p>
      <div className="mt-6 flex items-center gap-6 font-display text-xl font-bold tabular-nums">
        <span>Cadeaux : {score}</span>
        <span className="text-christmas-red">{time}s</span>
        <span className="ml-auto text-base text-ink-soft">Record : {best}</span>
      </div>
      <div className="relative mt-4 h-80 overflow-hidden rounded-2xl bg-[linear-gradient(in_oklch_180deg,oklch(0.3_0.055_260),oklch(0.22_0.05_262))]">
        {!playing && (
          <div className="absolute inset-0 grid place-items-center">
            <Btn
              tone="gold"
              size="lg"
              onClick={() => {
                trackStat('pole_game')
                setScore(0)
                setTime(20)
              }}
            >
              {score ? 'Rejouer' : 'Commencer'}
            </Btn>
          </div>
        )}
        {drops.map((d) => (
          <button
            key={d.id}
            aria-label="Attraper le cadeau"
            className="absolute top-0 grid size-11 place-items-center rounded-xl text-white"
            style={{
              left: `${d.x}%`,
              background: `linear-gradient(in oklch 180deg, oklch(0.62 0.15 ${d.hue}), oklch(0.5 0.15 ${d.hue}))`,
              boxShadow: `inset 0 1px 0 oklch(1 0 0 / .3), 0 8px 16px -6px oklch(0.45 0.15 ${d.hue})`,
              animation: `fall ${d.dur}s linear forwards`,
            }}
            onPointerDown={() => {
              trackStat('pole_gift')
              setScore((s) => s + 1)
              setDrops((all) => all.filter((x) => x.id !== d.id))
            }}
          >
            <Gift className="size-5" strokeWidth={2.4} />
          </button>
        ))}
      </div>
      <p className="mt-4 text-[13px] text-ink-soft">
        Autres chaussettes cachées : le code des rennes (↑ ↑ ↓ ↓ ← → ← → B A), taper « hohoho »
        n’importe où, et un message dans la console.
      </p>
    </Card>
  )
}
