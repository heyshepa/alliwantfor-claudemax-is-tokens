// Objets de l'école qui se glissent de temps en temps entre les logos qui tombent.
// Un clic dessus : un petit « ding » et un message arc-en-ciel qui surgit à l'endroit de l'objet.
// Un ou deux à la fois, toutes les quelques secondes. Absents en mode enfer et quand
// l'utilisateur réduit les animations.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type MouseEvent,
} from 'react'
import { useHellMode } from '@/lib/hellMode'
import { playDing } from '@/lib/sounds'
import { findEgg, type EggId } from '@/lib/eggs'
import { trackStat } from '@/lib/stats'

type Trinket = {
  eggId: EggId // chaque objet attrapé compte comme un easter egg (src/lib/eggs.ts)
  label: string
  message: string
  Art: ComponentType<{ className?: string }>
}

// Pour ajouter un objet : son easter egg dans EGGS (src/lib/eggs.ts), un dessin (SVG en
// composant, ou un <img> de public/) et son message.
const TRINKETS: Trinket[] = [
  {
    eggId: 'objet-clope',
    label: 'Une cigarette',
    message: 'Une petite taff avec Guillaume !',
    Art: Cigarette,
  },
  {
    eggId: 'objet-croissant',
    label: 'Un croissant',
    message: "C'est lundi ! Une viennoiserie de Clara",
    Art: Croissant,
  },
  {
    eggId: 'objet-cafe',
    label: 'Un café fumant',
    message: 'Un café en silence avec Bertrand',
    Art: SteamingCoffee,
  },
  {
    eggId: 'objet-crepe',
    label: 'Une crêpe',
    message: '1 euro pour Nirina ?',
    Art: Crepe,
  },
]

const TRINKET_SIZE_PX = 44
const FIRST_APPEARANCE_DELAY_MS = 2000
const MIN_DELAY_BETWEEN_APPEARANCES_MS = 3000
const MAX_DELAY_BETWEEN_APPEARANCES_MS = 8000
const MAX_FALLING_AT_ONCE = 4
const MESSAGE_DURATION_MS = 3000
const MESSAGE_FADE_OUT_MS = 600
const RAINBOW_CYCLE_MS = 900

type FallingTrinket = { key: number; trinket: Trinket }
type PoppedMessage = { key: number; x: number; y: number; message: string }

export function SchoolTrinkets() {
  const hell = useHellMode()
  const reducedMotion =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [fallingTrinkets, setFallingTrinkets] = useState<FallingTrinket[]>([])
  const [poppedMessages, setPoppedMessages] = useState<PoppedMessage[]>([])
  const nextKeyRef = useRef(0)

  // Toutes les quelques secondes, 1 ou 2 objets (différents) tombent, sans dépasser le maximum.
  useEffect(() => {
    if (hell || reducedMotion) return
    let spawnTimeout = 0
    const spawnAndScheduleNext = () => {
      setFallingTrinkets((current) => {
        const freeSlots = MAX_FALLING_AT_ONCE - current.length
        const wantedCount = Math.random() < 0.5 ? 1 : 2
        const notFallingYet = TRINKETS.filter(
          (trinket) => !current.some((falling) => falling.trinket === trinket),
        ).sort(() => Math.random() - 0.5)
        const newcomers = notFallingYet
          .slice(0, Math.max(0, Math.min(freeSlots, wantedCount)))
          .map((trinket) => ({ key: nextKeyRef.current++, trinket }))
        return newcomers.length ? [...current, ...newcomers] : current
      })
      const randomDelay =
        MIN_DELAY_BETWEEN_APPEARANCES_MS +
        Math.random() * (MAX_DELAY_BETWEEN_APPEARANCES_MS - MIN_DELAY_BETWEEN_APPEARANCES_MS)
      spawnTimeout = window.setTimeout(spawnAndScheduleNext, randomDelay)
    }
    spawnTimeout = window.setTimeout(spawnAndScheduleNext, FIRST_APPEARANCE_DELAY_MS)
    return () => clearTimeout(spawnTimeout)
  }, [hell, reducedMotion])

  const removeFalling = (key: number) =>
    setFallingTrinkets((current) => current.filter((falling) => falling.key !== key))

  const onCaught = (falling: FallingTrinket, x: number, y: number) => {
    trackStat('trinket_catch')
    const popped: PoppedMessage = { key: falling.key, x, y, message: falling.trinket.message }
    playDing()
    findEgg(falling.trinket.eggId) // ne compte que la première fois, le compteur s'en charge
    setPoppedMessages((previous) => [...previous, popped])
    removeFalling(falling.key)
    window.setTimeout(
      () => setPoppedMessages((previous) => previous.filter((other) => other.key !== popped.key)),
      MESSAGE_DURATION_MS,
    )
  }

  if (hell || reducedMotion) return null

  return (
    <>
      {fallingTrinkets.map((falling) => (
        <FallingTrinketButton
          key={falling.key}
          trinket={falling.trinket}
          onCaught={(x, y) => onCaught(falling, x, y)}
          onLeftScreen={() => removeFalling(falling.key)}
        />
      ))}
      {poppedMessages.map((popped) => (
        <RainbowMessage key={popped.key} x={popped.x} y={popped.y} message={popped.message} />
      ))}
    </>
  )
}

/** Un objet qui tombe, même allure que les logos (dérive sinusoïdale, léger balancement). */
function FallingTrinketButton({
  trinket,
  onCaught,
  onLeftScreen,
}: {
  trinket: Trinket
  onCaught: (x: number, y: number) => void
  onLeftScreen: () => void
}) {
  const elementRef = useRef<HTMLButtonElement>(null)
  // les callbacks changent à chaque rendu du parent : on garde le dernier sans relancer la chute
  const onLeftScreenRef = useRef(onLeftScreen)
  useEffect(() => {
    onLeftScreenRef.current = onLeftScreen
  })

  useEffect(() => {
    const element = elementRef.current
    if (!element) return
    let positionX = TRINKET_SIZE_PX + Math.random() * (window.innerWidth - TRINKET_SIZE_PX * 3)
    // départ décalé en hauteur, pour que deux objets lâchés ensemble ne tombent pas alignés
    let positionY = -TRINKET_SIZE_PX * 1.5 - Math.random() * 160
    let driftPhase = Math.random() * Math.PI * 2
    const fallSpeed = 0.6 + Math.random() * 0.35
    let animationFrame = 0
    const step = () => {
      if (!document.hidden) {
        driftPhase += 0.012
        positionY += fallSpeed
        positionX += Math.sin(driftPhase) * 0.45 + 0.15
      }
      const tiltDegrees = -25 + Math.sin(driftPhase * 1.7) * 18
      element.style.transform = `translate(${positionX}px, ${positionY}px) rotate(${tiltDegrees}deg)`
      if (positionY > window.innerHeight + TRINKET_SIZE_PX || positionX > window.innerWidth) {
        onLeftScreenRef.current() // sorti de l'écran sans avoir été attrapé
        return
      }
      animationFrame = requestAnimationFrame(step)
    }
    animationFrame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(animationFrame)
  }, [])

  const onClick = (event: MouseEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    onCaught(box.left + box.width / 2, box.top)
  }

  return (
    <button
      ref={elementRef}
      type="button"
      tabIndex={-1}
      aria-label={trinket.label}
      onClick={onClick}
      className="fixed top-0 left-0 z-[15] cursor-pointer border-0 bg-transparent p-0 opacity-90 drop-shadow-[0_0_6px_oklch(0.85_0.12_70/0.6)] transition-opacity hover:opacity-100"
      style={{
        width: TRINKET_SIZE_PX,
        height: TRINKET_SIZE_PX,
        transform: 'translate(-200px, -200px)',
      }}
    >
      <trinket.Art className="size-full" />
    </button>
  )
}

/**
 * Message en lettres arc-en-ciel : le dégradé défile dans le texte (les couleurs changent en
 * continu), puis le message s'efface. Animé en Web Animations API pour ne pas toucher index.css.
 */
function RainbowMessage({ x, y, message }: { x: number; y: number; message: string }) {
  const textRef = useRef<HTMLSpanElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Un message long près d'un bord : on le décale pour qu'il reste entièrement à l'écran.
  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return
    const screenMarginPx = 8
    const box = container.getBoundingClientRect()
    if (box.left < screenMarginPx) container.style.left = `${x + screenMarginPx - box.left}px`
    else if (box.right > window.innerWidth - screenMarginPx)
      container.style.left = `${x - (box.right - window.innerWidth + screenMarginPx)}px`
    if (box.top < screenMarginPx) container.style.top = `${y + screenMarginPx - box.top}px`
  }, [x, y])

  useEffect(() => {
    const text = textRef.current
    if (!text) return
    const colorCycle = text.animate(
      [{ backgroundPosition: '0% 50%' }, { backgroundPosition: '200% 50%' }],
      { duration: RAINBOW_CYCLE_MS, iterations: Infinity },
    )
    const fadeOutStart = (MESSAGE_DURATION_MS - MESSAGE_FADE_OUT_MS) / MESSAGE_DURATION_MS
    const fadeOut = text.animate(
      [
        { opacity: 1, transform: 'translateY(0)' },
        { opacity: 1, transform: 'translateY(0)', offset: fadeOutStart },
        { opacity: 0, transform: 'translateY(-14px)' },
      ],
      { duration: MESSAGE_DURATION_MS, fill: 'forwards' },
    )
    return () => {
      colorCycle.cancel()
      fadeOut.cancel()
    }
  }, [])

  return (
    // le conteneur se place, l'enfant fait le « pop » d'entrée (animate-pop écrase transform)
    <div
      ref={containerRef}
      className="pointer-events-none fixed z-[80] -translate-x-1/2 -translate-y-full"
      style={{ left: x, top: y }}
    >
      <div className="animate-pop">
        <span
          ref={textRef}
          className="block bg-clip-text font-display text-3xl font-black whitespace-nowrap text-transparent drop-shadow-[2px_3px_0_var(--color-christmas-night)]"
          style={{
            backgroundImage:
              'linear-gradient(90deg, #ff3b3b, #ff9f1c, #ffe14d, #4ade80, #38bdf8, #a78bfa, #f472b6, #ff3b3b)',
            backgroundSize: '200% 100%',
          }}
        >
          {message}
        </span>
      </div>
    </div>
  )
}

/** Cigarette allumée, filtre orange, braise et un filet de fumée. */
function Cigarette({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        d="M37 17c2-3 0-5 2-8s0-5 1-7"
        fill="none"
        stroke="oklch(0.9 0.01 260 / 0.55)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <rect x="4" y="20" width="12" height="8" rx="1.2" fill="oklch(0.72 0.13 60)" />
      <path d="M7 21v6M10 21v6M13 21v6" stroke="oklch(0.6 0.12 55)" strokeWidth="0.8" />
      <rect x="15" y="20" width="21" height="8" fill="oklch(0.97 0.005 90)" />
      <rect x="35" y="20" width="4" height="8" rx="1" fill="oklch(0.45 0.02 60)" />
      <rect x="37" y="20.5" width="3" height="7" rx="1.5" fill="oklch(0.7 0.2 40)" />
      <circle cx="39.5" cy="24" r="1.4" fill="oklch(0.88 0.16 80)" />
    </svg>
  )
}

/** Croissant doré : deux pointes, deux segments, le gros segment du milieu par-dessus. */
function Croissant({ className }: { className?: string }) {
  const crust = 'oklch(0.5 0.11 55)'
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <g stroke={crust} strokeWidth="1.2">
        <ellipse
          cx="8"
          cy="31"
          rx="5.5"
          ry="3.5"
          transform="rotate(-40 8 31)"
          fill="oklch(0.62 0.13 58)"
        />
        <ellipse
          cx="40"
          cy="31"
          rx="5.5"
          ry="3.5"
          transform="rotate(40 40 31)"
          fill="oklch(0.62 0.13 58)"
        />
        <ellipse
          cx="14.5"
          cy="25"
          rx="6.5"
          ry="7"
          transform="rotate(-30 14.5 25)"
          fill="oklch(0.7 0.14 65)"
        />
        <ellipse
          cx="33.5"
          cy="25"
          rx="6.5"
          ry="7"
          transform="rotate(30 33.5 25)"
          fill="oklch(0.7 0.14 65)"
        />
        <ellipse cx="24" cy="22" rx="7.5" ry="9" fill="oklch(0.77 0.14 72)" />
      </g>
      <path
        d="M20 17q4 -2 8 0M19.5 22q4.5 -2 9 0"
        fill="none"
        stroke={crust}
        strokeWidth="1"
        strokeLinecap="round"
      />
      <ellipse cx="21.5" cy="17.5" rx="2" ry="1.2" fill="oklch(0.92 0.08 85 / 0.7)" />
    </svg>
  )
}

/** Tasse de café sur sa soucoupe, deux filets de vapeur qui montent en boucle. */
function SteamingCoffee({ className }: { className?: string }) {
  const steamColor = 'oklch(0.92 0.01 260)'
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      {[
        { path: 'M19 17c-2.5-3 2.5-5 0-9', delay: '0s' },
        { path: 'M27 17c-2.5-3 2.5-5 0-9', delay: '1s' },
      ].map((steam) => (
        <path
          key={steam.delay}
          d={steam.path}
          fill="none"
          stroke={steamColor}
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0"
        >
          <animate
            attributeName="opacity"
            values="0;0.8;0"
            dur="2s"
            begin={steam.delay}
            repeatCount="indefinite"
          />
          <animateTransform
            attributeName="transform"
            type="translate"
            values="0 3;0 -3"
            dur="2s"
            begin={steam.delay}
            repeatCount="indefinite"
          />
        </path>
      ))}
      <ellipse
        cx="23"
        cy="39"
        rx="17"
        ry="3.5"
        fill="oklch(0.95 0.01 90)"
        stroke="oklch(0.7 0.02 260)"
        strokeWidth="1"
      />
      <circle cx="35" cy="27" r="4" fill="none" stroke="oklch(0.95 0.01 90)" strokeWidth="2.4" />
      <path
        d="M12 21h22v7a11 10 0 0 1 -22 0z"
        fill="oklch(0.95 0.01 90)"
        stroke="oklch(0.7 0.02 260)"
        strokeWidth="1"
      />
      <ellipse cx="23" cy="21" rx="11" ry="2.5" fill="oklch(0.38 0.06 50)" />
    </svg>
  )
}

/** Crêpe pliée en quatre, quelques taches dorées et un filet de chocolat. */
function Crepe({ className }: { className?: string }) {
  const goldenSpot = 'oklch(0.66 0.13 62)'
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        d="M7 40H40A33 33 0 0 0 7 7Z"
        fill="oklch(0.84 0.1 82)"
        stroke="oklch(0.6 0.11 60)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M7 40L29 18" stroke="oklch(0.7 0.1 70)" strokeWidth="1" strokeLinecap="round" />
      {[
        [15, 33, 1.6],
        [22, 28, 1.2],
        [13, 22, 1.4],
        [27, 35, 1.1],
        [19, 14, 1],
      ].map(([cx, cy, radius]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={radius} fill={goldenSpot} />
      ))}
      <path
        d="M10 30q4 -4 7 0t7 0t7 0"
        fill="none"
        stroke="oklch(0.35 0.06 40)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}
