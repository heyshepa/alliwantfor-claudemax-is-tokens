// Les lapins de Pâques clandestins (chaussette cachée), version stand de tir.
// Le père Noël trouve dommage que les « easter eggs » portent le nom d'une autre fête : alors des
// lapins de Pâques envahissent le site. Ils sortent de trous n'importe où sur la page, se
// promènent, creusent et replongent. Dès qu'un lapin débarque, l'armurerie s'ouvre : on choisit
// une arme parmi plus de 200 et on tire. Au premier coup de feu, tous les lapins paniquent et
// courent partout. Touché, un lapin saigne ; tué, il reste au sol et on peut continuer à jouer
// avec son cadavre (tirer dessus pour le faire sauter, l'attraper et le balancer) jusqu'à le
// réduire en morceaux. Sans arme, on peut toujours les attraper et les lancer contre un bord.
//
// Invasion : un lapin arrive toutes les 30 s, chaque lapin vivant fait un petit toutes les 20 s
// (au plus MAX à l'écran). Taper « lapin » en fait venir un tout de suite. Tout est en 2D.
// Images : bandes de 6 poses (public/lapin/*.webp), faites dans ChatGPT.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Bone, Undo2 } from 'lucide-react'
import { useToast } from '@/components/Toaster'
import { Armory } from '@/components/Armory'
import { switchHellMode } from '@/lib/hellMode'
import { isHunting, setHunt, useHunt } from '@/lib/hunt'
import { play, preloadWeapon, shotSound, useMuted } from '@/lib/sounds'
import { findEgg } from '@/lib/eggs'
import { trackStat } from '@/lib/stats'
import { cn } from '@/lib/utils'
import { INVOCATION, SECRETS, WEAPONS, squash, type Weapon } from '@/lib/weapons'

import cadre from '../../public/lapin/cadre.json'

type Anim = 'hop' | 'run' | 'idle' | 'dig' | 'held' | 'dead'
const LOOK: Record<Anim, { strip: 'hop' | 'dig'; ms?: number; frame?: number; cls?: string }> = {
  hop: { strip: 'hop', ms: 620 },
  run: { strip: 'hop', ms: 300 },
  dig: { strip: 'dig', ms: 520 },
  idle: { strip: 'hop', frame: 5 },
  held: { strip: 'hop', frame: 2, cls: 'animate-wiggle' },
  dead: { strip: 'hop', frame: 0, cls: 'rotate-180 brightness-75 saturate-50' },
}

const G = 2600 // gravité, px/s²
const SPLAT_SPEED = 950 // impact contre un bord à partir duquel il éclate, px/s
const HOP_SPEED = 150 // px/s en se promenant
const RUN_SPEED = 560 // px/s en panique
const PANIC_MS = 9000 // durée de la panique après le dernier coup de feu
const CALM_MS = 6000 // au calme : s'il n'y a plus de lapin, un autre arrive (un seul à la fois)
const HUNT_MS = 2500
/** Au calme, le lapin reste dans cette bande en bas de l'écran (px depuis le bas). */
const CALM_BAND = 28 // chasse infernale : un nouveau lapin toutes les 2,5 s
const HUNT_WAVE = 6 // lapins qui débarquent d'un coup au début de la chasse
const BREED_MS = 20_000 // pendant la chasse, chaque lapin vivant fait un petit toutes les 20 s
const MAX = 80 // lapins (vivants ou cadavres) à l'écran au plus
const CORPSE_MS = 45_000 // un cadavre reste 45 s
const GIB_HP = -350 // un cadavre qui descend sous ces PV part en morceaux
/** Code de triche à taper au clavier (façon GTA) pour couper les lapins ; « lapin » les rappelle. */
const STOP_CODE = 'stoppaques'
const OFF_KEY = 'sss:sans-lapins' // préférence d'affichage, gardée d'une visite à l'autre
/** Raclette de lave-vitre, faite dans ChatGPT (public/lapin/raclette.webp). */
const raclette =
  typeof Image === 'undefined' ? null : Object.assign(new Image(), { src: '/lapin/raclette.webp' })
const sizeFor = () => (window.innerWidth < 640 ? 58 : 74) // largeur du cadre, px
const rand = (a: number, b: number) => a + Math.random() * (b - a)
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

type Hole = { id: number; x: number; y: number; w: number }
type Phase = 'out' | 'hole-in' | 'hole-out' | 'walk' | 'run' | 'dig' | 'held' | 'fly'

/** Un coup reçu. Coordonnées écran ; kx, ky : élan donné (ky vers le haut). */
type Hit = {
  dmg: number
  x: number
  y: number
  kx: number
  ky: number
  w: Weapon
  blast?: boolean
  /** flèche plantée : direction du vol, radians */
  arrow?: number
  /** happé par un portail */
  portal?: boolean
}
type Handle = { rect: () => DOMRect | null; hit: (h: Hit) => void }

type PKind =
  | 'blood'
  | 'gib'
  | 'fur'
  | 'spark'
  | 'confetti'
  | 'flame'
  | 'smoke'
  | 'fireball'
  | 'debris'
  | 'ember'
  | 'foam'
type P = {
  k: PKind
  x: number
  y: number
  vx: number
  vy: number
  r: number
  life: number
  max: number
  color: string
  rot: number
  vr: number
  bounces: number
}
type Fx =
  | { k: 'tracer'; x1: number; y1: number; x2: number; y2: number; life: number; color: string }
  | { k: 'ring'; x: number; y: number; r: number; max: number; life: number; color: string }
  | { k: 'bolt'; pts: [number, number][]; life: number; color: string }
  | { k: 'flash'; x: number; y: number; r: number; life: number; max: number; color: string }
  | { k: 'rays'; x: number; y: number; r: number; life: number; max: number }
  | { k: 'text'; x: number; y: number; text: string; life: number; max: number; color: string }
  | { k: 'portal'; x: number; y: number; life: number; max: number; color: string }
type Shell = { x0: number; y0: number; x1: number; y1: number; t0: number; dur: number; w: Weapon }

/** Ce que le gestionnaire prête à chaque lapin. */
type Ctx = {
  blood: (x: number, y: number, n: number, kx?: number, ky?: number) => void
  gibs: (x: number, y: number, n: number) => void
  stain: (x: number, y: number, r: number) => void
  flame: (x: number, y: number) => void
  portal: (x: number, y: number, color: string) => void
  register: (id: number, h: Handle) => void
  unregister: (id: number) => void
  panicking: () => boolean
  breed: () => void
  killed: () => void
  gone: (id: number, wasDead: boolean) => void
}

/** Armes qui lancent une tête : la photo et la couleur du cercle autour. */
const FACES: Partial<Record<string, { src: string | string[]; ring: string; r?: number }>> = {
  pierre: { src: '/lapin/pierre.webp', ring: 'rgb(230,120,70)' },
  // un des six pères Noël diaboliques, au hasard, qui tombe du ciel
  invoke: {
    src: [1, 2, 3, 4, 5, 6].map((n) => `/peres-noel/enfer/diable-${n}.webp`),
    ring: 'rgb(255,90,40)',
    r: 34,
  },
}
/** Photos des têtes, chargées à la première utilisation. */
const faceImgs = new Map<string, HTMLImageElement>()
function faceImg(src: string) {
  let img = faceImgs.get(src)
  if (!img) {
    img = new Image()
    img.src = src
    faceImgs.set(src, img)
  }
  return img
}

/** Le gestionnaire : arrivées, armes, tirs, sang et morceaux communs à tous les lapins. */

export function Bunny() {
  const toast = useToast()
  const [ids, setIds] = useState<number[]>([])
  const hunt = useHunt()
  const [weapon, setWeapon] = useState<Weapon | null>(null)
  // au calme, l'armurerie reste repliée en petit bouton ; la chasse l'ouvre
  const [armoryOpen, setArmoryOpen] = useState(isHunting)
  const [unlocked, setUnlocked] = useState<string[]>([])
  const typedRef = useRef('')
  const live = useRef(new Set<number>())
  const off = useRef(localStorage.getItem(OFF_KEY) === '1')
  // raclette après STOPPAQUES : on essuie le sang de l'écran
  const [cleaning, setCleaning] = useState(false)
  // l'os lancé au chien : il arrive et lèche l'écran (le sang part pendant qu'il lèche)
  const [bone, setBone] = useState(false)
  const [dog, setDog] = useState(false)
  const dogOn = useRef(false)
  const muted = useMuted()
  const [cleanPct, setCleanPct] = useState(0)
  // le kaïju qui surgit du bas de l'écran (arme « Kaïju des neiges »)
  const [kaiju, setKaiju] = useState<{ id: number; phase: KaijuPhase } | null>(null)
  const kaijuEl = useRef<HTMLDivElement>(null)
  // pose affichée (0-3 marche, 4 il charge, 5 il crache)
  const [kaijuFrame, setKaijuFrame] = useState(0)
  useEffect(() => {
    if (!kaiju) return
    for (let i = 1; i <= KAIJU_FRAMES; i++) new Image().src = `/kaiju/pose-${i}.webp`
    if (kaiju.phase === 'beam') {
      setKaijuFrame(4)
      const t = window.setTimeout(() => setKaijuFrame(5), 450)
      return () => window.clearTimeout(t)
    }
    let f = 0
    setKaijuFrame(0)
    const t = window.setInterval(() => setKaijuFrame((f = (f + 1) % 4)), 160)
    return () => window.clearInterval(t)
  }, [kaiju])
  /** kaïju en scène : début, et dernière fois que son laser a blessé */
  const kaijuRun = useRef<{ t0: number; lastHit: number } | null>(null)
  const wipe = useRef({ on: false, start: 0, last: null as null | { x: number; y: number } })
  const [score, setScore] = useState({ alive: 0, kills: 0 })
  const count = useRef(0)
  const lastId = useRef(0)
  const kills = useRef(0)
  const corpses = useRef(0)
  const said = useRef({ first: false, breed: false, max: false, kill: 0 })
  const handles = useRef(new Map<number, Handle>())
  const panicUntil = useRef(0)
  const weaponRef = useRef<Weapon | null>(null)
  const pointer = useRef({ x: -100, y: -100, down: false, last: -Infinity }) // -Infinity : le premier tir part tout de suite, même pour une arme lente
  const canvas = useRef<HTMLCanvasElement>(null) // taches et impacts : restent, puis pâlissent
  const fxCanvas = useRef<HTMLCanvasElement>(null) // tout ce qui bouge : redessiné à chaque image
  const parts = useRef<P[]>([])
  const fx = useRef<Fx[]>([])
  const shells = useRef<Shell[]>([])
  const pendingRespect = useRef(new Set<number>())
  const fireRef = useRef<(x: number, y: number) => void>(() => {})

  useEffect(() => {
    const pending = pendingRespect.current
    return () => {
      for (const timer of pending) window.clearTimeout(timer)
      pending.clear()
    }
  }, [])

  useEffect(() => {
    if (!hunt && weapon) setWeapon(null)
  }, [hunt, weapon])
  useEffect(() => {
    weaponRef.current = weapon
    preloadWeapon(weapon)
  }, [weapon])

  const refreshScore = useCallback(
    () => setScore({ alive: count.current - corpses.current, kills: kills.current }),
    [],
  )

  const spawn = useCallback(() => {
    // au calme, un seul lapin à la fois sur le site
    if (!isHunting() && count.current - corpses.current >= 1) return false
    if (count.current >= MAX) {
      if (!said.current.max) {
        said.current.max = true
        toast(`${MAX} lapins de Pâques. L'invasion est complète : sors l'artillerie.`)
      }
      return false
    }
    count.current++
    const id = ++lastId.current
    live.current.add(id)
    setIds((l) => [...l, id])
    refreshScore()
    return true
  }, [toast, refreshScore])

  // --- Particules -----------------------------------------------------------------------------
  const push = (p: Partial<P> & Pick<P, 'k' | 'x' | 'y'>) =>
    parts.current.length < 2500 &&
    parts.current.push({
      vx: 0,
      vy: 0,
      r: 2,
      life: 1,
      max: 1,
      color: '#fff',
      rot: rand(0, 6.28),
      vr: rand(-8, 8),
      bounces: 0,
      ...p,
    })

  const stain = (x: number, y: number, r: number) => {
    const c = canvas.current?.getContext('2d')
    if (!c) return
    c.fillStyle = `rgba(${Math.round(rand(95, 130))},4,10,0.9)`
    c.beginPath()
    c.ellipse(x, y, r * rand(0.8, 1.4), r * rand(0.6, 1), rand(0, Math.PI), 0, Math.PI * 2)
    c.fill()
  }

  const blood = (x: number, y: number, n: number, kx = 0, ky = 0) => {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2)
      const v = rand(60, 520)
      const life = rand(0.25, 0.9)
      push({
        k: 'blood',
        x,
        y,
        vx: Math.cos(a) * v + kx * 0.25,
        vy: Math.sin(a) * v - ky * 0.25,
        r: rand(1.4, 4.2),
        life,
        max: life,
        color: Math.random() < 0.5 ? 'rgb(160,8,18)' : 'rgb(120,4,12)',
      })
    }
  }

  const gibs = (x: number, y: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const a = rand(-Math.PI, 0)
      const v = rand(300, 1100)
      const fur = Math.random() < 0.35
      const life = rand(2.5, 4.5)
      push({
        k: fur ? 'fur' : 'gib',
        x: x + rand(-14, 14),
        y: y + rand(-14, 14),
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        r: fur ? rand(3, 6) : rand(4, 9),
        life,
        max: life,
        color: fur
          ? 'rgb(245,240,240)'
          : ['rgb(150,20,30)', 'rgb(190,60,70)', 'rgb(110,8,16)', 'rgb(230,150,160)'][i % 4],
      })
    }
    blood(x, y, 70)
    for (let i = 0; i < 14; i++) stain(x + rand(-50, 50), y + rand(-50, 50), rand(8, 22))
  }

  const flame = (x: number, y: number) => {
    const life = rand(0.3, 0.6)
    push({
      k: 'flame',
      x: x + rand(-10, 10),
      y: y + rand(-6, 6),
      vx: rand(-40, 40),
      vy: rand(-260, -120),
      r: rand(6, 14),
      life,
      max: life,
      color: '',
    })
  }

  const sparks = (x: number, y: number, n: number, color: string) => {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2)
      const v = rand(150, 700)
      const life = rand(0.12, 0.35)
      push({
        k: 'spark',
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        r: rand(1, 2.4),
        life,
        max: life,
        color,
      })
    }
  }

  const confetti = (x: number, y: number, n: number) => {
    const colors = ['#ff4d5a', '#ffd700', '#5effc8', '#7fd4ff', '#ff7ad9', '#ffffff']
    for (let i = 0; i < n; i++) {
      const a = rand(-Math.PI, 0)
      const v = rand(200, 700)
      const life = rand(1.5, 2.8)
      push({
        k: 'confetti',
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        r: rand(3, 6),
        life,
        max: life,
        color: colors[i % colors.length],
      })
    }
  }

  /** Impact de balle sur « l'écran » quand on rate. */
  const bulletHole = (x: number, y: number) => {
    const c = canvas.current?.getContext('2d')
    if (!c) return
    c.strokeStyle = 'rgba(255,255,255,0.45)'
    c.lineWidth = 1
    for (let i = 0; i < 6; i++) {
      const a = rand(0, Math.PI * 2)
      const l = rand(6, 16)
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
      c.stroke()
    }
    c.fillStyle = 'rgba(15,12,18,0.9)'
    c.beginPath()
    c.arc(x, y, 3.2, 0, Math.PI * 2)
    c.fill()
  }

  const ctx = useRef<Ctx>(null!)
  ctx.current = {
    blood,
    gibs,
    stain,
    flame,
    portal: (x, y, color) => fx.current.push({ k: 'portal', x, y, life: 1, max: 1, color }),
    register: (id, h) => handles.current.set(id, h),
    unregister: (id) => handles.current.delete(id),
    panicking: () => performance.now() < panicUntil.current,
    breed: () => {
      if (off.current || !isHunting()) return
      if (spawn() && !said.current.breed) {
        said.current.breed = true
        toast('Les lapins font des petits. Abats-les avant qu’ils envahissent le site.')
      }
    },
    killed: () => {
      kills.current++
      trackStat('bunny_kill')
      corpses.current++
      refreshScore()
      if (!isHunting()) {
        startHuntRef.current()
        return
      }
      const now = Date.now()
      if (now - said.current.kill > 2500) {
        said.current.kill = now
        toast(
          kills.current === 1
            ? 'Un lapin de Pâques de moins. Ici, les œufs, ce sont des chaussettes.'
            : `${kills.current} lapins de Pâques abattus.`,
        )
      }
    },
    gone: (id, wasDead) => {
      if (!live.current.delete(id)) return
      count.current--
      if (wasDead) corpses.current--
      handles.current.delete(id)
      setIds((l) => l.filter((i) => i !== id))
      refreshScore()
    },
  }

  // --- Tir --------------------------------------------------------------------------------------
  /** Touche les lapins dans un rayon r autour de (x, y). Renvoie vrai si au moins un est touché. */
  const impact = (
    x: number,
    y: number,
    r: number,
    dmg: number,
    w: Weapon,
    chained = false,
    extra: Partial<Hit> = {},
  ) => {
    let any = false
    for (const [id, h] of handles.current) {
      const rc = h.rect()
      if (!rc) continue
      const cx = clamp(x, rc.left, rc.right)
      const cy = clamp(y, rc.top, rc.bottom)
      if (Math.hypot(x - cx, y - cy) > r) continue
      any = true
      const bx = rc.left + rc.width / 2
      const side = Math.sign(bx - x) || (Math.random() < 0.5 ? -1 : 1)
      h.hit({ dmg, x: cx, y: cy, kx: side * w.knock * 0.5, ky: w.knock * 0.7, w, ...extra })
      if (w.effect === 'confetti' || w.effect === 'rainbow') confetti(cx, cy, 18)
      if (w.effect === 'chain' && !chained) {
        // l'électricité saute sur les 2 lapins les plus proches
        const others = [...handles.current]
          .filter(([o]) => o !== id)
          .map(([, o]) => ({ o, rc: o.rect() }))
          .filter((o): o is { o: Handle; rc: DOMRect } => !!o.rc)
          .map((o) => ({ ...o, d: Math.hypot(o.rc.left + o.rc.width / 2 - bx, o.rc.top - rc.top) }))
          .filter((o) => o.d < 280)
          .sort((a, b) => a.d - b.d)
          .slice(0, 2)
        for (const o of others) {
          const ox = o.rc.left + o.rc.width / 2
          const oy = o.rc.top + o.rc.height / 2
          fx.current.push({
            k: 'bolt',
            pts: zigzag(bx, rc.top + rc.height / 2, ox, oy),
            life: 0.18,
            color: w.color,
          })
          o.o.hit({ dmg: dmg * 0.5, x: ox, y: oy, kx: 0, ky: 300, w })
        }
      }
    }
    return any
  }

  /** Secoue la page (pas en mouvement réduit). */
  const shake = (px: number, fullScreen = false) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const target = fullScreen ? document.body : document.querySelector('main')
    if (!target) return
    const frames: Keyframe[] = []
    for (let i = 0; i <= 8; i++) {
      const d = px * (1 - i / 8)
      frames.push({ transform: `translate(${rand(-d, d)}px, ${rand(-d, d)}px)` })
    }
    target.animate(frames, { duration: fullScreen ? 700 : 450, easing: 'ease-out' })
  }

  /** Flèche dessinée de la pointe vers l'empennage. */
  const drawArrow = (
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    a: number,
    head: boolean,
  ) => {
    g.save()
    g.translate(x, y)
    g.rotate(a)
    g.strokeStyle = 'rgb(122,84,50)'
    g.lineWidth = 2.4
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(head ? 0 : -3, 0)
    g.lineTo(-38, 0)
    g.stroke()
    if (head) {
      g.fillStyle = 'rgb(205,210,215)'
      g.beginPath()
      g.moveTo(7, 0)
      g.lineTo(-3, -3.8)
      g.lineTo(-3, 3.8)
      g.closePath()
      g.fill()
    }
    g.fillStyle = 'rgb(193,18,31)'
    g.beginPath()
    g.moveTo(-29, 0)
    g.lineTo(-40, -5.5)
    g.lineTo(-36, 0)
    g.lineTo(-40, 5.5)
    g.closePath()
    g.fill()
    g.restore()
  }

  /** Une flèche arrive : plantée dans un lapin, ou dans l'écran si on rate. */
  const landArrow = (x: number, y: number, a: number, w: Weapon) => {
    sparks(x, y, 4, 'rgb(230,220,200)')
    const hit = impact(x, y, w.radius, w.dmg, w, false, {
      arrow: a,
      kx: Math.cos(a) * w.knock,
      ky: -Math.sin(a) * w.knock * 0.4 + 250,
    })
    if (hit) return
    const c = canvas.current?.getContext('2d')
    if (!c) return
    bulletHole(x, y)
    drawArrow(c, x, y, a, false)
  }

  const explode = (x: number, y: number, w: Weapon) => {
    const R = w.blast
    if (w.special !== 'bfg') play(R >= 150 ? 'explosion' : 'explosion-petite', R >= 150 ? 1 : 0.8)
    const tint =
      w.special === 'bfg' || w.special === 'raygun' ? 'green' : w.special === 'holy' ? 'gold' : ''
    const light = tint === 'green' ? '150,255,140' : tint === 'gold' ? '255,240,185' : '255,226,170'
    // éclair, onde de choc
    fx.current.push({ k: 'flash', x, y, r: R * 2.6, life: 0.22, max: 0.22, color: light })
    fx.current.push({
      k: 'ring',
      x,
      y,
      r: R * 0.15,
      max: R * 1.9,
      life: 0.38,
      color: `rgb(${light})`,
    })
    if (w.special === 'holy') {
      fx.current.push({ k: 'rays', x, y, r: R * 2.4, life: 1.8, max: 1.8 })
      fx.current.push({
        k: 'text',
        x,
        y: y - R * 0.6,
        text: 'Alléluia !',
        life: 2,
        max: 2,
        color: 'rgb(255,226,120)',
      })
    }
    // boule de feu qui gonfle, monte et noircit
    const n = Math.round(8 + R / 14)
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2)
      const d = rand(0, R * 0.3)
      const v = rand(R * 0.6, R * 2.2)
      const life = rand(0.45, 0.95)
      push({
        k: 'fireball',
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - R * 0.6,
        r: rand(R * 0.16, R * 0.34),
        life,
        max: life,
        color: tint,
      })
    }
    // fumée épaisse qui reste et monte
    for (let i = 0; i < n + 4; i++) {
      const life = rand(1.8, 3.4)
      push({
        k: 'smoke',
        x: x + rand(-R / 3, R / 3),
        y: y + rand(-R / 3, R / 4),
        vx: rand(-70, 70),
        vy: rand(-160, -40),
        r: rand(R / 6, R / 3.2),
        life,
        max: life,
        color: '',
      })
    }
    // débris projetés qui retombent et rebondissent
    for (let i = 0; i < 20; i++) {
      const a = rand(-Math.PI, 0)
      const v = rand(350, 1100)
      const life = rand(1.4, 3)
      push({
        k: 'debris',
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        r: rand(2, 5.5),
        life,
        max: life,
        color: ['rgb(40,32,28)', 'rgb(70,58,50)', 'rgb(25,22,22)', 'rgb(95,80,64)'][i % 4],
      })
    }
    // braises qui flottent
    for (let i = 0; i < 30; i++) {
      const life = rand(0.9, 2.4)
      push({
        k: 'ember',
        x: x + rand(-R / 4, R / 4),
        y: y + rand(-R / 4, R / 4),
        vx: rand(-260, 260),
        vy: rand(-620, -120),
        r: rand(1, 2.2),
        life,
        max: life,
        color: tint === 'green' ? 'rgb(140,255,120)' : 'rgb(255,170,60)',
      })
    }
    sparks(x, y, 50, tint === 'green' ? 'rgb(170,255,150)' : 'rgb(255,215,140)')
    if (w.effect === 'confetti' || w.effect === 'rainbow') confetti(x, y, 60)
    shake(w.special === 'respect' ? 42 : Math.min(18, 3 + R / 16), w.special === 'respect')
    // cratère de suie irrégulier
    const c = canvas.current?.getContext('2d')
    if (c) {
      for (let i = 0; i < 7; i++) {
        const ox = x + rand(-R / 4, R / 4)
        const oy = y + rand(-R / 4, R / 4)
        const rr = R * rand(0.25, 0.5)
        const g = c.createRadialGradient(ox, oy, 0, ox, oy, rr)
        g.addColorStop(0, 'rgba(18,10,8,0.5)')
        g.addColorStop(1, 'rgba(18,10,8,0)')
        c.fillStyle = g
        c.beginPath()
        c.arc(ox, oy, rr, 0, Math.PI * 2)
        c.fill()
      }
    }
    // BFG : des rayons verts frappent tous les lapins à l'écran
    if (w.special === 'bfg') {
      for (const [, h] of handles.current) {
        const rc = h.rect()
        if (!rc) continue
        const bx = rc.left + rc.width / 2
        const by = rc.top + rc.height / 2
        fx.current.push({
          k: 'bolt',
          pts: zigzag(x, y, bx, by),
          life: 0.35,
          color: 'rgb(110,255,120)',
        })
        h.hit({ dmg: 140, x: bx, y: by, kx: 0, ky: 500, w })
      }
    }
    for (const [, h] of handles.current) {
      const rc = h.rect()
      if (!rc) continue
      const bx = rc.left + rc.width / 2
      const by = rc.top + rc.height / 2
      const d = Math.hypot(bx - x, by - y)
      if (d > R + 30) continue
      const f = 1 - d / (R + 30)
      const a = Math.atan2(by - y, bx - x)
      h.hit({
        dmg: w.dmg * (0.4 + 0.6 * f),
        x: bx,
        y: by,
        kx: Math.cos(a) * w.knock * f,
        ky: -Math.sin(a) * w.knock * f + 700 * f,
        w,
        blast: true,
      })
    }
  }

  fireRef.current = (x, y) => {
    const w = weaponRef.current
    if (!w) return
    const W = window.innerWidth
    const H = window.innerHeight
    const gx = W / 2
    const gy = H + 10
    panicUntil.current = performance.now() + PANIC_MS
    const snd = shotSound(w)
    if (snd) play(snd)
    if (w.special === 'respect') {
      // Lance-Respect : la phrase culte s'affiche au-dessus de la cible
      const margin = Math.min(W / 2, 230)
      fx.current.push({
        k: 'text',
        x: clamp(x, margin, W - margin),
        y: clamp(y - 70, 60, H - 20),
        text: 'Il est où le respect ?',
        life: 2.4,
        max: 2.4,
        color: 'rgb(255,200,60)',
      })
    }
    const color =
      w.effect === 'rainbow' ? `hsl(${(performance.now() / 4) % 360} 100% 65%)` : w.color
    if (w.special === 'portal') {
      fx.current.push({ k: 'portal', x, y, life: 0.6, max: 0.6, color: w.color })
      impact(x, y, w.radius, 0, w, false, { portal: true })
    } else if (w.kind === 'arrow') {
      shells.current.push({ x0: gx, y0: gy, x1: x, y1: y, t0: performance.now(), dur: w.delay, w })
    } else if (w.kind === 'hitscan') {
      for (let i = 0; i < w.pellets; i++) {
        const a = rand(0, Math.PI * 2)
        const d = Math.sqrt(Math.random()) * w.spread
        const px = x + Math.cos(a) * d
        const py = y + Math.sin(a) * d
        if (!w.el.silent)
          fx.current.push({ k: 'tracer', x1: gx, y1: gy, x2: px, y2: py, life: 0.07, color })
        sparks(px, py, 5, color)
        if (!impact(px, py, w.radius, w.dmg, w)) bulletHole(px, py)
      }
    } else if (w.kind === 'explode') {
      // l'invocation tombe du ciel, à la verticale de la cible
      const sky = w.special === 'invoke'
      const launchBomb = () =>
        shells.current.push({
          x0: sky ? x : gx,
          y0: sky ? -80 : gy,
          x1: x,
          y1: y,
          t0: performance.now(),
          dur: Math.max(60, w.delay),
          w,
        })
      if (w.special === 'kaiju') {
        // il arrive à pied par la gauche, crache un laser qui suit la souris, puis repart
        if (kaijuRun.current) return
        const t0 = performance.now()
        kaijuRun.current = { t0, lastHit: 0 }
        setKaiju({ id: t0, phase: 'in' })
        const later = (ms: number, run: () => void) => {
          const t = window.setTimeout(() => {
            pendingRespect.current.delete(t)
            run()
          }, ms)
          pendingRespect.current.add(t)
        }
        // chaque pas fait trembler l'écran
        for (const ms of [250, 800, 1350, 1900, KAIJU.out + 300, KAIJU.out + 850, KAIJU.out + 1400])
          later(ms, () => shake(12, true))
        later(KAIJU.beam, () => {
          setKaiju((k) => k && { ...k, phase: 'beam' })
          play('souffle-kaiju')
          shake(30, true)
        })
        later(KAIJU.out, () => setKaiju((k) => k && { ...k, phase: 'out' }))
        later(KAIJU.end, () => {
          kaijuRun.current = null
          setKaiju(null)
        })
      } else if (w.special === 'respect') {
        const timer = window.setTimeout(() => {
          pendingRespect.current.delete(timer)
          launchBomb()
        }, 1000)
        pendingRespect.current.add(timer)
      } else launchBomb()
    } else if (w.kind === 'stream') {
      for (let i = 0; i < 5; i++)
        flame(x + rand(-w.radius / 2, w.radius / 2), y + rand(-w.radius / 3, w.radius / 3))
      impact(x, y, w.radius, w.dmg, w)
    } else {
      sparks(x, y, 3, color)
      impact(x, y, w.radius, w.dmg, w)
    }
  }

  // --- Arrivées ---------------------------------------------------------------------------------
  // Au calme : un seul lapin se promène (un autre le remplace s'il disparaît).
  // Chasse infernale : ils débarquent sans arrêt, jusqu'au code STOPPAQUES.
  useEffect(() => {
    // « lapin » tapé : on rappelle les lapins même s'ils étaient coupés
    const summon = () => {
      if (wipe.current.on) endCleanRef.current(false)
      off.current = false
      localStorage.removeItem(OFF_KEY)
      spawn()
    }
    window.addEventListener('santa:bunny', summon)
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    let last = 0
    const tick = () => {
      if (off.current || wipe.current.on) return // pas de lapin pendant qu'on essuie la vitre
      const hunting = isHunting()
      if (!hunting && reduce) return // pas de surprise pour qui a réduit les animations
      const now = Date.now()
      if (now - last < (hunting ? HUNT_MS : CALM_MS)) return
      last = now
      spawn()
    }
    // rechargement en pleine chasse : la vague revient tout de suite
    if (isHunting() && !off.current) for (let i = 0; i < HUNT_WAVE; i++) spawn()
    const first = setTimeout(tick, 1500)
    const every = setInterval(tick, 500)
    return () => {
      window.removeEventListener('santa:bunny', summon)
      clearTimeout(first)
      clearInterval(every)
    }
  }, [spawn])

  /** Premier lapin tué : le site passe en enfer, disparaît, et la chasse commence. */
  const startHunt = () => {
    findEgg('chasse')
    setHunt(true)
    switchHellMode(true)
    setArmoryOpen(true)
    toast(
      'Tu as tué un lapin de Pâques. Les autres arrivent. Plus de site : il faut tous les abattre.',
    )
    for (let i = 0; i < HUNT_WAVE; i++)
      setTimeout(() => isHunting() && !off.current && spawn(), 900 + i * 350)
  }
  const startHuntRef = useRef(startHunt)
  startHuntRef.current = startHunt

  // Armes secrètes : taper le nom du jeu (ailleurs que dans un champ) ou le chercher dans l'armurerie
  const unlockFrom = (text: string) => {
    for (const sct of SECRETS) {
      if (unlocked.includes(sct.game) || !sct.words.some((x) => text.includes(x))) continue
      setUnlocked((l) => (l.includes(sct.game) ? l : [...l, sct.game]))
      findEgg(sct.game === 'Godzilla' ? 'kaiju' : 'arme-secrete')
      setArmoryOpen(true)
      typedRef.current = ''
      toast(
        sct.weapons.length
          ? `${sct.game} : ${sct.weapons.map((x) => x.name).join(' et ')} ${sct.weapons.length > 1 ? 'débloqués' : 'débloqué'} dans l’armurerie.`
          : `Code ${sct.game} accepté. Les armes spéciales arrivent bientôt.`,
      )
    }
  }
  /** Code STOPPAQUES : plus aucun lapin, plus d'arrivées, page nettoyée. */
  /**
   * Fin de la chasse : le site revient (il redevient « Noël » une fois la vitre propre).
   * calm = bouton « Revenir sur le site » : un seul lapin reviendra se promener ensuite ;
   * sinon (code STOPPAQUES) plus aucun lapin.
   */
  const stopAll = (calm = false) => {
    if (!calm) findEgg('stoppaques')
    backToNoel.current = isHunting()
    setHunt(false)
    off.current = !calm
    if (calm) setArmoryOpen(false) // au calme, l'armurerie redevient un petit bouton
    if (calm) localStorage.removeItem(OFF_KEY)
    else localStorage.setItem(OFF_KEY, '1')
    afterClean.current = calm
      ? 'Vitre propre. Le site est revenu, et un lapin de Pâques aussi : ne le tue pas.'
      : 'Vitre propre. Plus aucun lapin de Pâques. Tape « lapin » pour les faire revenir.'
    live.current.clear()
    handles.current.clear()
    count.current = 0
    corpses.current = 0
    parts.current = []
    shells.current = []
    fx.current = []
    setIds([])
    setWeapon(null)
    refreshScore()
    const d = dirt()
    if (d < 0.002) {
      toast(
        calm
          ? 'Retour sur le site. Un seul lapin de Pâques reviendra : ne le tue pas.'
          : 'Code accepté : plus aucun lapin de Pâques. Tape « lapin » pour les faire revenir.',
      )
      leaveHell()
      return
    }
    // il reste du sang : la raclette apparaît, à passer sur tout l'écran
    wipe.current = { on: true, start: d, last: null }
    setCleanPct(0)
    setCleaning(true)
    toast(
      calm
        ? 'Plus de lapins. Avant de retrouver le site, passe la raclette sur le sang.'
        : 'Code accepté : plus de lapins. Reste le sang : passe la raclette sur l’écran.',
    )
  }
  const afterClean = useRef('')

  /** Part de l'écran encore tachée (0..1), mesurée sur une vignette du canvas des taches. */
  const dirt = () => {
    const cv = canvas.current
    if (!cv) return 0
    const small = document.createElement('canvas')
    small.width = 96
    small.height = 54
    const g = small.getContext('2d', { willReadFrequently: true })
    if (!g) return 0
    g.drawImage(cv, 0, 0, 96, 54)
    const px = g.getImageData(0, 0, 96, 54).data
    let n = 0
    for (let i = 3; i < px.length; i += 4) if (px[i] > 24) n++
    return n / (96 * 54)
  }

  /** Coup de raclette entre deux positions : la lame efface les taches sur son passage. */
  const bladeW = () => clamp(window.innerWidth * 0.15, 150, 320)
  const squeegee = (x1: number, y1: number, x2: number, y2: number) => {
    const BLADE = bladeW()
    const c = canvas.current?.getContext('2d')
    if (!c) return
    c.save()
    c.globalCompositeOperation = 'destination-out'
    c.fillStyle = '#000'
    c.beginPath()
    c.moveTo(x1 - BLADE / 2, y1 - 6)
    c.lineTo(x1 + BLADE / 2, y1 - 6)
    c.lineTo(x2 + BLADE / 2, y2 + BLADE * 0.08)
    c.lineTo(x2 - BLADE / 2, y2 + BLADE * 0.08)
    c.closePath()
    c.fill()
    c.fillRect(x2 - BLADE / 2, y2 - 8, BLADE, 8 + BLADE * 0.08)
    c.restore()
    // un peu de mousse aux bouts de la lame
    if (Math.random() < 0.7)
      for (const side of [-1, 1]) {
        const life = rand(0.8, 1.6)
        push({
          k: 'foam',
          x: x2 + (side * BLADE) / 2 + rand(-6, 6),
          y: y2 + rand(-4, 6),
          vx: rand(-30, 30),
          vy: rand(-20, 40),
          r: rand(2, 5),
          life,
          max: life,
          color: 'rgba(235,245,255,0.75)',
        })
      }
  }

  /** Après une chasse, le site repasse en mode Noël. */
  const backToNoel = useRef(false)
  const leaveHell = () => {
    if (!backToNoel.current) return
    backToNoel.current = false
    switchHellMode(false)
  }
  const throwBone = () => {
    if (dogOn.current) return
    dogOn.current = true
    findEgg('chien')
    setBone(true)
    window.setTimeout(() => {
      setBone(false)
      setDog(true)
    }, 850)
  }
  const dogDone = () => {
    dogOn.current = false
    setDog(false)
    endCleanRef.current(false)
    toast('Le chien a tout léché. ' + afterClean.current)
  }
  const endClean = (announce: boolean) => {
    wipe.current.on = false
    dogOn.current = false
    setBone(false)
    setDog(false)
    leaveHell()
    const cv = canvas.current
    cv?.getContext('2d')?.clearRect(0, 0, cv.width, cv.height)
    setCleaning(false)
    if (announce) toast(afterClean.current)
  }
  const endCleanRef = useRef(endClean)
  endCleanRef.current = endClean

  // jauge de propreté pendant le nettoyage
  useEffect(() => {
    if (!cleaning) return
    const id = setInterval(() => {
      const left = dirt() / Math.max(0.0001, wipe.current.start)
      setCleanPct(Math.min(100, Math.round((1 - left) * 100)))
      if (left < 0.1 && !dogOn.current) endCleanRef.current(true)
    }, 350)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dirt ne lit que des refs
  }, [cleaning])
  // le chien lèche : le sang s'efface peu à peu pendant toute sa scène
  useEffect(() => {
    if (!dog) return
    const id = setInterval(() => {
      const cv = canvas.current
      const c = cv?.getContext('2d')
      if (!cv || !c) return
      c.save()
      c.globalCompositeOperation = 'destination-out'
      c.fillStyle = 'rgba(0,0,0,0.04)'
      c.fillRect(0, 0, cv.width, cv.height)
      // un grand coup de langue au hasard
      c.fillStyle = 'rgba(0,0,0,0.5)'
      c.beginPath()
      c.ellipse(
        rand(0.2, 0.8) * cv.width,
        rand(0.2, 0.8) * cv.height,
        cv.width * 0.12,
        cv.height * 0.2,
        rand(-0.5, 0.5),
        0,
        Math.PI * 2,
      )
      c.fill()
      c.restore()
    }, 110)
    return () => clearInterval(id)
  }, [dog])
  const stopRef = useRef(stopAll)
  stopRef.current = stopAll
  const unlockRef = useRef(unlockFrom)
  unlockRef.current = unlockFrom
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tg = e.target
      if (tg instanceof Element && tg.closest('input, textarea, [contenteditable]')) return
      if (e.key.length !== 1) return
      typedRef.current = (typedRef.current + squash(e.key)).slice(-16)
      if (typedRef.current.endsWith(STOP_CODE)) {
        typedRef.current = ''
        stopRef.current()
        return
      }
      unlockRef.current(typedRef.current)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Échap : ranger l'arme
  useEffect(() => {
    if (!weapon) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setWeapon(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [weapon])

  // --- Boucle de dessin : particules, effets, projectiles, viseur, tir automatique ---------------
  useEffect(() => {
    const cv = canvas.current!
    const c = cv.getContext('2d')!
    const fxc = fxCanvas.current!
    const f = fxc.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const fit = () => {
      for (const [el, g] of [
        [cv, c],
        [fxc, f],
      ] as const) {
        el.width = window.innerWidth * dpr
        el.height = window.innerHeight * dpr
        g.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
    }
    fit()
    window.addEventListener('resize', fit)
    const fade = setInterval(() => {
      c.globalCompositeOperation = 'destination-out'
      c.fillStyle = 'rgba(0,0,0,0.02)'
      c.fillRect(0, 0, cv.width, cv.height)
      c.globalCompositeOperation = 'source-over'
    }, 500)

    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000)
      last = now
      const W = window.innerWidth
      const H = window.innerHeight
      f.clearRect(0, 0, W, H)
      const w = weaponRef.current
      const p = pointer.current

      // tir automatique tant qu'on reste appuyé
      if (w && p.down && w.auto && now - p.last >= w.rate) {
        p.last = now
        fireRef.current(p.x, p.y)
      }

      // projectiles en vol
      for (let i = shells.current.length - 1; i >= 0; i--) {
        const sh = shells.current[i]
        const sw = sh.w
        const t = (now - sh.t0) / sh.dur
        // la Sainte Grenade se pose en 0,65 s, puis on compte jusqu'à trois
        const tm = sw.special === 'holy' ? Math.min(1, (now - sh.t0) / 650) : Math.min(1, t)
        const lift = sw.base.arc ? 220 : sw.kind === 'arrow' ? 40 : 0
        const at = (u: number): [number, number] => [
          sh.x0 + (sh.x1 - sh.x0) * u,
          sh.y0 + (sh.y1 - sh.y0) * u - Math.sin(u * Math.PI) * lift,
        ]
        const [x, y] = at(tm)
        const [px2, py2] = at(Math.max(0, tm - 0.04))
        const ang = Math.atan2(y - py2, x - px2)
        if (t >= 1) {
          shells.current.splice(i, 1)
          if (sw.kind === 'arrow') landArrow(sh.x1, sh.y1, ang, sw)
          else explode(sh.x1, sh.y1, sw)
          continue
        }
        if (sw.kind === 'arrow') {
          drawArrow(f, x, y, ang, true)
        } else if (sw.special === 'holy') {
          f.fillStyle = 'rgb(235,190,70)'
          f.beginPath()
          f.arc(x, y, 10, 0, Math.PI * 2)
          f.fill()
          f.fillStyle = 'rgb(255,236,170)'
          f.beginPath()
          f.arc(x - 3, y - 3, 3, 0, Math.PI * 2)
          f.fill()
          f.strokeStyle = 'rgb(255,226,120)'
          f.lineWidth = 2.5
          f.beginPath()
          f.moveTo(x, y - 10)
          f.lineTo(x, y - 20)
          f.moveTo(x - 4.5, y - 16)
          f.lineTo(x + 4.5, y - 16)
          f.stroke()
          const wait = now - sh.t0 - 650
          if (wait > 0) {
            const words = ['Un…', 'Deux…', 'Trois !']
            const wd = words[Math.min(2, Math.floor(wait / ((sh.dur - 650) / 3)))]
            f.font = '700 26px Fraunces, Georgia, serif'
            f.textAlign = 'center'
            f.lineWidth = 4
            f.strokeStyle = 'rgba(20,10,0,0.7)'
            f.strokeText(wd, x, y - 32)
            f.fillStyle = 'rgb(255,226,120)'
            f.fillText(wd, x, y - 32)
          }
        } else if (sw.special === 'bfg' || sw.special === 'raygun') {
          const rr = sw.special === 'bfg' ? 18 : 8
          const g = f.createRadialGradient(x, y, 0, x, y, rr * 2)
          g.addColorStop(0, 'rgba(230,255,230,1)')
          g.addColorStop(0.4, 'rgba(90,255,110,0.9)')
          g.addColorStop(1, 'rgba(40,200,60,0)')
          f.globalCompositeOperation = 'lighter'
          f.fillStyle = g
          f.beginPath()
          f.arc(x, y, rr * 2, 0, Math.PI * 2)
          f.fill()
          f.globalCompositeOperation = 'source-over'
        } else if (sw.special && FACES[sw.special]) {
          // une tête ronde (Pierre, Bajram) qui tourne en vol
          const face = FACES[sw.special]!
          const srcs = Array.isArray(face.src) ? face.src : [face.src]
          const img = faceImg(srcs[Math.floor(sh.t0) % srcs.length])
          const rr = face.r ?? 22
          f.save()
          f.translate(x, y)
          f.rotate((now - sh.t0) / 90)
          f.beginPath()
          f.arc(0, 0, rr, 0, Math.PI * 2)
          f.clip()
          if (img.complete) f.drawImage(img, -rr, -rr, rr * 2, rr * 2)
          f.restore()
          f.strokeStyle = face.ring
          f.lineWidth = 2.5
          f.beginPath()
          f.arc(x, y, rr, 0, Math.PI * 2)
          f.stroke()
        } else if (sw.special === 'sheep') {
          f.fillStyle = 'rgb(245,245,240)'
          for (const [dx, dy, rr] of [
            [-6, 0, 9],
            [5, -2, 9],
            [0, 5, 8],
          ])
            (f.beginPath(), f.arc(x + dx, y + dy, rr, 0, Math.PI * 2), f.fill())
          f.fillStyle = 'rgb(40,36,34)'
          f.beginPath()
          f.ellipse(x + 15, y - 2, 6, 5, 0, 0, Math.PI * 2)
          f.fill()
        } else {
          f.fillStyle = sw.base.id === 'boules' ? sw.color : 'rgb(60,70,60)'
          f.beginPath()
          f.arc(x, y, sw.base.id === 'boules' ? 9 : 6, 0, Math.PI * 2)
          f.fill()
          if (sw.base.id === 'roquettes') {
            flame(x, y + 8)
            if (Math.random() < 0.6)
              push({
                k: 'smoke',
                x,
                y: y + 10,
                vx: rand(-20, 20),
                vy: rand(-30, 10),
                r: rand(5, 9),
                life: 0.9,
                max: 0.9,
                color: '',
              })
          }
        }
      }

      // laser du kaïju : de sa gueule jusqu'à la souris, il blesse tout ce qu'il touche
      const kr = kaijuRun.current
      const kel = kaijuEl.current
      if (kr && kel && now - kr.t0 > KAIJU.beam && now - kr.t0 < KAIJU.out) {
        const rc = kel.getBoundingClientRect()
        // gueule ouverte de la pose 6 (lueur bleue)
        const mx = rc.left + rc.width * 0.85
        const my = rc.top + rc.height * 0.26
        const tx = p.x
        const ty = p.y
        const wob = Math.sin(now / 40) * 3
        f.globalCompositeOperation = 'lighter'
        f.lineCap = 'round'
        for (const [lw, a, col] of [
          [46, 0.12, 'rgb(90,200,255)'],
          [24, 0.3, 'rgb(120,220,255)'],
          [10, 0.75, 'rgb(190,240,255)'],
          [3, 1, 'rgb(255,255,255)'],
        ] as const) {
          f.globalAlpha = a
          f.strokeStyle = col
          f.lineWidth = lw + wob
          f.beginPath()
          f.moveTo(mx, my)
          f.lineTo(tx, ty)
          f.stroke()
        }
        // boule d'énergie dans la gueule et impact au bout
        for (const [cx, cy, rr] of [
          [mx, my, 26],
          [tx, ty, 34],
        ] as const) {
          const g = f.createRadialGradient(cx, cy, 0, cx, cy, rr + wob * 2)
          g.addColorStop(0, 'rgba(255,255,255,0.95)')
          g.addColorStop(0.4, 'rgba(140,225,255,0.7)')
          g.addColorStop(1, 'rgba(90,200,255,0)')
          f.globalAlpha = 1
          f.fillStyle = g
          f.beginPath()
          f.arc(cx, cy, rr + wob * 2, 0, Math.PI * 2)
          f.fill()
        }
        f.globalAlpha = 1
        f.globalCompositeOperation = 'source-over'
        if (Math.random() < 0.6) sparks(tx, ty, 2, 'rgb(170,235,255)')
        // dégâts tous les 90 ms à ce que le rayon traverse
        if (now - kr.lastHit > 90) {
          kr.lastHit = now
          const kw = weaponRef.current?.special === 'kaiju' ? weaponRef.current : KAIJU_W
          for (const [, h] of handles.current) {
            const b = h.rect()
            if (!b) continue
            const bx = b.left + b.width / 2
            const by = b.top + b.height / 2
            if (segDist(bx, by, mx, my, tx, ty) > 44) continue
            const a = Math.atan2(ty - my, tx - mx)
            h.hit({ dmg: 38, x: bx, y: by, kx: Math.cos(a) * 500, ky: 300, w: kw })
          }
        }
      }

      // rayon laser
      if (w && w.kind === 'beam' && p.down) {
        const col = w.effect === 'rainbow' ? `hsl(${(now / 4) % 360} 100% 65%)` : w.color
        f.globalCompositeOperation = 'lighter'
        f.strokeStyle = col
        f.lineCap = 'round'
        for (const [lw, a] of [
          [14, 0.18],
          [6, 0.5],
          [2, 1],
        ] as const) {
          f.globalAlpha = a
          f.lineWidth = lw
          f.beginPath()
          f.moveTo(W / 2, H + 10)
          f.lineTo(p.x, p.y)
          f.stroke()
        }
        f.globalAlpha = 1
        f.globalCompositeOperation = 'source-over'
      }

      // effets
      for (let i = fx.current.length - 1; i >= 0; i--) {
        const e = fx.current[i]
        e.life -= dt
        if (e.life <= 0) {
          fx.current.splice(i, 1)
          continue
        }
        f.globalCompositeOperation = 'lighter'
        if (e.k === 'tracer') {
          f.strokeStyle = e.color
          f.globalAlpha = Math.min(1, e.life * 14)
          f.lineWidth = 2
          f.beginPath()
          f.moveTo(e.x1, e.y1)
          f.lineTo(e.x2, e.y2)
          f.stroke()
        } else if (e.k === 'ring') {
          // onde de choc : anneau fin et rapide
          e.r += (e.max - e.r) * Math.min(1, dt * 9)
          const k = Math.min(1, e.life / 0.38)
          f.globalAlpha = k * 0.12
          f.fillStyle = e.color
          f.beginPath()
          f.arc(e.x, e.y, e.r, 0, Math.PI * 2)
          f.fill()
          f.globalAlpha = k
          f.strokeStyle = e.color
          f.lineWidth = 1.5 + 6 * k
          f.beginPath()
          f.arc(e.x, e.y, e.r, 0, Math.PI * 2)
          f.stroke()
        } else if (e.k === 'flash') {
          const k = e.life / e.max
          const g = f.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r)
          g.addColorStop(0, `rgba(${e.color},${0.95 * k})`)
          g.addColorStop(0.3, `rgba(${e.color},${0.45 * k})`)
          g.addColorStop(1, `rgba(${e.color},0)`)
          f.fillStyle = g
          f.fillRect(0, 0, W, H)
          f.fillStyle = `rgba(${e.color},${0.16 * k})`
          f.fillRect(0, 0, W, H)
        } else if (e.k === 'rays') {
          const k = e.life / e.max
          f.save()
          f.translate(e.x, e.y)
          f.rotate((1 - k) * 0.7)
          f.fillStyle = `rgba(255,220,120,${0.22 * k})`
          for (let j = 0; j < 14; j++) {
            f.rotate((Math.PI * 2) / 14)
            f.beginPath()
            f.moveTo(0, 0)
            f.lineTo(e.r, -e.r * 0.07)
            f.lineTo(e.r, e.r * 0.07)
            f.closePath()
            f.fill()
          }
          f.restore()
        } else if (e.k === 'text') {
          const k = e.life / e.max
          f.globalCompositeOperation = 'source-over'
          f.globalAlpha = Math.min(1, k * 3)
          f.font = '700 38px Fraunces, Georgia, serif'
          f.textAlign = 'center'
          f.lineWidth = 5
          f.strokeStyle = 'rgba(20,10,0,0.7)'
          const ty = e.y - (1 - k) * 50
          f.strokeText(e.text, e.x, ty)
          f.fillStyle = e.color
          f.fillText(e.text, e.x, ty)
        } else if (e.k === 'portal') {
          const k = e.life / e.max
          const open = Math.min(1, (1 - k) * 6) * Math.min(1, k * 4)
          f.globalCompositeOperation = 'source-over'
          f.fillStyle = 'rgba(10,12,20,0.85)'
          f.beginPath()
          f.ellipse(e.x, e.y, 38 * open, 13 * open, 0, 0, Math.PI * 2)
          f.fill()
          f.globalCompositeOperation = 'lighter'
          f.strokeStyle = e.color
          f.lineWidth = 5
          f.beginPath()
          f.ellipse(e.x, e.y, 38 * open, 13 * open, 0, 0, Math.PI * 2)
          f.stroke()
        } else {
          f.strokeStyle = e.color
          f.globalAlpha = e.life * 6
          f.lineWidth = 2.5
          f.beginPath()
          e.pts.forEach(([x, y], j) => (j ? f.lineTo(x, y) : f.moveTo(x, y)))
          f.stroke()
        }
        f.globalAlpha = 1
        f.globalCompositeOperation = 'source-over'
      }

      // particules
      const ps = parts.current
      for (let i = ps.length - 1; i >= 0; i--) {
        const q = ps[i]
        q.life -= dt
        const grav =
          q.k === 'flame' || q.k === 'smoke' || q.k === 'fireball'
            ? 0
            : q.k === 'ember'
              ? -0.03
              : q.k === 'foam'
                ? 0.03
                : q.k === 'confetti'
                  ? 0.18
                  : q.k === 'spark'
                    ? 0.3
                    : q.k === 'debris'
                      ? 1
                      : 0.7
        q.vy += G * grav * dt
        const drag =
          q.k === 'fireball'
            ? 0.9
            : q.k === 'confetti'
              ? 0.97
              : q.k === 'blood'
                ? 0.985
                : q.k === 'ember' || q.k === 'smoke'
                  ? 0.98
                  : 0.995
        q.vx *= drag
        q.vy *= q.k === 'flame' || q.k === 'smoke' ? 0.97 : drag
        if (q.k === 'fireball') q.vy -= 260 * dt // l'air chaud monte
        if (q.k === 'smoke') q.vy -= 25 * dt
        q.x += q.vx * dt
        q.y += q.vy * dt
        q.rot += q.vr * dt
        if ((q.k === 'gib' || q.k === 'fur' || q.k === 'debris') && q.y > H - q.r) {
          // les morceaux rebondissent par terre puis restent en tache
          q.y = H - q.r
          q.vy = -q.vy * 0.35
          q.vx *= 0.6
          if (q.k === 'gib' && q.bounces++ === 0) stain(q.x, H - 3, q.r * 1.4)
        }
        if (q.life <= 0 || q.y > H + 40 || q.x < -40 || q.x > W + 40) {
          if (q.k === 'blood' && q.life <= 0) stain(q.x, q.y, q.r * 1.5)
          if (q.k === 'gib' && q.life <= 0) {
            c.fillStyle = q.color
            c.beginPath()
            c.ellipse(q.x, q.y, q.r, q.r * 0.7, q.rot, 0, Math.PI * 2)
            c.fill()
          }
          ps.splice(i, 1)
          continue
        }
        const a = clamp(q.life / q.max, 0, 1)
        if (q.k === 'blood') {
          f.fillStyle = q.color
          f.beginPath()
          f.arc(q.x, q.y, q.r, 0, Math.PI * 2)
          f.fill()
        } else if (q.k === 'gib' || q.k === 'fur') {
          f.save()
          f.translate(q.x, q.y)
          f.rotate(q.rot)
          f.fillStyle = q.color
          f.beginPath()
          f.ellipse(0, 0, q.r, q.r * 0.65, 0, 0, Math.PI * 2)
          f.fill()
          if (q.k === 'gib') {
            f.fillStyle = 'rgba(255,220,220,0.5)'
            f.beginPath()
            f.ellipse(-q.r * 0.3, -q.r * 0.2, q.r * 0.3, q.r * 0.2, 0, 0, Math.PI * 2)
            f.fill()
          }
          f.restore()
        } else if (q.k === 'confetti') {
          f.save()
          f.translate(q.x, q.y)
          f.rotate(q.rot)
          f.globalAlpha = Math.min(1, a * 2)
          f.fillStyle = q.color
          f.fillRect(-q.r, -q.r / 3, q.r * 2, (q.r * 2) / 3)
          f.restore()
        } else if (q.k === 'smoke') {
          const rr = q.r * (1 + (1 - a) * 1.6)
          const g = f.createRadialGradient(q.x, q.y, 0, q.x, q.y, rr)
          g.addColorStop(0, `rgba(58,50,48,${0.5 * Math.min(1, a * 1.5)})`)
          g.addColorStop(1, 'rgba(58,50,48,0)')
          f.fillStyle = g
          f.beginPath()
          f.arc(q.x, q.y, rr, 0, Math.PI * 2)
          f.fill()
        } else if (q.k === 'fireball') {
          const t = 1 - a
          const rr = q.r * (0.5 + t * 1.1)
          const heat = Math.max(0, 1 - t * 1.6)
          const g = f.createRadialGradient(q.x, q.y, 0, q.x, q.y, rr)
          if (q.color === 'green') {
            g.addColorStop(
              0,
              `rgba(${Math.round(150 + 100 * heat)},255,${Math.round(140 + 100 * heat)},${a})`,
            )
            g.addColorStop(0.45, `rgba(60,230,80,${a * 0.8})`)
            g.addColorStop(1, 'rgba(10,90,20,0)')
          } else {
            g.addColorStop(
              0,
              `rgba(255,${Math.round(180 + 70 * heat)},${Math.round(80 + 150 * heat)},${a})`,
            )
            g.addColorStop(0.45, `rgba(255,${Math.round(90 + 60 * heat)},20,${a * 0.85})`)
            g.addColorStop(1, 'rgba(120,20,5,0)')
          }
          f.globalCompositeOperation = 'lighter'
          f.fillStyle = g
          f.beginPath()
          f.arc(q.x, q.y, rr, 0, Math.PI * 2)
          f.fill()
          f.globalCompositeOperation = 'source-over'
        } else if (q.k === 'debris') {
          f.save()
          f.translate(q.x, q.y)
          f.rotate(q.rot)
          f.globalAlpha = Math.min(1, a * 3)
          f.fillStyle = q.color
          f.fillRect(-q.r, -q.r * 0.6, q.r * 2, q.r * 1.2)
          f.restore()
        } else if (q.k === 'ember') {
          f.globalCompositeOperation = 'lighter'
          f.globalAlpha = a * (0.55 + 0.45 * Math.random())
          f.fillStyle = q.color
          f.beginPath()
          f.arc(q.x, q.y, q.r, 0, Math.PI * 2)
          f.fill()
          f.globalCompositeOperation = 'source-over'
        } else {
          f.globalCompositeOperation = 'lighter'
          f.globalAlpha = a
          f.fillStyle =
            q.k === 'flame'
              ? a > 0.6
                ? 'rgb(255,210,90)'
                : a > 0.3
                  ? 'rgb(255,120,30)'
                  : 'rgb(180,30,10)'
              : q.color
          f.beginPath()
          f.arc(q.x, q.y, q.k === 'flame' ? q.r * (0.5 + a) : q.r, 0, Math.PI * 2)
          f.fill()
          f.globalCompositeOperation = 'source-over'
        }
        f.globalAlpha = 1
      }

      // raclette (image faite dans ChatGPT) : le pointeur est au milieu de la lame
      if (wipe.current.on && p.x >= 0 && raclette?.complete) {
        const rw = bladeW()
        const rh = (rw * raclette.naturalHeight) / raclette.naturalWidth
        f.save()
        f.translate(p.x, p.y)
        f.rotate(p.down ? 0.05 : 0)
        f.drawImage(raclette, -rw / 2, -7, rw, rh)
        f.restore()
      }

      // viseur
      if (w && p.x >= 0) {
        const col = w.effect === 'rainbow' ? `hsl(${(now / 4) % 360} 100% 65%)` : w.color
        const r = Math.max(12, w.kind === 'explode' ? Math.min(w.blast, 60) : w.spread || w.radius)
        f.strokeStyle = col
        f.lineWidth = 2
        f.beginPath()
        f.arc(p.x, p.y, r, 0, Math.PI * 2)
        f.stroke()
        f.beginPath()
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          f.moveTo(p.x + dx * (r - 6), p.y + dy * (r - 6))
          f.lineTo(p.x + dx * (r + 8), p.y + dy * (r + 8))
        }
        f.stroke()
        f.fillStyle = col
        f.fillRect(p.x - 1.5, p.y - 1.5, 3, 3)
      }

      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      clearInterval(fade)
      window.removeEventListener('resize', fit)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- les fonctions lues passent par des refs
  }, [])

  // --- Souris / doigt quand une arme est en main -------------------------------------------------
  const aim = (e: React.PointerEvent) => {
    pointer.current.x = e.clientX
    pointer.current.y = e.clientY
  }
  const onDown = (e: React.PointerEvent) => {
    const w = weaponRef.current
    if (!w) return
    trackStat('bunny_fire')
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    aim(e)
    pointer.current.down = true
    const now = performance.now()
    if (now - pointer.current.last >= w.rate) {
      pointer.current.last = now
      fireRef.current(e.clientX, e.clientY)
    }
  }
  const onUp = () => {
    pointer.current.down = false
  }

  // Au calme (un seul lapin), pas d'armes : on ne peut que l'attraper et le lancer.
  // Les armes n'arrivent qu'avec la chasse.
  const showArmory = hunt && !cleaning && (ids.length > 0 || !!weapon)
  // la Sainte Grenade fait partie des armes secrètes de Worms
  const available = [
    ...SECRETS.filter((x) => unlocked.includes(x.game)).flatMap((x) => x.weapons),
    INVOCATION,
    ...WEAPONS,
  ]
  const locked = SECRETS.filter((x) => !unlocked.includes(x.game))
  return (
    <>
      {kaiju && (
        <div
          key={kaiju.id}
          ref={kaijuEl}
          aria-hidden="true"
          className={cn(
            'pointer-events-none fixed bottom-0 left-0 z-[64] w-[min(70vw,560px)]',
            kaiju.phase === 'out' ? 'animate-kaiju-out' : 'animate-kaiju-in',
          )}
        >
          {kaiju.phase === 'beam' && (
            <p className="absolute top-0 left-[60%] -translate-x-1/2 -translate-y-full animate-rise font-display text-5xl font-black whitespace-nowrap text-[rgb(140,225,255)] [text-shadow:0_4px_0_rgb(10,30,60)] sm:text-7xl">
              GRAAOUUU !
            </p>
          )}
          <img
            src={`/kaiju/pose-${kaijuFrame + 1}.webp`}
            alt=""
            className={cn(
              'w-full origin-bottom drop-shadow-[0_0_40px_rgb(120,220,255)]',
              kaiju.phase === 'beam' && 'animate-kaiju-roar',
              // il repart vers la gauche : on le retourne
              kaiju.phase === 'out' && '-scale-x-100',
            )}
          />
        </div>
      )}
      <canvas
        ref={canvas}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[60]"
      />
      {ids.map((id) => (
        <OneBunny key={id} id={id} ctx={ctx} />
      ))}
      <canvas
        ref={fxCanvas}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[64]"
      />
      {cleaning && (
        <>
          <div
            aria-hidden="true"
            className="fixed inset-0 z-[66] cursor-none touch-none select-none"
            onPointerDown={(e) => {
              e.preventDefault()
              ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
              aim(e)
              pointer.current.down = true
              wipe.current.last = { x: e.clientX, y: e.clientY }
            }}
            onPointerMove={(e) => {
              aim(e)
              const last = wipe.current.last
              if (!pointer.current.down || !last) return
              squeegee(last.x, last.y, e.clientX, e.clientY)
              wipe.current.last = { x: e.clientX, y: e.clientY }
            }}
            onPointerUp={() => {
              pointer.current.down = false
              wipe.current.last = null
            }}
            onPointerCancel={() => {
              pointer.current.down = false
              wipe.current.last = null
            }}
            onPointerLeave={() => (pointer.current.x = -100)}
          />
          <div
            role="status"
            className="fixed top-20 left-1/2 z-[70] w-[min(360px,calc(100vw-24px))] -translate-x-1/2 animate-rise border-2 border-christmas-gold bg-christmas-night px-4 py-3 text-christmas-snow shadow-[5px_5px_0_var(--color-christmas-red)]"
          >
            <p className="font-display text-base font-bold">Nettoyage de la vitre</p>
            <p className="mt-0.5 text-sm text-christmas-snow/75">
              Maintiens le clic et passe la raclette sur le sang, ou lance un os au chien.
            </p>
            <div className="mt-2.5 h-2 overflow-hidden bg-white/10">
              <div
                className="h-full bg-christmas-gold transition-[width] duration-300 ease-out"
                style={{ width: `${cleanPct}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 text-xs">
              <span className="tabular-nums">{cleanPct} % propre</span>
              <button
                type="button"
                onClick={throwBone}
                disabled={bone || dog}
                className="ml-auto inline-flex items-center gap-1.5 border-2 border-christmas-night bg-christmas-gold px-2.5 py-1 font-bold text-christmas-night shadow-[2px_2px_0_var(--color-christmas-red)] transition-transform duration-150 ease-out hover:-translate-y-px active:translate-y-px disabled:opacity-60"
              >
                <Bone className="size-3.5" aria-hidden="true" />
                Lancer un os
              </button>
              <button
                type="button"
                onClick={() => endClean(true)}
                className="font-semibold text-christmas-snow/70 underline underline-offset-2 hover:text-christmas-gold"
              >
                Laisser comme ça
              </button>
            </div>
          </div>
        </>
      )}
      {bone && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[71] grid place-items-center"
        >
          <svg viewBox="0 0 64 28" className="w-28 animate-bone drop-shadow-lg">
            <path
              d="M14 9 H50 A7 7 0 1 1 55 19 A7 7 0 1 1 50 19 H14 A7 7 0 1 1 9 19 A7 7 0 1 1 14 9 Z"
              fill="oklch(0.96 0.02 85)"
              stroke="oklch(0.55 0.05 70)"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}
      {dog && (
        <div className="fixed inset-0 z-[72] animate-dog-in">
          {/* chiot détouré (WebM à fond transparent) : il apparaît seul, par-dessus le site */}
          <video
            src="/chien/chien.webm"
            autoPlay
            playsInline
            muted={muted}
            onEnded={dogDone}
            onError={dogDone}
            className="absolute bottom-0 left-1/2 h-[92vh] max-w-none -translate-x-1/2 object-contain object-bottom drop-shadow-[0_10px_30px_rgb(0_0_0/0.35)]"
            aria-label="Un chiot arrive et lèche l’écran pour enlever le sang"
          />
          <button
            type="button"
            onClick={dogDone}
            className="absolute right-4 bottom-4 border-2 border-christmas-night bg-christmas-snow px-3 py-1.5 text-sm font-bold text-christmas-night shadow-[3px_3px_0_var(--color-christmas-gold)] hover:-translate-y-px"
          >
            Passer
          </button>
        </div>
      )}
      {weapon && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[63] cursor-none touch-none"
          onPointerDown={onDown}
          onPointerMove={aim}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onPointerLeave={() => (pointer.current.x = -100)}
        />
      )}
      {hunt && !cleaning && (
        <button
          type="button"
          onClick={() => stopRef.current(true)}
          className="fixed top-3 left-3 z-[70] flex animate-rise items-center gap-2 border-2 border-christmas-gold bg-christmas-night px-3.5 py-2.5 text-sm font-semibold text-christmas-snow shadow-[4px_4px_0_var(--color-christmas-red)] transition-transform duration-150 ease-out hover:-translate-y-0.5 hover:text-christmas-gold active:translate-y-0"
        >
          <Undo2 className="size-4" aria-hidden="true" />
          Revenir sur le site
        </button>
      )}
      {showArmory && (
        <Armory
          weapons={available}
          locked={locked}
          onTyped={(t) => unlockFrom(squash(t))}
          weapon={weapon}
          onPick={(w) => {
            setWeapon(w)
            if (w) setArmoryOpen(window.innerWidth >= 640)
          }}
          open={armoryOpen}
          onOpen={setArmoryOpen}
          alive={score.alive}
          kills={score.kills}
        />
      )}
    </>
  )
}

/** Ligne brisée entre deux points, pour les arcs électriques. */
type KaijuPhase = 'in' | 'beam' | 'out'
/** Temps du kaïju, ms : il marche jusqu'à KAIJU.beam, crache jusqu'à KAIJU.out, repart. */
const KAIJU = { beam: 2300, out: 9300, end: 11500 }
const KAIJU_FRAMES = 6
const KAIJU_W = SECRETS.flatMap((x) => x.weapons).find((x) => x.special === 'kaiju')!

/** Distance d'un point au segment [a, b]. */
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax
  const dy = by - ay
  const l = dx * dx + dy * dy
  const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

function zigzag(x1: number, y1: number, x2: number, y2: number): [number, number][] {
  const pts: [number, number][] = [[x1, y1]]
  for (let i = 1; i < 8; i++) {
    const t = i / 8
    pts.push([x1 + (x2 - x1) * t + rand(-14, 14), y1 + (y2 - y1) * t + rand(-14, 14)])
  }
  pts.push([x2, y2])
  return pts
}

/** Un lapin : sort d'un trou, se promène partout, panique sous le feu ; vivant ou cadavre. */
function OneBunny({ id, ctx }: { id: number; ctx: React.RefObject<Ctx> }) {
  const [anim, setAnim] = useState<Anim>('idle')
  const [dir, setDir] = useState<1 | -1>(1)
  const [holes, setHoles] = useState<Hole[]>([])
  const [fade, setFade] = useState(false)
  const [gibbed, setGibbed] = useState(false)
  const [arrows, setArrows] = useState<{ id: number; x: number; y: number; a: number }[]>([])
  const el = useRef<HTMLDivElement>(null)
  // état physique, hors React pour tourner à 60 i/s
  const s = useRef({
    x: 0, // centre des pieds, px depuis la gauche
    y: 0, // hauteur des pieds au-dessus du bas de l'écran
    vx: 0,
    vy: 0,
    rot: 0,
    sink: 1, // 0..1 : enfoncé dans son trou
    phase: 'out' as Phase,
    tx: 0,
    ty: 0,
    trail: [] as { x: number; y: number; t: number }[],
    size: 74,
    hp: 100,
    dead: false,
    gone: false,
    hurt: 0,
    freeze: 0,
    burn: 0,
    poison: 0,
  })
  const holeId = useRef(0)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms))
  const stopTimers = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }
  const height = () => (s.current.size * cadre.h) / cadre.w

  const digHole = useCallback((x: number, y: number) => {
    const hid = ++holeId.current
    setHoles((h) => [...h.slice(-3), { id: hid, x, y, w: s.current.size * 0.9 }])
    later(() => setHoles((h) => h.filter((o) => o.id !== hid)), 14000)
  }, [])

  /** Sort d'un trou tout neuf : en bas de l'écran au calme, n'importe où pendant la chasse. */
  const emerge = useCallback(() => {
    const st = s.current
    st.size = sizeFor()
    st.x = rand(st.size, window.innerWidth - st.size)
    st.y = isHunting() ? rand(0, window.innerHeight * 0.75) : rand(0, CALM_BAND)
    st.rot = 0
    st.sink = 1
    st.phase = 'hole-out'
    digHole(st.x, st.y)
    setDir(Math.random() < 0.5 ? 1 : -1)
    setAnim('idle')
  }, [digHole])

  const goTo = (tx: number, ty: number) => {
    const st = s.current
    st.tx = clamp(tx, st.size, window.innerWidth - st.size)
    st.ty = clamp(ty, 0, window.innerHeight - height() - 10)
    setDir(st.tx > st.x ? 1 : -1)
  }

  /** Choisit la suite : se promener ailleurs, ou creuser et disparaître. */
  const next = useCallback(() => {
    const st = s.current
    if (st.dead || st.phase === 'held' || st.phase === 'fly' || st.phase === 'run') return
    if (Math.random() < 0.3) {
      st.phase = 'dig'
      setAnim('dig')
      digHole(st.x, st.y)
      later(() => {
        if (s.current.phase !== 'dig') return
        s.current.phase = 'hole-in'
        setAnim('idle')
      }, 2200)
      return
    }
    const W = window.innerWidth
    const H = window.innerHeight
    // au calme, il se promène le long du bas de l'écran
    goTo(
      st.x + rand(-0.4, 0.4) * W,
      isHunting() ? st.y + rand(-0.35, 0.35) * H : rand(0, CALM_BAND),
    )
    st.phase = 'walk'
    setAnim('hop')
    // eslint-disable-next-line react-hooks/exhaustive-deps -- goTo ne lit que des refs
  }, [digHole])

  /** Mort : il reste au sol comme cadavre (CORPSE_MS), sauf s'il part en morceaux. */
  const die = (kx: number, ky: number) => {
    const st = s.current
    st.dead = true
    st.phase = 'fly'
    st.sink = 0
    st.vx = kx
    st.vy = Math.max(280, ky)
    stopTimers()
    setAnim('dead')
    ctx.current.killed()
    setTimeout(() => setFade(true), CORPSE_MS)
    setTimeout(() => !s.current.gone && gone(), CORPSE_MS + 1000)
  }
  const gone = () => {
    s.current.gone = true
    ctx.current.unregister(id)
    ctx.current.gone(id, true)
  }
  const gib = () => {
    const st = s.current
    if (st.gone) return
    const rc = el.current?.getBoundingClientRect()
    if (rc) ctx.current.gibs(rc.left + rc.width / 2, rc.top + rc.height / 2, 26)
    if (!st.dead) ctx.current.killed()
    st.dead = true
    st.gone = true
    stopTimers()
    setGibbed(true)
    ctx.current.unregister(id)
    setTimeout(() => ctx.current.gone(id, true), 50)
  }

  const hit = (h: Hit) => {
    const st = s.current
    if (st.gone) return
    const now = performance.now()
    if (h.portal) {
      // un portail s'ouvre sous lui, un autre au plafond : il tombe de tout en haut
      if (st.phase === 'held') return
      ctx.current.portal(h.x, h.y, 'rgb(90,170,255)')
      st.x = clamp(st.x, st.size, window.innerWidth - st.size)
      st.y = window.innerHeight - height() - 6
      ctx.current.portal(st.x, 24, 'rgb(255,150,40)')
      st.phase = 'fly'
      st.sink = 0
      st.vx = rand(-80, 80)
      st.vy = -1900
      return
    }
    if (h.arrow !== undefined) {
      // la flèche reste plantée là où elle est entrée, et suit le lapin (ou son cadavre)
      const rc = el.current?.getBoundingClientRect()
      if (rc) {
        const rad = (-st.rot * Math.PI) / 180
        const dx = h.x - (rc.left + rc.width / 2)
        const dy = h.y - (rc.top + rc.height / 2)
        const lx = dx * Math.cos(rad) - dy * Math.sin(rad)
        const ly = dx * Math.sin(rad) + dy * Math.cos(rad)
        const hh = height()
        const a = h.arrow + rad
        setArrows((l) => [
          ...l.slice(-7),
          {
            id: now,
            x: clamp(st.size / 2 + lx, 6, st.size - 6),
            y: clamp(hh / 2 + ly, 6, hh - 6),
            a,
          },
        ])
      }
    }
    if (h.w.special === 'gravity' && st.phase !== 'held') {
      st.phase = 'fly'
      st.sink = 0
      st.vx = h.kx
      st.vy = h.ky
    }
    st.hp -= h.dmg
    st.hurt = now
    ctx.current.blood(h.x, h.y, Math.min(70, 5 + h.dmg * 0.35) * h.w.gore, h.kx, h.ky)
    if (h.w.effect === 'freeze') st.freeze = now + 3000
    if (h.w.effect === 'burn') st.burn = now + 3500
    if (h.w.effect === 'poison') st.poison = now + 5000
    if (!st.dead) {
      if (st.hp > 0) return
      if ((h.blast && st.hp < -40) || h.w.gore >= 3 || st.hp < -140) return gib()
      return die(h.kx, h.ky)
    }
    // un cadavre touché saute et saigne encore
    if (st.hp < GIB_HP) return gib()
    if (st.phase !== 'held') {
      st.phase = 'fly'
      st.vx += h.kx * 1.2 + rand(-120, 120)
      st.vy = Math.max(st.vy, 0) + 520 + h.ky * 0.9
    }
  }

  // Arrivée, inscription comme cible, puis reproduction tant qu'il est en vie.
  useEffect(() => {
    const c = ctx.current
    c.register(id, {
      rect: () => {
        const st = s.current
        if (st.gone || st.phase === 'out' || st.sink > 0.6) return null
        return el.current?.getBoundingClientRect() ?? null
      },
      hit: (h) => hitRef.current(h),
    })
    later(emerge, 30)
    const breed = setInterval(
      () => {
        const st = s.current
        if (!st.dead && st.phase !== 'held' && st.phase !== 'fly') ctx.current.breed()
      },
      BREED_MS + rand(-3000, 3000),
    )
    return () => {
      clearInterval(breed)
      c.unregister(id)
      // eslint-disable-next-line react-hooks/exhaustive-deps -- le tableau change après une prise en main
      timers.current.forEach(clearTimeout)
    }
  }, [emerge, ctx, id])
  const hitRef = useRef(hit)
  hitRef.current = hit
  const dieRef = useRef(die)
  dieRef.current = die
  const gibRef = useRef(gib)
  gibRef.current = gib

  // Boucle d'animation : déplacement, panique, physique du lancer, états (gel, feu, poison).
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000)
      last = now
      const st = s.current
      if (st.gone) return
      const W = window.innerWidth
      const H = window.innerHeight
      const half = st.size / 2
      const c = ctx.current
      const panic = c.panicking()
      const slow = st.freeze > now ? 0.3 : 1

      // feu et poison : dégâts dans la durée
      if (!st.dead && (st.burn > now || st.poison > now)) {
        st.hp -= ((st.burn > now ? 10 : 0) + (st.poison > now ? 7 : 0)) * dt
        if (st.burn > now && Math.random() < dt * 25)
          c.flame(st.x + rand(-half / 2, half / 2), H - st.y - height() * 0.6)
        if (st.hp <= 0) dieRef.current(0, 200)
      }
      // blessé : il laisse une traînée de sang
      if (!st.dead && st.hp < 100 && Math.random() < dt * (3 + (100 - st.hp) / 12))
        c.blood(st.x + rand(-8, 8), H - st.y - 6, 1)

      if (!st.dead && panic && (st.phase === 'walk' || st.phase === 'dig')) {
        st.phase = 'run'
        goTo(rand(0, W), rand(0, H))
        setAnim('run')
      }

      if (st.phase === 'hole-out') {
        st.sink = Math.max(0, st.sink - dt * 2.2)
        if (st.sink === 0) {
          st.phase = 'walk'
          st.tx = st.x
          st.ty = st.y
          later(next, rand(600, 1400))
        }
      } else if (st.phase === 'hole-in') {
        st.sink = Math.min(1, st.sink + dt * 2.4)
        if (st.sink === 1) {
          st.phase = 'out'
          later(() => s.current.phase === 'out' && emerge(), rand(1800, 4200))
        }
      } else if (st.phase === 'walk' || st.phase === 'run') {
        const dx = st.tx - st.x
        const dy = st.ty - st.y
        const d = Math.hypot(dx, dy)
        const v = (st.phase === 'run' ? RUN_SPEED : HOP_SPEED) * slow * dt
        if (d > 2) {
          const k = Math.min(1, v / d)
          st.x += dx * k
          st.y += dy * k
        }
        if (Math.hypot(st.tx - st.x, st.ty - st.y) <= 2) {
          if (st.phase === 'run') {
            if (panic) goTo(rand(0, W), rand(0, H))
            else {
              st.phase = 'walk'
              setAnim('idle')
              later(next, rand(500, 1500))
            }
          } else if (d > 2) {
            setAnim('idle')
            later(next, rand(500, 1800))
          }
        }
      } else if (st.phase === 'fly') {
        st.vy -= G * dt
        st.x += st.vx * dt
        st.y += st.vy * dt
        st.rot += (st.vx / 400) * dt * 60
        let impact = 0
        let ix = st.x
        let iy = H - st.y - half
        let nx = 0
        let ny = 0
        if (st.x < half) {
          impact = Math.abs(st.vx)
          st.x = half
          st.vx = -st.vx * 0.4
          ix = 0
          nx = 1
        } else if (st.x > W - half) {
          impact = Math.abs(st.vx)
          st.x = W - half
          st.vx = -st.vx * 0.4
          ix = W
          nx = -1
        }
        if (st.y > H - st.size) {
          impact = Math.max(impact, Math.abs(st.vy))
          st.y = H - st.size
          st.vy = -st.vy * 0.3
          iy = 0
          ny = 1
        }
        if (st.y < 0) {
          impact = Math.max(impact, Math.abs(st.vy))
          st.y = 0
          st.vy = Math.abs(st.vy) * 0.3 < 60 ? 0 : -st.vy * 0.3
          st.vx *= 0.7
          iy = H
          ny = -1
        }
        if (impact > SPLAT_SPEED) {
          // éclaboussure sur le bord touché
          for (let i = 0; i < 9; i++) c.stain(ix + rand(-18, 18), iy + rand(-18, 18), rand(6, 16))
          c.blood(ix, iy, Math.min(60, 20 + impact / 40), nx * 600, -ny * 600)
          if (!st.dead) {
            dieRef.current(st.vx * 0.2, 0)
            st.vx *= 0.2
          } else {
            st.hp -= impact / 6
            if (st.hp < GIB_HP) gibRef.current()
          }
        }
        if (st.y === 0 && Math.abs(st.vy) < 1) {
          st.vx *= 0.85
          if (Math.abs(st.vx) < 20) st.rot = 0
          if (!st.dead && Math.abs(st.vx) < 40) {
            // retombé sur ses pattes, sonné, il file se cacher
            st.phase = 'walk'
            st.rot = 0
            st.vx = 0
            st.tx = st.x
            st.ty = 0
            setAnim('idle')
            later(() => {
              if (s.current.phase !== 'walk') return
              s.current.phase = 'dig'
              setAnim('dig')
              digHole(s.current.x, 0)
              later(() => {
                if (s.current.phase === 'dig') s.current.phase = 'hole-in'
              }, 1600)
            }, 900)
          }
        }
        if (st.phase === 'fly') st.vx *= 0.995
      }

      const node = el.current
      if (node) {
        const down = st.sink * height()
        node.style.transform = `translate(${st.x - half}px, ${-st.y + down}px) rotate(${st.rot}deg)`
        node.style.clipPath = st.sink > 0 ? `inset(0 0 ${down}px 0)` : 'none'
        node.style.filter =
          now - st.hurt < 110
            ? 'sepia(1) saturate(8) hue-rotate(-50deg)'
            : st.freeze > now
              ? 'hue-rotate(170deg) saturate(1.8) brightness(1.15)'
              : st.burn > now
                ? 'sepia(0.8) saturate(3) hue-rotate(-25deg)'
                : st.poison > now
                  ? 'hue-rotate(70deg) saturate(2)'
                  : ''
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- goTo et height ne lisent que des refs
  }, [next, emerge, digHole, ctx, id])

  // Attraper et lancer, vivant ou mort (sans arme en main)
  const onDown = (e: React.PointerEvent) => {
    const st = s.current
    if (st.gone || st.sink > 0.4) return
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    if (!st.dead) stopTimers()
    st.phase = 'held'
    findEgg('lapin')
    st.rot = 0
    st.sink = 0
    st.trail = [{ x: e.clientX, y: e.clientY, t: performance.now() }]
    if (!st.dead) setAnim('held')
  }
  const onMove = (e: React.PointerEvent) => {
    const st = s.current
    if (st.phase !== 'held') return
    // tenu par les oreilles : le haut du cadre suit le pointeur
    st.x = e.clientX
    st.y = window.innerHeight - e.clientY - height()
    st.trail.push({ x: e.clientX, y: e.clientY, t: performance.now() })
    st.trail = st.trail.filter((p) => performance.now() - p.t < 90)
    const dx = st.trail.length > 1 ? st.trail[st.trail.length - 1].x - st.trail[0].x : 0
    if (Math.abs(dx) > 3) setDir(dx > 0 ? 1 : -1)
  }
  const onUp = () => {
    const st = s.current
    if (st.phase !== 'held') return
    const t = st.trail
    const a = t[0]
    const b = t[t.length - 1]
    const dt = Math.max(0.016, (b.t - a.t) / 1000)
    st.vx = clamp((b.x - a.x) / dt, -4200, 4200)
    st.vy = clamp(-(b.y - a.y) / dt, -4200, 4200)
    st.phase = 'fly'
  }

  if (gibbed) return null
  const size = s.current.size
  const look = LOOK[anim]
  return (
    <>
      {holes.map((h) => (
        <span
          key={h.id}
          aria-hidden="true"
          className="pointer-events-none fixed z-[61] h-[10px] -translate-x-1/2 animate-hole rounded-[50%] bg-[radial-gradient(ellipse_at_50%_30%,oklch(0.16_0.03_50),oklch(0.28_0.05_55)_60%,oklch(0.36_0.06_60))] shadow-[0_-3px_0_-1px_oklch(0.42_0.07_60)]"
          style={{ left: h.x, bottom: h.y - 4, width: h.w }}
        />
      ))}
      <div
        ref={el}
        className={`fixed bottom-0 left-0 z-[62] origin-[50%_60%] transition-opacity duration-1000 ${fade ? 'opacity-0' : ''}`}
        style={{
          width: size,
          aspectRatio: `${cadre.w} / ${cadre.h}`,
          transform: 'translateY(200%)',
        }}
      >
        <button
          type="button"
          aria-label="Un lapin de Pâques s'est infiltré : attrape-le"
          className="block size-full cursor-grab touch-none select-none active:cursor-grabbing"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <span
            key={anim}
            className={`absolute inset-0 bg-size-[600%_100%] bg-no-repeat ${look.ms ? 'animate-sprite' : ''} ${look.cls ?? ''}`}
            style={{
              backgroundImage: `url(/lapin/${look.strip}.webp)`,
              animationDuration: look.ms ? `${look.ms}ms` : undefined,
              backgroundPositionX: look.frame !== undefined ? `${look.frame * 20}%` : undefined,
              scale: `${dir} 1`,
            }}
          />
        </button>
        {arrows.map((ar) => (
          <span
            key={ar.id}
            aria-hidden="true"
            className="pointer-events-none absolute h-[2.5px] w-[36px] origin-[0_50%] rounded-full bg-[rgb(122,84,50)]"
            style={{
              left: ar.x,
              top: ar.y,
              transform: `translateY(-50%) rotate(${ar.a + Math.PI}rad)`,
            }}
          >
            <span className="absolute -top-[4px] -right-[2px] h-[10px] w-[11px] bg-christmas-red [clip-path:polygon(0_50%,100%_0,72%_50%,100%_100%)]" />
            <span className="absolute -top-[2.5px] -left-[3px] size-[7px] rounded-full bg-[rgb(130,6,16)]" />
          </span>
        ))}
      </div>
    </>
  )
}
