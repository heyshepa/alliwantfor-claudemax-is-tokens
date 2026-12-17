import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { useHellMode } from '@/lib/hellMode'
import { findEgg } from '@/lib/eggs'
import { trackStat } from '@/lib/stats'

const TARGET = { left: 370, right: 530, y: 210 }
const GRAVITY = 500
const SANTA_RECORD_KEY = 'sss:chimney-record'
const FOUETTARD_RECORD_KEY = 'sss:fouettard-chimney-record'
const FOUETTARD_RADIUS = 15
const WALL_WIDTH = 24
const BUMPERS = [
  { x: 310, y: 180, r: 25 },
  { x: 450, y: 90, r: 22 },
  { x: 590, y: 180, r: 25 },
] as const
const MIN_POWER = 25
const CHARGE_TIME = 1500

type Point = { x: number; y: number }
type Flight = Point & { vx: number; vy: number; time: number; trail: Point[] }
type Result = 'hit' | 'miss'

function randomStart(): Point {
  const leftSide = Math.random() < 0.5
  return {
    x: Math.round(leftSide ? 75 + Math.random() * 210 : 615 + Math.random() * 210),
    y: Math.round(325 + Math.random() * 70),
  }
}

function step(current: Flight, dt: number, hell: boolean): { flight: Flight; result?: Result } {
  const next: Flight = {
    ...current,
    trail: [...current.trail, { x: current.x, y: current.y }].slice(-30),
  }
  // Petits pas pour que le Père Fouettard ne traverse pas les obstacles entre deux images.
  const steps = hell ? Math.ceil(dt / (1 / 120)) : 1
  const tick = dt / steps
  for (let i = 0; i < steps; i++) {
    const previousX = next.x
    const previousY = next.y
    next.x += next.vx * tick
    next.y += next.vy * tick + (GRAVITY * tick * tick) / 2
    next.vy += GRAVITY * tick
    next.time += tick

    if (hell) {
      if (next.y >= -FOUETTARD_RADIUS && next.y <= 450 + FOUETTARD_RADIUS) {
        const leftWall = WALL_WIDTH + FOUETTARD_RADIUS
        const rightWall = 900 - leftWall
        if (next.x < leftWall) {
          next.x = leftWall
          next.vx = Math.abs(next.vx) * 0.9
        } else if (next.x > rightWall) {
          next.x = rightWall
          next.vx = -Math.abs(next.vx) * 0.9
        }
      }
      for (const bumper of BUMPERS) {
        const dx = next.x - bumper.x
        const dy = next.y - bumper.y
        const distance = Math.hypot(dx, dy)
        const limit = bumper.r + FOUETTARD_RADIUS
        if (distance >= limit) continue
        const nx = distance ? dx / distance : 0
        const ny = distance ? dy / distance : -1
        next.x = bumper.x + nx * (limit + 0.5)
        next.y = bumper.y + ny * (limit + 0.5)
        const incoming = next.vx * nx + next.vy * ny
        if (incoming < 0) {
          next.vx = (next.vx - 2 * incoming * nx) * 0.9
          next.vy = (next.vy - 2 * incoming * ny) * 0.9
        }
      }
    }

    if (previousY <= TARGET.y && next.y >= TARGET.y && next.vy > 0) {
      const crossing = (TARGET.y - previousY) / (next.y - previousY)
      const x = previousX + (next.x - previousX) * crossing
      const margin = hell ? FOUETTARD_RADIUS : 0
      if (x >= TARGET.left + margin && x <= TARGET.right - margin) {
        return { flight: { ...next, x, y: TARGET.y }, result: 'hit' }
      }
    }
    if (next.y > 470 || next.x < -50 || next.x > 950 || next.time > 5)
      return { flight: next, result: 'miss' }
  }
  return { flight: next }
}

export function LauncherGame({ onClose }: { onClose: () => void }) {
  const hell = useHellMode()
  const [start, setStart] = useState<Point>(randomStart)
  const [angle, setAngle] = useState(() => (start.x < 450 ? 55 : 125))
  const [power, setPower] = useState(MIN_POWER)
  const [charging, setCharging] = useState(false)
  const [phase, setPhase] = useState<'aim' | 'flying' | Result>('aim')
  const [flight, setFlight] = useState<Flight | null>(null)
  const [streak, setStreak] = useState(0)
  const [score, setScore] = useState(0)
  const recordKey = hell ? FOUETTARD_RECORD_KEY : SANTA_RECORD_KEY
  const [record, setRecord] = useState(() => Number(localStorage.getItem(recordKey) || 0))
  const [shots, setShots] = useState(0)
  const raf = useRef(0)
  const chargeRaf = useRef(0)
  const chargeStart = useRef<number | null>(null)
  const activePointer = useRef<number | null>(null)
  const aimAngle = useRef(angle)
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
      cancelAnimationFrame(chargeRaf.current)
    }
  }, [onClose])

  const launch = (shotPower: number) => {
    if (phase === 'flying') return
    cancelAnimationFrame(raf.current)
    const radians = (aimAngle.current * Math.PI) / 180
    const speed = 230 + shotPower * 4
    let current: Flight = {
      ...start,
      vx: Math.cos(radians) * speed,
      vy: -Math.sin(radians) * speed,
      time: 0,
      trail: [],
    }
    setShots((count) => count + 1)
    trackStat(hell ? 'fouettard_shot' : 'santa_shot')
    setPhase('flying')
    setFlight(current)

    const finish = (result: Result, finalFlight: Flight) => {
      setFlight(finalFlight)
      setPhase(result)
      if (result === 'hit') {
        trackStat(hell ? 'fouettard_hit' : 'santa_hit')
        const nextScore = hell ? score + 1 : streak + 1
        if (hell) setScore(nextScore)
        else setStreak(nextScore)
        if (nextScore >= 5) findEgg(hell ? 'lance-fouettard' : 'lance-noel')
        if (nextScore > record) {
          setRecord(nextScore)
          localStorage.setItem(recordKey, String(nextScore))
        }
      } else if (!hell) setStreak(0)
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (let i = 0; i < 300; i++) {
        const next = step(current, 1 / 60, hell)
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
      const next = step(current, dt, hell)
      current = next.flight
      setFlight(current)
      if (next.result) finish(next.result, current)
      else raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }

  const chargePower = (elapsed: number) =>
    Math.min(100, MIN_POWER + Math.round((elapsed / CHARGE_TIME) * (100 - MIN_POWER)))

  const stopCharging = () => {
    activePointer.current = null
    chargeStart.current = null
    cancelAnimationFrame(chargeRaf.current)
    setCharging(false)
  }

  const updateAim = (event: PointerEvent<SVGSVGElement>) => {
    const point = event.currentTarget.createSVGPoint()
    point.x = event.clientX
    point.y = event.clientY
    const matrix = event.currentTarget.getScreenCTM()
    if (!matrix) return
    const cursor = point.matrixTransform(matrix.inverse())
    const degrees = Math.round(
      (Math.atan2(Math.max(1, start.y - cursor.y), cursor.x - start.x) * 180) / Math.PI,
    )
    aimAngle.current = Math.max(10, Math.min(170, degrees))
    setAngle(aimAngle.current)
  }

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return
    if (phase === 'hit' || phase === 'miss') {
      retry()
      return
    }
    if (phase !== 'aim' || activePointer.current !== null) return
    updateAim(event)
    event.currentTarget.setPointerCapture(event.pointerId)
    activePointer.current = event.pointerId
    chargeStart.current = performance.now()
    setPower(MIN_POWER)
    setCharging(true)
    const tick = (now: number) => {
      if (chargeStart.current === null) return
      setPower(chargePower(now - chargeStart.current))
      chargeRaf.current = requestAnimationFrame(tick)
    }
    chargeRaf.current = requestAnimationFrame(tick)
  }

  const onPointerUp = (event: PointerEvent<SVGSVGElement>) => {
    if (activePointer.current !== event.pointerId || chargeStart.current === null) return
    const shotPower = chargePower(performance.now() - chargeStart.current)
    stopCharging()
    setPower(shotPower)
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId)
    launch(shotPower)
  }

  const retry = () => {
    const next = randomStart()
    setStart(next)
    aimAngle.current = next.x < 450 ? 55 : 125
    setAngle(aimAngle.current)
    setPower(MIN_POWER)
    setFlight(null)
    setPhase('aim')
  }

  const position = flight && phase !== 'aim' ? flight : start
  const resultText =
    phase === 'hit'
      ? 'Dans la cheminée ! Clique pour rejouer.'
      : phase === 'miss'
        ? 'Raté ! Clique pour rejouer.'
        : phase === 'flying'
          ? ''
          : charging
            ? 'Relâche pour tirer'
            : 'Vise · Maintiens · Relâche'
  const aimX = start.x + Math.cos((angle * Math.PI) / 180) * 90
  const aimY = start.y - Math.sin((angle * Math.PI) / 180) * 90

  return createPortal(
    <div
      className="fixed inset-0 z-[90] overflow-y-auto bg-christmas-night/95 p-2 sm:p-5"
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="launcher-title"
        className="mx-auto w-full max-w-5xl border-4 border-christmas-gold bg-christmas-snow p-2 text-christmas-night shadow-[8px_8px_0_var(--color-christmas-red)]"
      >
        <header className="mb-2 flex items-center justify-between gap-2">
          <h2 id="launcher-title" className="retro-title-card text-xl font-black sm:text-3xl">
            {hell ? 'Lance le Père Fouettard !' : 'Lance le Père Noël !'}
          </h2>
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

        <div className="relative">
          <svg
            viewBox="0 0 900 450"
            className="block aspect-2/1 w-full cursor-crosshair touch-none border-4 border-christmas-night bg-christmas-night"
            role="img"
            aria-label={`${hell ? 'Le Père Fouettard peut rebondir sur les obstacles et les murs latéraux pour' : 'Le Père Noël doit'} atterrir dans la cheminée au centre du toit`}
            onPointerMove={(event) => {
              if (phase === 'aim' && activePointer.current === null) updateAim(event)
            }}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={(event) => {
              if (activePointer.current === event.pointerId) stopCharging()
            }}
            onLostPointerCapture={(event) => {
              if (activePointer.current === event.pointerId) stopCharging()
            }}
          >
            <defs>
              <pattern
                id="fouettard-wall-stripes"
                width="24"
                height="24"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width="24" height="24" fill="var(--color-christmas-red)" />
                <rect width="8" height="24" fill="var(--color-christmas-gold)" />
              </pattern>
            </defs>
            <image
              data-decor
              href="/cheminee/toit.webp"
              width="900"
              height="450"
              preserveAspectRatio="xMidYMid slice"
            />
            <ellipse
              cx="450"
              cy={TARGET.y}
              rx={(TARGET.right - TARGET.left) / 2}
              ry="13"
              fill="var(--color-christmas-night)"
              fillOpacity="0.7"
              stroke="var(--color-christmas-gold)"
              strokeWidth="4"
              strokeDasharray="9 5"
            />
            {hell &&
              [0, 900 - WALL_WIDTH].map((x) => (
                <rect
                  key={x}
                  x={x}
                  y="0"
                  width={WALL_WIDTH}
                  height="450"
                  fill="url(#fouettard-wall-stripes)"
                  stroke="var(--color-christmas-night)"
                  strokeWidth="3"
                />
              ))}
            {hell &&
              BUMPERS.map((bumper) => (
                <g
                  key={`${bumper.x}-${bumper.y}`}
                  transform={`translate(${bumper.x} ${bumper.y}) scale(${bumper.r / 25})`}
                >
                  <polygon
                    points="-24,-11 -18,-23 -4,-27 14,-22 26,-9 24,12 8,25 -12,24 -25,9"
                    fill="var(--color-christmas-red)"
                    stroke="var(--color-christmas-gold)"
                    strokeWidth="4"
                    strokeLinejoin="round"
                  />
                  <text
                    x="0"
                    y="10"
                    textAnchor="middle"
                    fill="var(--color-christmas-snow)"
                    fontSize="28"
                    fontWeight="900"
                  >
                    !
                  </text>
                </g>
              ))}
            {phase === 'aim' && (
              <circle
                cx={start.x}
                cy={start.y}
                r={hell ? (charging ? 18 : FOUETTARD_RADIUS) : charging ? 29 : 25}
                fill={hell ? 'var(--color-christmas-red)' : 'var(--color-christmas-green)'}
                stroke="var(--color-christmas-gold)"
                strokeWidth="5"
              />
            )}
            {phase === 'aim' && (
              <line
                x1={start.x}
                y1={start.y}
                x2={aimX}
                y2={aimY}
                stroke="var(--color-christmas-gold)"
                strokeWidth={charging ? 11 : 8}
                strokeLinecap="square"
              />
            )}
            {flight && flight.trail.length > 1 && (
              <polyline
                points={flight.trail.map((point) => `${point.x},${point.y}`).join(' ')}
                fill="none"
                stroke={hell ? 'var(--color-christmas-red)' : 'var(--color-christmas-gold)'}
                strokeWidth="4"
                strokeDasharray="4 9"
                strokeLinecap="round"
              />
            )}
            {phase === 'hit' && (
              <text
                x="450"
                y="178"
                textAnchor="middle"
                fill={hell ? 'var(--color-christmas-red)' : 'var(--color-christmas-gold)'}
                stroke="var(--color-christmas-night)"
                strokeWidth="4"
                paintOrder="stroke"
                fontSize="50"
              >
                {hell ? '✹' : '★'}
              </text>
            )}
            <g transform={`translate(${position.x} ${position.y})`}>
              {hell && phase !== 'hit' && (
                <ellipse
                  cx="0"
                  cy="-39"
                  rx="32"
                  ry="47"
                  fill="var(--color-christmas-red)"
                  opacity="0.35"
                  className="animate-launcher-fouettard-aura motion-reduce:animate-none"
                />
              )}
              <g
                className={`origin-center [transform-box:fill-box] motion-reduce:animate-none ${
                  hell
                    ? phase === 'aim'
                      ? 'animate-launcher-fouettard-idle'
                      : phase === 'hit'
                        ? 'animate-launcher-fouettard-hit'
                        : 'animate-launcher-fouettard-flight'
                    : phase === 'aim'
                      ? 'animate-launcher-santa-idle'
                      : phase === 'hit'
                        ? 'animate-launcher-santa-hit'
                        : 'animate-launcher-santa-flight'
                }`}
              >
                <image
                  href={
                    hell
                      ? '/peres-noel/roles-noel/pere-fouettard/pere-fouettard-transparent.png'
                      : '/cheminee/santa-saut.webp'
                  }
                  x={hell ? -18 : -25}
                  y={hell ? -56 : -78}
                  width={hell ? 36 : 50}
                  height={hell ? 56 : 78}
                />
              </g>
            </g>
          </svg>

          <div className="pointer-events-none absolute top-2 left-2 border-2 border-christmas-gold bg-christmas-night/90 px-2 py-1 font-mono text-[10px] font-black text-christmas-snow uppercase sm:text-sm">
            Tir {shots} · {hell ? `Score ${score}` : `Série ${streak}`} · Record {record}
          </div>
          {phase === 'aim' && (
            <div className="pointer-events-none absolute bottom-2 left-2 border-2 border-christmas-gold bg-christmas-night/90 px-2 py-1 font-mono text-[10px] font-black text-christmas-snow uppercase sm:text-sm">
              <span>
                ∠ {angle}° · {power} %
              </span>
              <progress
                value={power}
                max="100"
                aria-label="Puissance"
                className="mt-1 block h-2 w-24 accent-christmas-red sm:w-40"
              />
            </div>
          )}
          {phase !== 'flying' && (
            <p
              role="status"
              aria-live="polite"
              className={`pointer-events-none absolute right-2 bottom-2 max-w-[48%] border-2 border-christmas-gold px-2 py-1 text-center font-mono text-[10px] font-black uppercase sm:text-sm ${
                phase === 'aim'
                  ? 'bg-christmas-night/90 text-christmas-snow'
                  : 'bg-christmas-gold text-christmas-night'
              }`}
            >
              {resultText}
            </p>
          )}
        </div>
      </section>
    </div>,
    document.body,
  )
}
