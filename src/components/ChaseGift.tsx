import { useEffect, useState, type RefObject } from 'react'
import { useToast } from '@/components/Toaster'
import { cn } from '@/lib/utils'
import { findEgg } from '@/lib/eggs'
import { trackStat } from '@/lib/stats'
import { LauncherGame } from '@/components/LauncherGame'

const POSITIONS = [
  'top-1 left-[5%]',
  'top-1 left-[23%]',
  'top-1 left-[41%]',
  'top-1 left-[59%]',
  'top-1 left-[77%]',
] as const
const CLEARANCE = 12

const MESSAGES = [
  'Raté ! Réessaie.',
  'Trop lent. Encore !',
  'Presque… mais non.',
  'Le cadeau se sauve. Réessaie !',
  'Toujours pas. Clique plus vite !',
]

function safePositions(container: HTMLElement) {
  const width = window.innerWidth
  const height = window.innerHeight
  const bounds = container.getBoundingClientRect()
  const obstacles = [
    ...document.querySelectorAll('button:not([data-chase-gift]), a[href], [role="button"]'),
  ]
    .map((element) => element.getBoundingClientRect())
    .filter(
      (rect) =>
        rect.width &&
        rect.height &&
        rect.right > 0 &&
        rect.left < width &&
        rect.bottom > 0 &&
        rect.top < height,
    )

  const probe = document.createElement('span')
  container.append(probe)
  const candidates = POSITIONS.map((className, index) => {
    probe.className = `absolute invisible pointer-events-none size-14 ${className}`
    const gift = probe.getBoundingClientRect()
    if (
      gift.left < bounds.left ||
      gift.right > bounds.right ||
      gift.top < bounds.top ||
      gift.bottom > bounds.bottom
    )
      return null
    const overlap = obstacles.reduce((total, rect) => {
      const x = Math.max(
        0,
        Math.min(gift.right + CLEARANCE, rect.right) - Math.max(gift.left - CLEARANCE, rect.left),
      )
      const y = Math.max(
        0,
        Math.min(gift.bottom + CLEARANCE, rect.bottom) - Math.max(gift.top - CLEARANCE, rect.top),
      )
      return total + x * y
    }, 0)
    return { index, overlap }
  }).filter((candidate) => candidate !== null)
  probe.remove()
  const clear = candidates.filter((candidate) => candidate.overlap === 0)
  const choices =
    clear.length > 1
      ? clear
      : candidates.sort((a, b) => a.overlap - b.overlap).slice(0, Math.min(3, candidates.length))
  return choices.map((candidate) => candidate.index)
}

function nextPosition(current: number, container: HTMLElement) {
  const safe = safePositions(container).filter((index) => index !== current)
  const nearby = safe.filter((index) => Math.abs(index - current) === 1)
  const choices = nearby.length ? nearby : safe
  return choices.length ? choices[Math.floor(Math.random() * choices.length)] : current
}

export function ChaseGift({ containerRef }: { containerRef: RefObject<HTMLElement | null> }) {
  const toast = useToast()
  const [ready, setReady] = useState(false)
  const [visible, setVisible] = useState(false)
  const [position, setPosition] = useState(2)
  const [attempts, setAttempts] = useState(0)
  const [opened, setOpened] = useState(false)
  const [gameOpen, setGameOpen] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const container = containerRef.current
      const safe = container ? safePositions(container) : []
      if (safe.length) setPosition(safe[Math.floor(Math.random() * safe.length)])
      setReady(true)
    }, 2500)
    return () => window.clearTimeout(timer)
  }, [containerRef])

  useEffect(() => {
    if (!ready || gameOpen) return
    const recheck = () => {
      const container = containerRef.current
      const safe = container ? safePositions(container) : []
      setVisible(safe.length > 0)
      if (container && safe.length) {
        setPosition((current) =>
          safe.includes(current) ? current : nextPosition(current, container),
        )
      }
    }
    recheck()
    window.addEventListener('resize', recheck)
    window.addEventListener('scroll', recheck, { passive: true })
    return () => {
      window.removeEventListener('resize', recheck)
      window.removeEventListener('scroll', recheck)
    }
  }, [ready, gameOpen, containerRef])
  if (!visible) return null

  return (
    <>
      <button
        data-chase-gift
        type="button"
        aria-label={
          opened ? 'Jouer au lancer du père Noël' : `Attraper le cadeau, essai ${attempts + 1}`
        }
        onClick={() => {
          trackStat('gift_click')
          findEgg('cadeau')
          if (opened) {
            setGameOpen(true)
            return
          }
          if (Math.random() < 0.5) {
            const container = containerRef.current
            if (container) setPosition((current) => nextPosition(current, container))
            toast(MESSAGES[attempts % MESSAGES.length])
            setAttempts(attempts + 1)
          } else {
            trackStat('gift_open')
            setOpened(true)
            setGameOpen(true)
          }
        }}
        className={cn(
          'absolute z-40 grid size-14 animate-pop place-items-center border-0 bg-transparent p-0 drop-shadow-[3px_4px_0_var(--color-christmas-night)] motion-reduce:animate-none',
          !opened && 'cursor-pointer hover:scale-110 active:scale-90',
          POSITIONS[position],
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
