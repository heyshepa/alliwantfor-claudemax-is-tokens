// Chaussettes cachées (à Noël, on ne cache pas des œufs) :
//  - le code des rennes ↑ ↑ ↓ ↓ ← → ← → B A : tempête de neige + traîneau
//  - taper « hohoho » n'importe où : le traîneau traverse le ciel
//  - cliquer 7 fois sur l'étoile du logo : ouvre le bureau secret /pole-nord
//  - taper « lapin » : un lapin de Pâques s'infiltre (ils arrivent aussi seuls) ; armurerie pour les
//    abattre, armes secrètes en tapant le nom de leur jeu, code « STOPPAQUES » pour les couper
//  - un petit mot dans la console pour les curieux
//  - en mode enfer, un petit diable (HellDealer) propose de se refaire au blackjack : /casino
import { useEffect, useState } from 'react'
import { useToast } from '@/components/Toaster'
import { Bunny } from '@/components/Bunny'

const KONAMI = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
]

export function EasterEggs() {
  const [flight, setFlight] = useState(0)
  const toast = useToast()

  useEffect(() => {
    console.log(
      '%cPsst. Les lutins ont caché des chaussettes dans ce site. Les rennes connaissent un code…',
      'font: 600 14px Georgia, serif; color: #e0b84a; background:#1d2240; padding:8px 12px; border-radius:8px',
    )
    let keys: string[] = []
    let typed = ''
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      keys = [...keys, k].slice(-KONAMI.length)
      if (keys.join() === KONAMI.join()) {
        window.dispatchEvent(new Event('santa:blizzard'))
        setFlight((f) => f + 1)
        toast('Tempête de neige déclenchée par les rennes. Couvre-toi bien.')
        keys = []
      }
      const target = e.target as HTMLElement
      if (target.closest('input, textarea')) return
      typed = (typed + (e.key.length === 1 ? e.key.toLowerCase() : '')).slice(-6)
      if (typed.endsWith('lapin')) {
        window.dispatchEvent(new Event('santa:bunny'))
        toast('Un lapin de Pâques s’est infiltré. Attrape-le et balance-le.')
        typed = ''
      }
      if (typed === 'hohoho') {
        setFlight((f) => f + 1)
        toast('Ho ho ho ! Le traîneau est passé juste au-dessus de toi.')
        typed = ''
      }
    }
    const onSleigh = () => setFlight((f) => f + 1)
    window.addEventListener('keydown', onKey)
    window.addEventListener('santa:sleigh', onSleigh)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('santa:sleigh', onSleigh)
    }
  }, [toast])

  return (
    <>
      <Bunny />
      {flight > 0 && <Sleigh key={flight} />}
    </>
  )
}

function Sleigh() {
  return (
    <svg
      viewBox="0 0 260 70"
      className="pointer-events-none fixed top-24 left-0 z-40 w-[min(46vw,340px)] animate-sleigh drop-shadow-[0_0_18px_oklch(0.82_0.15_85/0.5)]"
      aria-hidden="true"
    >
      {/* rennes */}
      {[0, 46, 92].map((x) => (
        <g key={x} transform={`translate(${150 + x} 8)`} fill="oklch(0.86 0.03 250)">
          <ellipse cx="14" cy="26" rx="14" ry="7" />
          <rect x="3" y="30" width="3" height="14" rx="1.5" />
          <rect x="22" y="30" width="3" height="14" rx="1.5" />
          <circle cx="29" cy="16" r="5" />
          <path
            d="M28 11 l-4 -9 M31 11 l4 -9 M26 6 l-5 -2 M33 6 l5 -2"
            stroke="oklch(0.86 0.03 250)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {x === 92 && <circle cx="34" cy="17" r="2.2" fill="oklch(0.6 0.22 27)" />}
        </g>
      ))}
      <path d="M118 36 L150 30" stroke="oklch(0.82 0.15 85)" strokeWidth="1.2" />
      {/* traîneau */}
      <path d="M20 24 h70 q14 0 14 14 v6 h-78 q-10 0 -10 -10 z" fill="oklch(0.55 0.2 27)" />
      <path
        d="M10 56 h96 q10 0 14 -8"
        fill="none"
        stroke="oklch(0.82 0.15 85)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path d="M30 44 v12 M86 44 v12" stroke="oklch(0.82 0.15 85)" strokeWidth="2.5" />
      <rect x="40" y="12" width="20" height="16" rx="3" fill="oklch(0.45 0.11 155)" />
      <rect x="58" y="6" width="16" height="20" rx="3" fill="oklch(0.82 0.15 85)" />
    </svg>
  )
}
