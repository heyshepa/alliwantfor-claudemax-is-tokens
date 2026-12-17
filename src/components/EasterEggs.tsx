// Chaussettes cachées (à Noël, on ne cache pas des œufs) :
//  - le code des rennes ↑ ↑ ↓ ↓ ← → ← → B A : tempête de neige + traîneau
//  - taper « hohoho » n'importe où : le traîneau traverse le ciel
//  - taper « avent » : le calendrier de l'Avent des pères Noël de l'équipe
//  - se tromper d'énigme : un père Noël surgit du bord de l'écran (diabolique dès 3 erreurs)
//  - cliquer 7 fois sur l'étoile du logo : ouvre le bureau secret /pole-nord
//  - taper « lapin » : un lapin de Pâques s'infiltre (ils arrivent aussi seuls) ; armurerie pour les
//    abattre, armes secrètes en tapant le nom de leur jeu, code « STOPPAQUES » pour les couper
//  - un petit mot dans la console pour les curieux
//  - en mode enfer, un petit diable (HellDealer) propose de se refaire au blackjack : /casino
import { useEffect, useState } from 'react'
import { useToast } from '@/components/Toaster'
import { Bunny } from '@/components/Bunny'
import { useMuted } from '@/lib/sounds'
import { findEgg } from '@/lib/eggs'
import { SantaSpy } from '@/components/SantaSpy'
import { AdventCalendar } from '@/components/AdventCalendar'
import { trackStat } from '@/lib/stats'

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
  const [advent, setAdvent] = useState(false)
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
        trackStat('sleigh_summon')
        window.dispatchEvent(new Event('santa:blizzard'))
        findEgg('konami')
        setFlight((f) => f + 1)
        toast('Tempête de neige déclenchée par les rennes. Couvre-toi bien.')
        keys = []
      }
      const target = e.target as HTMLElement
      if (target.closest('input, textarea')) return
      typed = (typed + (e.key.length === 1 ? e.key.toLowerCase() : '')).slice(-6)
      if (typed.endsWith('lapin')) {
        trackStat('bunny_summon')
        window.dispatchEvent(new Event('santa:bunny'))
        toast('Un lapin de Pâques s’est infiltré. Attrape-le et balance-le.')
        typed = ''
      }
      if (typed.endsWith('avent')) {
        trackStat('advent_opened')
        setAdvent(true)
        typed = ''
      }
      if (typed === 'hohoho') {
        trackStat('sleigh_summon')
        findEgg('hohoho')
        setFlight((f) => f + 1)
        toast('Ho ho ho ! Le traîneau est passé juste au-dessus de toi.')
        typed = ''
      }
    }
    const onSleigh = () => {
      trackStat('sleigh_summon')
      setFlight((f) => f + 1)
    }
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
      <SantaSpy />
      {advent && <AdventCalendar onClose={() => setAdvent(false)} />}
    </>
  )
}

const PASS_MS = 8000 // durée de la traversée (= animation « sleigh » dans index.css)

/**
 * Le traîneau du père Noël (image réaliste) tiré par Nyan Cat, qui traverse l'écran de gauche à
 * droite. La musique ne joue que pendant le passage et « suit » le traîneau : elle passe de
 * l'enceinte gauche à la droite (panoramique stéréo) et monte puis redescend.
 */
function Sleigh() {
  const muted = useMuted()
  useEffect(() => {
    if (muted || typeof Audio === 'undefined') return
    const audio = new Audio('/traineau/nyan.mp3')
    let ctx: AudioContext | null = null
    try {
      ctx = new AudioContext()
      const src = ctx.createMediaElementSource(audio)
      const pan = ctx.createStereoPanner()
      const gain = ctx.createGain()
      const t = ctx.currentTime
      const end = t + PASS_MS / 1000
      pan.pan.setValueAtTime(-1, t)
      pan.pan.linearRampToValueAtTime(1, end)
      gain.gain.setValueAtTime(0.25, t)
      gain.gain.linearRampToValueAtTime(0.9, t + (end - t) / 2)
      gain.gain.linearRampToValueAtTime(0.2, end)
      src.connect(gain).connect(pan).connect(ctx.destination)
    } catch {
      audio.volume = 0.6 // pas de Web Audio : son simple, sans le panoramique
    }
    audio.play().catch(() => {})
    return () => {
      audio.pause()
      ctx?.close().catch(() => {})
    }
  }, [muted])

  return (
    <div
      className="pointer-events-none fixed top-24 left-0 z-40 flex w-[min(90vw,720px)] animate-sleigh items-start drop-shadow-[0_0_18px_oklch(0.82_0.15_85/0.45)]"
      aria-hidden="true"
    >
      <img src="/traineau/traineau.webp" alt="" className="relative z-10 w-[54%]" />
      <img
        src="/traineau/nyan.webp"
        alt=""
        className="mt-[2%] -ml-[3%] w-[49%] [image-rendering:pixelated]"
      />
    </div>
  )
}
