// Les lapins de Pâques clandestins (chaussette cachée).
// Le père Noël trouve dommage que les « easter eggs » portent le nom d'une autre fête : alors des
// lapins de Pâques s'infiltrent sur le site. Chacun sort d'un trou, sautille en bas de l'écran,
// creuse d'autres trous et y replonge. On peut l'attraper à la souris (ou au doigt) et le
// balancer : contre un bord, assez fort, il éclate. En 2D.
//
// Invasion : un lapin arrive toutes les 30 secondes, et chaque lapin laissé en vie se reproduit
// toutes les 20 secondes. Si on ne les tue pas, ils se multiplient (jusqu'à MAX à l'écran, pour
// que la page reste utilisable). Taper « lapin » en fait venir un tout de suite.
// Images : bandes de 6 poses (public/lapin/*.webp), faites dans ChatGPT puis découpées au même
// cadre (pieds sur la même ligne, même échelle), comme la mascotte de Design Création.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useToast } from '@/components/Toaster'

import cadre from '../../public/lapin/cadre.json'

type Anim = 'hop' | 'idle' | 'dig' | 'held' | 'dead'
// Deux bandes seulement (saut, creusage). Les autres états réutilisent une pose figée de la
// bande de saut : accroupi au repos, corps étiré qui gigote quand on le tient, sur le dos K.O.
const LOOK: Record<Anim, { strip: 'hop' | 'dig'; ms?: number; frame?: number; cls?: string }> = {
  hop: { strip: 'hop', ms: 620 },
  dig: { strip: 'dig', ms: 520 },
  idle: { strip: 'hop', frame: 5 },
  held: { strip: 'hop', frame: 2, cls: 'animate-wiggle' },
  dead: { strip: 'hop', frame: 0, cls: 'rotate-180 brightness-90 saturate-50' },
}

const G = 2600 // gravité, px/s²
const SPLAT_SPEED = 950 // vitesse d'impact à partir de laquelle il éclate, px/s
const HOP_SPEED = 150 // px/s en sautillant
const ARRIVAL_MS = 30_000 // un nouveau lapin toutes les 30 s
const BREED_MS = 20_000 // chaque lapin vivant fait un petit toutes les 20 s
const MAX = 80 // lapins à l'écran au plus, sinon la page devient injouable
const sizeFor = () => (window.innerWidth < 640 ? 58 : 74) // largeur du cadre, en px
const rand = (a: number, b: number) => a + Math.random() * (b - a)

type Hole = { id: number; x: number; w: number }
type Drop = { x: number; y: number; vx: number; vy: number; r: number }
type Phase = 'out' | 'hole-in' | 'hole-out' | 'walk' | 'dig' | 'held' | 'fly' | 'dead'

/** Ce que le gestionnaire prête à chaque lapin : le sang partagé et les événements. */
type Ctx = {
  stain: (x: number, y: number, r: number) => void
  splash: (drops: Drop[]) => void
  breed: () => void
  killed: () => void
  gone: (id: number) => void
}

/** Le gestionnaire : arrivées, reproduction, sang et taches communs à tous les lapins. */
export function Bunny() {
  const toast = useToast()
  const [ids, setIds] = useState<number[]>([])
  const count = useRef(0)
  const lastId = useRef(0)
  const kills = useRef(0)
  const said = useRef({ breed: false, max: false, kill: 0 })
  const canvas = useRef<HTMLCanvasElement>(null) // taches : restent, puis pâlissent
  const fxCanvas = useRef<HTMLCanvasElement>(null) // gouttes en vol : redessinées à chaque image
  const drops = useRef<Drop[]>([])

  const spawn = useCallback(() => {
    if (count.current >= MAX) {
      if (!said.current.max) {
        said.current.max = true
        toast(`${MAX} lapins de Pâques. L'invasion est complète : il faut en balancer.`)
      }
      return false
    }
    count.current++
    const id = ++lastId.current
    setIds((l) => [...l, id])
    return true
  }, [toast])

  const ctx = useRef<Ctx>(null!)
  ctx.current = {
    stain: (x, y, r) => {
      const c = canvas.current?.getContext('2d')
      if (!c) return
      c.fillStyle = 'oklch(0.42 0.17 25 / 0.9)'
      c.beginPath()
      c.ellipse(x, y, r * rand(0.8, 1.4), r * rand(0.6, 1), rand(0, Math.PI), 0, Math.PI * 2)
      c.fill()
    },
    splash: (list) => drops.current.push(...list),
    breed: () => {
      if (spawn() && !said.current.breed) {
        said.current.breed = true
        toast('Le lapin a fait des petits. Balance-les avant qu’ils envahissent le site.')
      }
    },
    killed: () => {
      kills.current++
      const now = Date.now()
      // un message de temps en temps, pas un par lapin
      if (now - said.current.kill > 2500) {
        said.current.kill = now
        toast(
          kills.current === 1
            ? 'Un lapin de Pâques de moins. Ici, les œufs, ce sont des chaussettes.'
            : `${kills.current} lapins de Pâques balancés. Il en reste ${count.current - 1}.`,
        )
      }
    },
    gone: (id) => {
      count.current--
      setIds((l) => l.filter((i) => i !== id))
    },
  }

  // Arrivées : toutes les 30 s, et tout de suite avec « lapin ».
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

  // Sang : gouttes en vol, taches qui pâlissent peu à peu.
  useEffect(() => {
    const cv = canvas.current!
    const c = cv.getContext('2d')!
    const fx = fxCanvas.current!
    const f = fx.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const fit = () => {
      for (const [el, g] of [
        [cv, c],
        [fx, f],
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
      c.fillStyle = 'rgba(0,0,0,0.04)'
      c.fillRect(0, 0, cv.width, cv.height)
      c.globalCompositeOperation = 'source-over'
    }, 400)
    let raf = 0
    let last = performance.now()
    const tick = (t: number) => {
      const dt = Math.min(0.04, (t - last) / 1000)
      last = t
      const W = window.innerWidth
      const H = window.innerHeight
      const ds = drops.current
      if (ds.length || fx.dataset.dirty) {
        f.clearRect(0, 0, W, H)
        fx.dataset.dirty = ds.length ? '1' : ''
      }
      for (let i = ds.length - 1; i >= 0; i--) {
        const d = ds[i]
        d.vy += G * 0.6 * dt
        d.x += d.vx * dt
        d.y += d.vy * dt
        if (d.y > H - 2 || d.x < 0 || d.x > W) {
          ctx.current.stain(Math.max(0, Math.min(W, d.x)), Math.min(H - 2, d.y), d.r * 1.6)
          ds.splice(i, 1)
        } else {
          f.fillStyle = 'oklch(0.48 0.19 25)'
          f.beginPath()
          f.arc(d.x, d.y, d.r, 0, Math.PI * 2)
          f.fill()
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      clearInterval(fade)
      window.removeEventListener('resize', fit)
    }
  }, [])

  return (
    <>
      <canvas
        ref={canvas}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[60]"
      />
      <canvas
        ref={fxCanvas}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[60]"
      />
      {ids.map((id) => (
        <OneBunny key={id} id={id} ctx={ctx} />
      ))}
    </>
  )
}

/** Un lapin : sort d'un trou, se promène, creuse, se reproduit ; on peut l'attraper et le lancer. */
function OneBunny({ id, ctx }: { id: number; ctx: React.RefObject<Ctx> }) {
  const [anim, setAnim] = useState<Anim>('idle')
  const [dir, setDir] = useState<1 | -1>(1)
  const [holes, setHoles] = useState<Hole[]>([])
  const [fade, setFade] = useState(false)
  const el = useRef<HTMLDivElement>(null)
  // état physique, hors React pour tourner à 60 i/s
  const s = useRef({
    x: 0, // centre des pieds, px depuis la gauche
    y: 0, // hauteur des pieds au-dessus du bas de l'écran
    vx: 0,
    vy: 0,
    rot: 0,
    sink: 0, // 0..1 : enfoncé dans son trou
    phase: 'out' as Phase,
    target: 0,
    trail: [] as { x: number; y: number; t: number }[],
    size: 74,
  })
  const holeId = useRef(0)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms))
  const dirRef = useRef<1 | -1>(1)
  useEffect(() => {
    dirRef.current = dir
  }, [dir])

  const play = useCallback((a: Anim) => setAnim(a), [])
  const digHole = useCallback((x: number) => {
    const hid = ++holeId.current
    setHoles((h) => [...h.slice(-3), { id: hid, x, w: s.current.size * 0.9 }])
    later(() => setHoles((h) => h.filter((o) => o.id !== hid)), 14000)
  }, [])

  /** Sort d'un trou tout neuf à un endroit au hasard. */
  const emerge = useCallback(() => {
    const st = s.current
    st.size = sizeFor()
    st.x = rand(st.size, window.innerWidth - st.size)
    st.y = 0
    st.rot = 0
    st.sink = 1
    st.phase = 'hole-out'
    digHole(st.x)
    setDir(Math.random() < 0.5 ? 1 : -1)
    play('idle')
  }, [digHole, play])

  /** Choisit la suite : sautiller ailleurs, ou creuser et disparaître. */
  const next = useCallback(() => {
    const st = s.current
    if (st.phase === 'dead' || st.phase === 'held' || st.phase === 'fly') return
    if (Math.random() < 0.35) {
      st.phase = 'dig'
      play('dig')
      digHole(st.x + dirRef.current * st.size * 0.15)
      later(() => {
        if (s.current.phase !== 'dig') return
        s.current.phase = 'hole-in'
        play('idle')
      }, 2200)
      return
    }
    const w = window.innerWidth
    st.target = Math.max(st.size, Math.min(w - st.size, st.x + rand(-0.45, 0.45) * w))
    setDir(st.target > st.x ? 1 : -1)
    st.phase = 'walk'
    play('hop')
  }, [digHole, play])

  // Arrivée, puis reproduction tant qu'il est en vie (et pas dans la main ou en l'air).
  useEffect(() => {
    later(emerge, 30)
    const breed = setInterval(
      () => {
        const p = s.current.phase
        if (p !== 'dead' && p !== 'held' && p !== 'fly') ctx.current.breed()
      },
      BREED_MS + rand(-3000, 3000),
    )
    return () => {
      clearInterval(breed)
      // eslint-disable-next-line react-hooks/exhaustive-deps -- le tableau change après une prise en main
      timers.current.forEach(clearTimeout)
    }
  }, [emerge, ctx])

  // Boucle d'animation : déplacement et physique du lancer.
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000)
      last = now
      const st = s.current
      const W = window.innerWidth
      const H = window.innerHeight
      const half = st.size / 2

      if (st.phase === 'hole-out') {
        st.sink = Math.max(0, st.sink - dt * 2.2)
        if (st.sink === 0) {
          st.phase = 'walk'
          st.target = st.x
          later(next, rand(600, 1400))
        }
      } else if (st.phase === 'hole-in') {
        st.sink = Math.min(1, st.sink + dt * 2.4)
        if (st.sink === 1) {
          st.phase = 'out'
          later(() => s.current.phase === 'out' && emerge(), rand(1800, 4200))
        }
      } else if (st.phase === 'walk') {
        const d = st.target - st.x
        if (Math.abs(d) > 2) {
          st.x += Math.sign(d) * Math.min(Math.abs(d), HOP_SPEED * dt)
          if (Math.abs(st.target - st.x) <= 2) {
            setAnim('idle')
            later(next, rand(500, 1800))
          }
        }
      } else if (st.phase === 'fly' || st.phase === 'dead') {
        st.vy -= G * dt
        st.x += st.vx * dt
        st.y += st.vy * dt
        st.rot += (st.vx / 400) * dt * 60 * (st.phase === 'fly' ? 1 : 0)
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
          impact = Math.max(impact, Math.abs(st.vy) * (st.phase === 'fly' ? 1 : 0))
          st.y = 0
          st.vy = Math.abs(st.vy) * 0.3 < 60 ? 0 : -st.vy * 0.3
          st.vx *= 0.7
          iy = H
          ny = -1
        }
        if (impact && st.phase === 'fly' && impact > SPLAT_SPEED) {
          // éclaboussure : grosse tache sur le bord touché, gouttes projetées
          st.phase = 'dead'
          st.vx *= 0.2 // K.O. : il glisse au pied du mur au lieu de rebondir
          setAnim('dead')
          const c = ctx.current
          for (let i = 0; i < 9; i++) c.stain(ix + rand(-18, 18), iy + rand(-18, 18), rand(6, 16))
          const n = Math.min(70, 30 + impact / 40)
          const list: Drop[] = []
          for (let i = 0; i < n; i++) {
            const a = Math.atan2(-ny, nx) + rand(-1.2, 1.2)
            const v = rand(150, 650) * (impact / 1400)
            list.push({
              x: ix,
              y: iy,
              vx: Math.cos(a) * v + (nx ? 0 : rand(-120, 120)),
              vy: Math.sin(a) * v,
              r: rand(1.5, 4.5),
            })
          }
          c.splash(list)
          c.killed()
          later(() => setFade(true), 8000)
          later(() => ctx.current.gone(id), 9200)
        } else if (
          st.phase === 'fly' &&
          st.y === 0 &&
          Math.abs(st.vy) < 1 &&
          Math.abs(st.vx) < 40
        ) {
          // il retombe sur ses pattes, sonné, puis file se cacher
          st.phase = 'walk'
          st.rot = 0
          st.vx = 0
          st.target = st.x
          setAnim('idle')
          later(() => {
            if (s.current.phase !== 'walk') return
            s.current.phase = 'dig'
            setAnim('dig')
            digHole(s.current.x)
            later(() => {
              if (s.current.phase === 'dig') s.current.phase = 'hole-in'
            }, 1600)
          }, 900)
        }
        if (st.phase === 'dead' && st.y === 0) {
          st.vx *= 0.85
          st.rot = 0
        }
        if (st.phase === 'fly') st.vx *= 0.995
      }

      const node = el.current
      if (node) {
        const down = st.sink * st.size
        node.style.transform = `translate(${st.x - half}px, ${-st.y + down}px) rotate(${st.rot}deg)`
        node.style.clipPath = st.sink > 0 ? `inset(0 0 ${down}px 0)` : 'none'
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [next, emerge, digHole, ctx, id])

  // Attraper et lancer
  const onDown = (e: React.PointerEvent) => {
    const st = s.current
    if (st.phase === 'dead' || st.sink > 0.4) return
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    timers.current.forEach(clearTimeout)
    timers.current = []
    st.phase = 'held'
    st.rot = 0
    st.sink = 0
    st.trail = [{ x: e.clientX, y: e.clientY, t: performance.now() }]
    play('held')
  }
  const onMove = (e: React.PointerEvent) => {
    const st = s.current
    if (st.phase !== 'held') return
    // tenu par les oreilles : le haut du cadre suit le pointeur
    st.x = e.clientX
    st.y = window.innerHeight - e.clientY - st.size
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
    st.vx = Math.max(-4200, Math.min(4200, (b.x - a.x) / dt))
    st.vy = Math.max(-4200, Math.min(4200, -(b.y - a.y) / dt))
    st.phase = 'fly'
    play('held')
  }

  const size = s.current.size
  const look = LOOK[anim]
  return (
    <>
      {holes.map((h) => (
        <span
          key={h.id}
          aria-hidden="true"
          className="pointer-events-none fixed bottom-0 z-[61] h-[10px] -translate-x-1/2 animate-hole rounded-[50%] bg-[radial-gradient(ellipse_at_50%_30%,oklch(0.16_0.03_50),oklch(0.28_0.05_55)_60%,oklch(0.36_0.06_60))] shadow-[0_-3px_0_-1px_oklch(0.42_0.07_60)]"
          style={{ left: h.x, width: h.w }}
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
