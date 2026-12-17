// Le lapin de Pâques clandestin (chaussette cachée).
// Le père Noël trouve dommage que les « easter eggs » portent le nom d'une autre fête : alors,
// de temps en temps, un lapin de Pâques s'infiltre sur le site. Il sort d'un trou, sautille en
// bas de l'écran, creuse d'autres trous et y replonge. On peut l'attraper à la souris (ou au
// doigt) et le balancer : contre un bord, assez fort, il éclate. En 2D, et seulement si on le
// cherche.
//
// Apparition : en tapant « lapin » n'importe où, ou par surprise une fois de temps en temps.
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
const SURPRISE_CHANCE = 0.3 // par page vue, au bout d'un moment
const sizeFor = () => (window.innerWidth < 640 ? 58 : 74) // largeur du cadre, en px
const rand = (a: number, b: number) => a + Math.random() * (b - a)

type Hole = { id: number; x: number; w: number; born: number }
type Drop = { x: number; y: number; vx: number; vy: number; r: number }
type Phase = 'out' | 'hole-in' | 'hole-out' | 'walk' | 'dig' | 'held' | 'fly' | 'dead'

export function Bunny() {
  const toast = useToast()
  const [on, setOn] = useState(false)
  const onRef = useRef(false)
  const [anim, setAnim] = useState<Anim>('idle')
  const [dir, setDir] = useState<1 | -1>(1)
  const [holes, setHoles] = useState<Hole[]>([])
  const [fade, setFade] = useState(false)
  const el = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null) // taches : restent
  const fxCanvas = useRef<HTMLCanvasElement>(null) // gouttes en vol : redessinées à chaque image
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
    until: 0,
    grab: { dx: 0, dy: 0 },
    trail: [] as { x: number; y: number; t: number }[],
    size: 74,
  })
  const drops = useRef<Drop[]>([])
  const holeId = useRef(0)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms))

  const play = useCallback((a: Anim) => setAnim(a), [])
  const digHole = useCallback((x: number) => {
    const id = ++holeId.current
    setHoles((h) => [...h.slice(-5), { id, x, w: s.current.size * 0.9, born: Date.now() }])
    later(() => setHoles((h) => h.filter((o) => o.id !== id)), 14000)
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
  const dirRef = useRef<1 | -1>(1)
  useEffect(() => {
    dirRef.current = dir
  }, [dir])

  // Déclencheurs : événement « santa:bunny » (le mot « lapin »), ou surprise.
  useEffect(() => {
    const start = () => {
      // déjà là (ou en train d'éclater) : on ne relance pas
      if (s.current.phase !== 'out' && onRef.current) return
      onRef.current = true
      setFade(false)
      setOn(true)
      later(emerge, 30)
    }
    window.addEventListener('santa:bunny', start)
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const surprise =
      !reduce && Math.random() < SURPRISE_CHANCE ? setTimeout(start, rand(35000, 80000)) : undefined
    return () => {
      window.removeEventListener('santa:bunny', start)
      clearTimeout(surprise)
    }
  }, [emerge])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // Boucle d'animation : déplacement, physique du lancer, gouttes de sang.
  useEffect(() => {
    if (!on) return
    let raf = 0
    let last = performance.now()
    const cv = canvas.current!
    const ctx = cv.getContext('2d')!
    const fx = fxCanvas.current!
    const fctx = fx.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const fit = () => {
      cv.width = window.innerWidth * dpr
      cv.height = window.innerHeight * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      fx.width = cv.width
      fx.height = cv.height
      fctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    fit()
    window.addEventListener('resize', fit)

    const stain = (x: number, y: number, r: number) => {
      ctx.fillStyle = 'oklch(0.42 0.17 25 / 0.9)'
      ctx.beginPath()
      ctx.ellipse(x, y, r * rand(0.8, 1.4), r * rand(0.6, 1), rand(0, Math.PI), 0, Math.PI * 2)
      ctx.fill()
    }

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
          for (let i = 0; i < 9; i++) stain(ix + rand(-18, 18), iy + rand(-18, 18), rand(6, 16))
          const n = Math.min(70, 30 + impact / 40)
          for (let i = 0; i < n; i++) {
            const a = Math.atan2(-ny, nx) + rand(-1.2, 1.2)
            const v = rand(150, 650) * (impact / 1400)
            drops.current.push({
              x: ix,
              y: iy,
              vx: Math.cos(a) * v + (nx ? 0 : rand(-120, 120)),
              vy: Math.sin(a) * v,
              r: rand(1.5, 4.5),
            })
          }
          toast('Un lapin de Pâques de moins. Ici, les œufs, ce sont des chaussettes.')
          later(() => setFade(true), 8000)
          later(() => {
            onRef.current = false
            setOn(false)
            setHoles([])
            s.current.phase = 'out'
          }, 9200)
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

      // gouttes : volent, puis laissent une tache là où elles tombent
      const ds = drops.current
      fctx.clearRect(0, 0, W, H)
      for (let i = ds.length - 1; i >= 0; i--) {
        const d = ds[i]
        d.vy += G * 0.6 * dt
        d.x += d.vx * dt
        d.y += d.vy * dt
        if (d.y > H - 2 || d.x < 0 || d.x > W) {
          stain(Math.max(0, Math.min(W, d.x)), Math.min(H - 2, d.y), d.r * 1.6)
          ds.splice(i, 1)
        } else {
          fctx.fillStyle = 'oklch(0.48 0.19 25)'
          fctx.beginPath()
          fctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
          fctx.fill()
        }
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
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', fit)
    }
  }, [on, next, emerge, digHole, toast])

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

  if (!on) return null
  const size = s.current.size
  const look = LOOK[anim]
  return (
    <>
      <canvas
        ref={canvas}
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-[60] transition-opacity duration-1000 ${fade ? 'opacity-0' : ''}`}
      />
      <canvas
        ref={fxCanvas}
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-[60] transition-opacity duration-1000 ${fade ? 'opacity-0' : ''}`}
      />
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
        style={{ width: size, aspectRatio: `${cadre.w} / ${cadre.h}` }}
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
