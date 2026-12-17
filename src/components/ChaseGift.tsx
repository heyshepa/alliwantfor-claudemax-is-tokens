import { useEffect, useState } from 'react'
import { useToast } from '@/components/Toaster'
import { cn } from '@/lib/utils'
import { LauncherGame } from '@/components/LauncherGame'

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
  const [opened, setOpened] = useState(false)
  const [gameOpen, setGameOpen] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 2500)
    return () => window.clearTimeout(timer)
  }, [])
  if (!visible) return null

  return (
    <>
      <button
        type="button"
        aria-label={
          opened ? 'Jouer au lancer du père Noël' : `Attraper le cadeau, essai ${attempts + 1}`
        }
        onClick={() => {
          if (opened) {
            setGameOpen(true)
            return
          }
          if (Math.random() < 0.5) {
            setPosition(nextPosition)
            toast(MESSAGES[attempts % MESSAGES.length])
            setAttempts(attempts + 1)
          } else {
            setOpened(true)
            setGameOpen(true)
          }
        }}
        className={cn(
          'fixed z-40 grid size-14 animate-pop place-items-center border-0 bg-transparent p-0 drop-shadow-[3px_4px_0_var(--color-christmas-night)] motion-reduce:animate-none',
          !opened && 'cursor-pointer hover:scale-110 active:scale-90',
          POSITIONS[position].className,
        )}
      >
        {opened ? <OpenGift /> : <ClosedGift />}
      </button>
      {gameOpen && <LauncherGame onClose={() => setGameOpen(false)} />}
    </>
  )
}

function ClosedGift() {
  return (
    <svg viewBox="0 0 64 64" className="size-14" aria-hidden="true">
      <path
        d="M9 27h46v31H9z"
        fill="var(--color-christmas-red)"
        stroke="var(--color-christmas-night)"
        strokeWidth="2"
      />
      <path
        d="M5 19h54v12H5z"
        fill="var(--color-christmas-gold)"
        stroke="var(--color-christmas-night)"
        strokeWidth="2"
      />
      <path d="M28 19h8v39h-8z" fill="var(--color-christmas-gold)" />
      <path
        d="M31 19C13 20 14 7 23 8c5 0 8 11 8 11Zm2 0C51 20 50 7 41 8c-5 0-8 11-8 11Z"
        fill="var(--color-christmas-green)"
        stroke="var(--color-christmas-night)"
        strokeWidth="2"
      />
    </svg>
  )
}

function OpenGift() {
  return (
    <svg viewBox="0 0 64 64" className="size-14" aria-hidden="true">
      <path
        d="M9 30h46v28H9z"
        fill="var(--color-christmas-red)"
        stroke="var(--color-christmas-night)"
        strokeWidth="2"
      />
      <path d="M9 30h46l-8 8H17z" fill="var(--color-christmas-night)" />
      <path d="M28 38h8v20h-8z" fill="var(--color-christmas-gold)" />
      <g transform="rotate(-17 29 17)">
        <path
          d="M4 12h54v12H4z"
          fill="var(--color-christmas-gold)"
          stroke="var(--color-christmas-night)"
          strokeWidth="2"
        />
        <path d="M28 12h8v12h-8z" fill="var(--color-christmas-green)" />
      </g>
      <path
        d="M32 10C14 11 16 1 24 2c5 0 8 8 8 8Zm1 0C51 11 49 1 41 2c-5 0-8 8-8 8Z"
        fill="var(--color-christmas-green)"
        stroke="var(--color-christmas-night)"
        strokeWidth="2"
      />
    </svg>
  )
}
