// Bruitages des armes anti-lapins (public/sons/). Sons de myinstants.com, raccourcis et compressés ;
// la Sainte Grenade vient d'un MP3 fourni par l'équipe. Le choix « son coupé » est une préférence
// d'affichage gardée dans localStorage.
import { useSyncExternalStore } from 'react'
import type { Weapon } from '@/lib/weapons'

const MUTE_KEY = 'sss:muet'
const VOLUME = 0.55
const MAX_VOICES = 10 // sons joués en même temps au plus

export type Sound =
  | 'pistolet'
  | 'pompe'
  | 'mitraillette'
  | 'sniper'
  | 'arbalete'
  | 'roquettes'
  | 'flammes'
  | 'laser'
  | 'explosion'
  | 'explosion-petite'
  | 'bfg'
  | 'gravite'
  | 'portails'
  | 'rayons'
  | 'mouton'
  | 'sainte-grenade'
  | 'lance-pierre'
  | 'respect'
  | 'erreur'
  | 'souffle-kaiju'

/** Écart minimal entre deux lectures du même son (rafales, lance-flammes), ms. */
const GAP: Partial<Record<Sound, number>> = {
  mitraillette: 260,
  flammes: 1800,
  laser: 500,
  explosion: 120,
  'explosion-petite': 90,
  'lance-pierre': 3600, // la phrase entière, sans se couper
  'souffle-kaiju': 6000, // un seul souffle à la fois
  erreur: 1500, // erreurs du formulaire de connexion : pas d'empilement si on clique vite
}

const bank = new Map<Sound, HTMLAudioElement>()
const last = new Map<Sound, number>()
const playing = new Set<HTMLAudioElement>()
let activeRespect: HTMLAudioElement | null = null
const listeners = new Set<() => void>()
let muted = typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1'

function source(s: Sound) {
  let a = bank.get(s)
  if (!a) {
    a = new Audio(`/sons/${s}.mp3`)
    a.preload = 'auto'
    bank.set(s, a)
  }
  return a
}

/** Charge à l'avance les sons d'une arme (au moment où on la prend en main). */
export function preloadWeapon(w: Weapon | null) {
  if (!w) return
  const s = shotSound(w)
  if (s) source(s)
  if (w.kind === 'explode') source(w.blast >= 150 ? 'explosion' : 'explosion-petite')
}

/** Sons joués à fond (volume maximal du navigateur), et non au volume réduit des autres. */
const LOUD: Partial<Record<Sound, true>> = { respect: true, 'souffle-kaiju': true }

export function play(s: Sound, volume = 1) {
  if (muted || typeof Audio === 'undefined') return
  const now = performance.now()
  if (now - (last.get(s) ?? -1e9) < (GAP[s] ?? 40)) return
  if (s === 'respect' && activeRespect) {
    // Un nouveau tir relance la réplique sans attendre l'ancien MP3 ni mélanger les voix.
    activeRespect.pause()
    playing.delete(activeRespect)
    activeRespect = null
  }
  if (playing.size >= MAX_VOICES) return
  last.set(s, now)
  const a = source(s).cloneNode() as HTMLAudioElement
  a.volume = LOUD[s] ? 1 : Math.min(1, VOLUME * volume)
  playing.add(a)
  if (s === 'respect') activeRespect = a
  const done = () => {
    playing.delete(a)
    if (activeRespect === a) activeRespect = null
  }
  a.addEventListener('ended', done, { once: true })
  a.play().catch(done) // le navigateur peut refuser avant le premier clic : on ignore
}

/** Le son du coup de feu d'une arme (null : arme lancée, l'explosion fera le bruit). */
export function shotSound(w: Weapon): Sound | null {
  switch (w.special) {
    case 'holy':
      return 'sainte-grenade'
    case 'bfg':
      return 'bfg'
    case 'gravity':
      return 'gravite'
    case 'portal':
      return 'portails'
    case 'raygun':
      return 'rayons'
    case 'sheep':
      return 'mouton'
    case 'respect':
      return 'respect'
    case 'pierre':
      return 'lance-pierre'
    case 'invoke':
      return 'roquettes'
    case 'kaiju':
      return null // il rugit (bfg) quand il commence à cracher, pas au clic
  }
  switch (w.base.id) {
    case 'pistolet':
    case 'pompe':
    case 'mitraillette':
    case 'sniper':
    case 'arbalete':
    case 'roquettes':
    case 'flammes':
    case 'laser':
      return w.base.id
    default:
      return null // grenade, boules de Noël : on entend l'explosion
  }
}

export function setMuted(on: boolean) {
  muted = on
  localStorage.setItem(MUTE_KEY, on ? '1' : '0')
  if (on) for (const a of playing) a.pause()
  playing.clear()
  if (on) activeRespect = null
  listeners.forEach((l) => l())
}

export function useMuted() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => muted,
  )
}

// « Ding » de Noël synthétisé (Web Audio, pas de fichier) : deux coups de clochette, si puis mi.
let dingContext: AudioContext | null = null
const BELL_STRIKES = [
  { delaySeconds: 0, frequencyHz: 987.77 }, // si 5
  { delaySeconds: 0.13, frequencyHz: 1318.51 }, // mi 6
]
// Harmoniques d'une cloche : la fondamentale et deux partiels plus aigus, plus faibles.
const BELL_PARTIALS = [
  { ratio: 1, loudness: 0.22 },
  { ratio: 2.76, loudness: 0.07 },
  { ratio: 5.4, loudness: 0.03 },
]

export function playDing() {
  if (muted || typeof AudioContext === 'undefined') return
  dingContext ??= new AudioContext()
  const startTime = dingContext.currentTime + 0.01
  for (const strike of BELL_STRIKES) {
    for (const partial of BELL_PARTIALS) {
      const oscillator = dingContext.createOscillator()
      const envelope = dingContext.createGain()
      const strikeTime = startTime + strike.delaySeconds
      const ringDurationSeconds = 1.4 / partial.ratio + 0.3
      oscillator.type = 'sine'
      oscillator.frequency.value = strike.frequencyHz * partial.ratio
      envelope.gain.setValueAtTime(0, strikeTime)
      envelope.gain.linearRampToValueAtTime(partial.loudness, strikeTime + 0.004)
      envelope.gain.exponentialRampToValueAtTime(0.0001, strikeTime + ringDurationSeconds)
      oscillator.connect(envelope).connect(dingContext.destination)
      oscillator.start(strikeTime)
      oscillator.stop(strikeTime + ringDurationSeconds + 0.05)
    }
  }
}
