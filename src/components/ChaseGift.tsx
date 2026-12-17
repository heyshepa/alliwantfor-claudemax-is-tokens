import { useEffect, useState } from 'react'
import { useToast } from '@/components/Toaster'
import { cn } from '@/lib/utils'

const POSITIONS = [
  { className: 'top-[18%] left-[8%]', x: 0.08, y: 0.18 },
  { className: 'top-[20%] right-[10%]', x: 0.9, y: 0.2 },
  { className: 'top-[38%] left-[42%]', x: 0.42, y: 0.38 },
  { className: 'top-[52%] right-[14%]', x: 0.86, y: 0.52 },
  { className: 'top-[60%] left-[11%]', x: 0.11, y: 0.6 },
  { className: 'bottom-[18%] right-[12%]', x: 0.88, y: 0.82 },
  { className: 'bottom-[19%] left-[39%]', x: 0.39, y: 0.81 },
  { className: 'top-[32%] left-[19%]', x: 0.19, y: 0.32 },
] as const

const MESSAGES = [
  'Raté ! Réessaie.',
  'Trop lent. Encore !',
  'Presque… mais non.',
  'Le cadeau se sauve. Réessaie !',
  'Toujours pas. Clique plus vite !',
]

function nextPosition(current: number) {
  const from = POSITIONS[current]
  const farEnough = POSITIONS.map((position, index) => ({ position, index })).filter(
    ({ position }) => Math.hypot(position.x - from.x, position.y - from.y) > 0.4,
  )
  return farEnough[Math.floor(Math.random() * farEnough.length)].index
}

export function ChaseGift() {
  const toast = useToast()
  const [visible, setVisible] = useState(false)
  const [position, setPosition] = useState(5)
  const [attempts, setAttempts] = useState(0)

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 2500)
    return () => window.clearTimeout(timer)
  }, [])

  if (!visible) return null

  return (
    <button
      type="button"
      aria-label={`Attraper le cadeau, essai ${attempts + 1}`}
      onClick={() => {
        setPosition(nextPosition)
        toast(MESSAGES[attempts % MESSAGES.length])
        setAttempts(attempts + 1)
      }}
      className={cn(
        'fixed z-40 grid size-14 animate-pop cursor-pointer place-items-center border-4 border-christmas-night bg-christmas-red text-3xl shadow-[5px_5px_0_var(--color-christmas-gold)] hover:scale-110 active:scale-90 motion-reduce:animate-none',
        POSITIONS[position].className,
      )}
    >
      <span aria-hidden="true">🎁</span>
      <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 border border-christmas-night bg-christmas-gold px-1 font-mono text-[10px] font-black whitespace-nowrap text-christmas-night uppercase">
        {attempts ? 'Encore !' : 'Attrape !'}
      </span>
    </button>
  )
}
