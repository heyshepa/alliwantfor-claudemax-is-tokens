import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useToast } from '@/components/Toaster'
import { cn } from '@/lib/utils'
import { LauncherGame } from '@/components/LauncherGame'

const POSITIONS = [
  'top-2 left-[5%]',
  'top-2 left-[23%]',
  'top-2 left-[41%]',
  'top-2 left-[59%]',
  'top-2 left-[77%]',
  'top-[3.5rem] left-[5%]',
  'top-[3.5rem] left-[23%]',
  'top-[3.5rem] left-[41%]',
  'top-[3.5rem] left-[59%]',
  'top-[3.5rem] left-[77%]',
] as const
const COLUMNS_PER_BAND = POSITIONS.length / 2
const CLEARANCE = 12
const TOP_BAND_BOTTOM = 112

const MESSAGES = [
  'Raté ! Réessaie.',
  'Trop lent. Encore !',
  'Presque… mais non.',
  'Le cadeau se sauve. Réessaie !',
  'Toujours pas. Clique plus vite !',
]

function safePositions() {
  const width = window.innerWidth
  const height = window.innerHeight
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
  document.body.append(probe)
  const safe = POSITIONS.map((className, index) => {
    probe.className = `fixed invisible pointer-events-none size-14 ${className}`
    const gift = probe.getBoundingClientRect()
    return gift.left >= 0 &&
      gift.right <= width &&
      gift.top >= 0 &&
      gift.bottom <= Math.min(TOP_BAND_BOTTOM, height / 2) &&
      obstacles.every(
        (rect) =>
          gift.right + CLEARANCE < rect.left ||
          gift.left - CLEARANCE > rect.right ||
          gift.bottom + CLEARANCE < rect.top ||
          gift.top - CLEARANCE > rect.bottom,
      )
      ? index
      : -1
  }).filter((index) => index !== -1)
  probe.remove()
  return safe
}

function nextPosition(current: number) {
  const safe = safePositions().filter((index) => index !== current)
  const nearby = safe.filter(
    (index) =>
      Math.floor(index / COLUMNS_PER_BAND) === Math.floor(current / COLUMNS_PER_BAND) &&
      Math.abs((index % COLUMNS_PER_BAND) - (current % COLUMNS_PER_BAND)) === 1,
  )
  const sameBand = safe.filter(
    (index) => Math.floor(index / COLUMNS_PER_BAND) === Math.floor(current / COLUMNS_PER_BAND),
  )
  const choices = nearby.length ? nearby : sameBand.length ? sameBand : safe
  return choices.length ? choices[Math.floor(Math.random() * choices.length)] : current
}

export function ChaseGift() {
  const toast = useToast()
  const [ready, setReady] = useState(false)
  const [visible, setVisible] = useState(false)
  const [position, setPosition] = useState(5)
  const [attempts, setAttempts] = useState(0)
  const [opened, setOpened] = useState(false)
  const [gameOpen, setGameOpen] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const safe = safePositions()
      if (safe.length) setPosition(safe[Math.floor(Math.random() * safe.length)])
      setReady(true)
    }, 2500)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (!ready || gameOpen) return
    const recheck = () => {
      const safe = safePositions()
      setVisible(safe.length > 0)
      if (safe.length) {
        setPosition((current) => (safe.includes(current) ? current : nextPosition(current)))
      }
    }
    recheck()
    window.addEventListener('resize', recheck)
    window.addEventListener('scroll', recheck, { passive: true })
    return () => {
      window.removeEventListener('resize', recheck)
      window.removeEventListener('scroll', recheck)
    }
  }, [ready, gameOpen])
  if (!visible) return null

  return createPortal(
    <>
      <button
        data-chase-gift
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
          POSITIONS[position],
        )}
      >
        {opened ? <OpenGift /> : <ClosedGift />}
      </button>
      {gameOpen && <LauncherGame onClose={() => setGameOpen(false)} />}
    </>,
    document.body,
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
