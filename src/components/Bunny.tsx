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
import { useToast } from '@/components/Toaster'
import { Armory } from '@/components/Armory'
import type { Weapon } from '@/lib/weapons'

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
const ARRIVAL_MS = 30_000 // un nouveau lapin toutes les 30 s
const BREED_MS = 20_000 // chaque lapin vivant fait un petit toutes les 20 s
const MAX = 80 // lapins (vivants ou cadavres) à l'écran au plus
const CORPSE_MS = 45_000 // un cadavre reste 45 s
const GIB_HP = -350 // un cadavre qui descend sous ces PV part en morceaux
const sizeFor = () => (window.innerWidth < 640 ? 58 : 74) // largeur du cadre, px
const rand = (a: number, b: number) => a + Math.random() * (b - a)
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

type Hole = { id: number; x: number; y: number; w: number }
type Phase = 'out' | 'hole-in' | 'hole-out' | 'walk' | 'run' | 'dig' | 'held' | 'fly'

/** Un coup reçu. Coordonnées écran ; kx, ky : élan donné (ky vers le haut). */
type Hit = { dmg: number; x: number; y: number; kx: number; ky: number; w: Weapon; blast?: boolean }
type Handle = { rect: () => DOMRect | null; hit: (h: Hit) => void }

type PKind = 'blood' | 'gib' | 'fur' | 'spark' | 'confetti' | 'flame' | 'smoke'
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
type Shell = { x0: number; y0: number; x1: number; y1: number; t0: number; dur: number; w: Weapon }

/** Ce que le gestionnaire prête à chaque lapin. */
type Ctx = {
  blood: (x: number, y: number, n: number, kx?: number, ky?: number) => void
  gibs: (x: number, y: number, n: number) => void
  stain: (x: number, y: number, r: number) => void
  flame: (x: number, y: number) => void
  register: (id: number, h: Handle) => void
  unregister: (id: number) => void
  panicking: () => boolean
  breed: () => void
  killed: () => void
  gone: (id: number, wasDead: boolean) => void
}

/** Le gestionnaire : arrivées, armes, tirs, sang et morceaux communs à tous les lapins. */
export function Bunny() {
  const toast = useToast()
  const [ids, setIds] = useState<number[]>([])
  const [weapon, setWeapon] = useState<Weapon | null>(null)
  const [armoryOpen, setArmoryOpen] = useState(true)
  const [score, setScore] = useState({ alive: 0, kills: 0 })
  const count = useRef(0)
  const lastId = useRef(0)
  const kills = useRef(0)
  const corpses = useRef(0)
  const said = useRef({ first: false, breed: false, max: false, kill: 0 })
  const handles = useRef(new Map<number, Handle>())
  const panicUntil = useRef(0)
  const weaponRef = useRef<Weapon | null>(null)
  const pointer = useRef({ x: -100, y: -100, down: false, last: 0 })
  const canvas = useRef<HTMLCanvasElement>(null) // taches et impacts : restent, puis pâlissent
  const fxCanvas = useRef<HTMLCanvasElement>(null) // tout ce qui bouge : redessiné à chaque image
  const parts = useRef<P[]>([])
  const fx = useRef<Fx[]>([])
  const shells = useRef<Shell[]>([])
  const fireRef = useRef<(x: number, y: number) => void>(() => {})

  useEffect(() => {
    weaponRef.current = weapon
  }, [weapon])

  const refreshScore = useCallback(
    () => setScore({ alive: count.current - corpses.current, kills: kills.current }),
    [],
  )

  const spawn = useCallback(() => {
    if (count.current >= MAX) {
      if (!said.current.max) {
        said.current.max = true
        toast(`${MAX} lapins de Pâques. L'invasion est complète : sors l'artillerie.`)
      }
      return false
    }
    count.current++
    const id = ++lastId.current
    setIds((l) => [...l, id])
    if (!said.current.first) {
      said.current.first = true
      setArmoryOpen(true)
      toast('Un lapin de Pâques s’est infiltré. Prends une arme dans l’armurerie.')
    }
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
    register: (id, h) => handles.current.set(id, h),
    unregister: (id) => handles.current.delete(id),
    panicking: () => performance.now() < panicUntil.current,
    breed: () => {
      if (spawn() && !said.current.breed) {
        said.current.breed = true
        toast('Les lapins font des petits. Abats-les avant qu’ils envahissent le site.')
      }
    },
    killed: () => {
      kills.current++
      corpses.current++
      refreshScore()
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
      count.current--
      if (wasDead) corpses.current--
      handles.current.delete(id)
      setIds((l) => l.filter((i) => i !== id))
      refreshScore()
    },
  }

  // --- Tir --------------------------------------------------------------------------------------
  /** Touche les lapins dans un rayon r autour de (x, y). Renvoie vrai si au moins un est touché. */
  const impact = (x: number, y: number, r: number, dmg: number, w: Weapon, chained = false) => {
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
      h.hit({ dmg, x: cx, y: cy, kx: side * w.knock * 0.5, ky: w.knock * 0.7, w })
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

  const explode = (x: number, y: number, w: Weapon) => {
    const R = w.blast
    fx.current.push({ k: 'ring', x, y, r: 10, max: R, life: 0.45, color: w.color })
    sparks(x, y, 40, 'rgb(255,200,90)')
    for (let i = 0; i < 10; i++) {
      const life = rand(0.6, 1.2)
      push({
        k: 'smoke',
        x: x + rand(-R / 3, R / 3),
        y: y + rand(-R / 3, R / 3),
        vx: rand(-40, 40),
        vy: rand(-90, -20),
        r: rand(R / 6, R / 3),
        life,
        max: life,
        color: '',
      })
    }
    for (let i = 0; i < 6; i++) flame(x + rand(-R / 3, R / 3), y + rand(-R / 4, R / 4))
    if (w.effect === 'confetti' || w.effect === 'rainbow') confetti(x, y, 60)
    // trace de brûlure
    const c = canvas.current?.getContext('2d')
    if (c) {
      const g = c.createRadialGradient(x, y, 0, x, y, R * 0.6)
      g.addColorStop(0, 'rgba(20,12,10,0.55)')
      g.addColorStop(1, 'rgba(20,12,10,0)')
      c.fillStyle = g
      c.beginPath()
      c.arc(x, y, R * 0.6, 0, Math.PI * 2)
      c.fill()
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
    const color =
      w.effect === 'rainbow' ? `hsl(${(performance.now() / 4) % 360} 100% 65%)` : w.color
    if (w.kind === 'hitscan') {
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
      shells.current.push({
        x0: gx,
        y0: gy,
        x1: x,
        y1: y,
        t0: performance.now(),
        dur: Math.max(60, w.delay),
        w,
      })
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
  useEffect(() => {
    const now = () => spawn()
    window.addEventListener('santa:bunny', now)
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const every = reduce ? undefined : setInterval(now, ARRIVAL_MS)
    return () => {
      window.removeEventListener('santa:bunny', now)
      clearInterval(every)
    }
  }, [spawn])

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
        const s = shells.current[i]
        const t = (now - s.t0) / s.dur
        if (t >= 1) {
          shells.current.splice(i, 1)
          explode(s.x1, s.y1, s.w)
          continue
        }
        const x = s.x0 + (s.x1 - s.x0) * t
        const y = s.y0 + (s.y1 - s.y0) * t - (s.w.base.arc ? Math.sin(t * Math.PI) * 220 : 0)
        f.fillStyle = s.w.base.id === 'boules' ? s.w.color : 'rgb(60,70,60)'
        f.beginPath()
        f.arc(x, y, s.w.base.id === 'boules' ? 9 : 6, 0, Math.PI * 2)
        f.fill()
        if (s.w.base.id === 'roquettes') flame(x, y + 8)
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
          e.r += (e.max - e.r) * Math.min(1, dt * 12)
          f.globalAlpha = e.life * 2
          f.fillStyle = 'rgba(255,190,90,0.35)'
          f.beginPath()
          f.arc(e.x, e.y, e.r * 0.8, 0, Math.PI * 2)
          f.fill()
          f.strokeStyle = e.color
          f.lineWidth = 4
          f.beginPath()
          f.arc(e.x, e.y, e.r, 0, Math.PI * 2)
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
          q.k === 'flame' || q.k === 'smoke'
            ? 0
            : q.k === 'confetti'
              ? 0.18
              : q.k === 'spark'
                ? 0.3
                : 0.7
        q.vy += G * grav * dt
        const drag = q.k === 'confetti' ? 0.97 : q.k === 'blood' ? 0.985 : 0.995
        q.vx *= drag
        q.vy *= q.k === 'flame' || q.k === 'smoke' ? 0.97 : drag
        q.x += q.vx * dt
        q.y += q.vy * dt
        q.rot += q.vr * dt
        if ((q.k === 'gib' || q.k === 'fur') && q.y > H - q.r) {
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
          f.globalAlpha = a * 0.35
          f.fillStyle = 'rgb(60,55,55)'
          f.beginPath()
          f.arc(q.x, q.y, q.r * (1.6 - a * 0.6), 0, Math.PI * 2)
          f.fill()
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

  const showArmory = ids.length > 0 || !!weapon
  return (
    <>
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
      {showArmory && (
        <Armory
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

  /** Sort d'un trou tout neuf, n'importe où sur la page. */
  const emerge = useCallback(() => {
    const st = s.current
    st.size = sizeFor()
    st.x = rand(st.size, window.innerWidth - st.size)
    st.y = rand(0, window.innerHeight * 0.75)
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
    goTo(st.x + rand(-0.4, 0.4) * W, st.y + rand(-0.35, 0.35) * H)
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
      </div>
    </>
  )
}
