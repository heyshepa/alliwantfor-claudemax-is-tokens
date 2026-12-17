import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const START = { x: 120, y: 390 }
const TARGET = { left: 398, right: 502, y: 210 }
const GRAVITY = 500
const RECORD_KEY = 'sss:chimney-record'

type Point = { x: number; y: number }
type Flight = Point & { vx: number; vy: number; time: number; trail: Point[] }
type Result = 'hit' | 'miss'

function step(current: Flight, dt: number): { flight: Flight; result?: Result } {
  const next: Flight = {
    x: current.x + current.vx * dt,
    y: current.y + current.vy * dt + (GRAVITY * dt * dt) / 2,
    vx: current.vx,
    vy: current.vy + GRAVITY * dt,
    time: current.time + dt,
    trail: [...current.trail, { x: current.x, y: current.y }].slice(-30),
  }
  if (current.y <= TARGET.y && next.y >= TARGET.y && next.vy > 0) {
    const crossing = (TARGET.y - current.y) / (next.y - current.y)
    const x = current.x + (next.x - current.x) * crossing
    if (x >= TARGET.left && x <= TARGET.right) {
      return { flight: { ...next, x, y: TARGET.y }, result: 'hit' }
    }
  }
  if (next.y > 470 || next.x > 950 || next.time > 5) return { flight: next, result: 'miss' }
  return { flight: next }
}

export function LauncherGame({ onClose }: { onClose: () => void }) {
  const [angle, setAngle] = useState(55)
  const [power, setPower] = useState(70)
  const [phase, setPhase] = useState<'aim' | 'flying' | Result>('aim')
  const [flight, setFlight] = useState<Flight | null>(null)
  const [streak, setStreak] = useState(0)
  const [record, setRecord] = useState(() => Number(localStorage.getItem(RECORD_KEY) || 0))
  const [shots, setShots] = useState(0)
  const raf = useRef(0)
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const oldOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButton.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = oldOverflow
      window.removeEventListener('keydown', onKey)
      cancelAnimationFrame(raf.current)
    }
  }, [onClose])

  const launch = () => {
    if (phase === 'flying') return
    cancelAnimationFrame(raf.current)
    const radians = (angle * Math.PI) / 180
    const speed = 230 + power * 4
    let current: Flight = {
      ...START,
      vx: Math.cos(radians) * speed,
      vy: -Math.sin(radians) * speed,
      time: 0,
      trail: [],
    }
    setShots((count) => count + 1)
    setPhase('flying')
    setFlight(current)

    const finish = (result: Result, finalFlight: Flight) => {
      setFlight(finalFlight)
      setPhase(result)
      if (result === 'hit') {
        const nextStreak = streak + 1
        setStreak(nextStreak)
        if (nextStreak > record) {
          setRecord(nextStreak)
          localStorage.setItem(RECORD_KEY, String(nextStreak))
        }
      } else setStreak(0)
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (let i = 0; i < 300; i++) {
        const next = step(current, 1 / 60)
        current = next.flight
        if (next.result) {
          finish(next.result, current)
          break
        }
      }
      return
    }

    let previous = performance.now()
    const tick = (now: number) => {
      const dt = Math.min((now - previous) / 1000, 0.04)
      previous = now
      const next = step(current, dt)
      current = next.flight
      setFlight(current)
      if (next.result) finish(next.result, current)
      else raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }

  const position = flight && phase !== 'aim' ? flight : START
  const resultText =
    phase === 'hit'
      ? 'Dans la cheminée ! Série +1.'
      : phase === 'miss'
        ? 'Raté ! La série repart à zéro.'
        : phase === 'flying'
          ? 'En vol…'
          : 'Vise la cheminée.'
  const aimX = START.x + Math.cos((angle * Math.PI) / 180) * 90
  const aimY = START.y - Math.sin((angle * Math.PI) / 180) * 90

  return createPortal(
    <div
      className="fixed inset-0 z-[90] overflow-y-auto bg-christmas-night/95 p-2 sm:p-5"
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="launcher-title"
        className="mx-auto w-full max-w-5xl border-4 border-christmas-gold bg-christmas-snow p-2 text-christmas-night shadow-[8px_8px_0_var(--color-christmas-red)] sm:p-4"
      >
        <header className="mb-2 flex items-start justify-between gap-2">
          <div>
            <h2 id="launcher-title" className="retro-title-card text-2xl font-black sm:text-4xl">
              Lance le Père Noël !
            </h2>
            <p className="text-sm font-bold">Angle + puissance = cheminée.</p>
          </div>
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            className="border-2 border-christmas-night bg-christmas-red px-2 py-1 font-mono font-black text-white uppercase"
            aria-label="Fermer le jeu"
          >
            Fermer
          </button>
        </header>

        <div className="mb-2 flex flex-wrap gap-x-5 gap-y-1 font-mono text-sm font-black uppercase sm:text-base">
          <span>Tir : {shots}</span>
          <span>Série : {streak}</span>
          <span className="text-christmas-red">Record : {record}</span>
        </div>

        <svg
          viewBox="0 0 900 450"
          className="block aspect-2/1 w-full border-4 border-christmas-night bg-christmas-night"
          role="img"
          aria-label="Le Père Noël doit atterrir dans la cheminée au centre du toit"
        >
          <image
            href="/cheminee/toit.webp"
            width="900"
            height="450"
            preserveAspectRatio="xMidYMid slice"
          />
          <ellipse
            cx="450"
            cy="210"
            rx="80"
            ry="13"
            fill="var(--color-christmas-night)"
            fillOpacity="0.7"
            stroke="var(--color-christmas-gold)"
            strokeWidth="4"
            strokeDasharray="9 5"
          />
          <circle
            cx={START.x}
            cy={START.y}
            r="25"
            fill="var(--color-christmas-green)"
            stroke="var(--color-christmas-gold)"
            strokeWidth="5"
          />
          {phase !== 'flying' && (
            <line
              x1={START.x}
              y1={START.y}
              x2={aimX}
              y2={aimY}
              stroke="var(--color-christmas-gold)"
              strokeWidth="8"
              strokeLinecap="square"
            />
          )}
          {flight && flight.trail.length > 1 && (
            <polyline
              points={flight.trail.map((point) => `${point.x},${point.y}`).join(' ')}
              fill="none"
              stroke="var(--color-christmas-gold)"
              strokeWidth="4"
              strokeDasharray="4 9"
              strokeLinecap="round"
            />
          )}
          {phase === 'hit' ? (
            <text
              x="450"
              y="178"
              textAnchor="middle"
              fill="var(--color-christmas-gold)"
              stroke="var(--color-christmas-night)"
              strokeWidth="4"
              paintOrder="stroke"
              fontSize="50"
            >
              ★
            </text>
          ) : (
            <image
              href="/cheminee/santa-saut.webp"
              x={position.x - 25}
              y={position.y - 78}
              width="50"
              height="78"
            />
          )}
        </svg>

        <p
          role="status"
          aria-live="polite"
          className="my-2 border-2 border-christmas-night bg-christmas-gold px-2 py-1 font-mono font-black uppercase"
        >
          {resultText}
        </p>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="grid gap-1 font-mono text-sm font-bold uppercase">
            <span>Angle : {angle}°</span>
            <input
              type="range"
              min="15"
              max="75"
              value={angle}
              disabled={phase === 'flying'}
              onChange={(event) => setAngle(Number(event.target.value))}
              className="w-full accent-christmas-red"
            />
          </label>
          <label className="grid gap-1 font-mono text-sm font-bold uppercase">
            <span>Puissance : {power} %</span>
            <input
              type="range"
              min="25"
              max="100"
              value={power}
              disabled={phase === 'flying'}
              onChange={(event) => setPower(Number(event.target.value))}
              className="w-full accent-christmas-red"
            />
          </label>
          <button
            type="button"
            disabled={phase === 'flying'}
            onClick={launch}
            className="min-h-10 border-2 border-christmas-night bg-christmas-red px-5 font-mono font-black text-white uppercase shadow-[4px_4px_0_var(--color-christmas-gold)] disabled:opacity-50"
          >
            {phase === 'aim' ? 'Lancer !' : 'Retenter !'}
          </button>
        </div>
      </section>
    </div>,
    document.body,
  )
}
