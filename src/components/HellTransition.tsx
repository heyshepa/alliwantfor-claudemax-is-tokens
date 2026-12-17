// Transition plein écran entre Noël et l'enfer (déclenchée par le logo, voir LogoWord).
// Vers Satan : un mur de flammes monte du bas et couvre tout l'écran, le site bascule pendant
// qu'il est caché, les flammes redescendent et du sang coule depuis le haut de l'écran.
// Vers Santa : une vague de neige tombe du haut, le site redevient Noël, la neige glisse et part.
// Avec « réduire les animations », on bascule directement, sans transition.
import { useEffect, useRef } from 'react'
import { registerHellTransition } from '@/lib/hellMode'

const COVER = 750 // ms pour couvrir l'écran
const HOLD = 150 // ms écran couvert (la bascule a lieu au début)
const REVEAL = 850 // ms pour découvrir le nouveau site
const BLOOD = 2600 // ms de sang après la découverte (fondu final compris)

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const clamp = (t: number) => Math.min(1, Math.max(0, t))

type Spark = { x: number; y: number; vx: number; vy: number; life: number; r: number }
type Drip = { x: number; w: number; speed: number; delay: number; max: number }
type Flake = { x: number; y: number; r: number; v: number; d: number }

export function HellTransition() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    const unregister = registerHellTransition((toHell, apply, end) => {
      const canvas = ref.current
      if (reduced || !canvas) {
        apply()
        end()
        return
      }
      const ctx = canvas.getContext('2d')!
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const w = window.innerWidth
      const h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      canvas.style.display = 'block'

      const ph = [Math.random() * 9, Math.random() * 9, Math.random() * 9]
      const sparks: Spark[] = []
      const drips: Drip[] = Array.from({ length: Math.round(w / 42) }, () => ({
        x: Math.random() * w,
        w: 5 + Math.random() * 14,
        speed: 0.25 + Math.random() * 0.6,
        delay: Math.random() * 500,
        max: h * (0.25 + Math.random() * 0.8),
      }))
      const flakes: Flake[] = Array.from({ length: Math.round((w * h) / 5000) }, () => ({
        x: Math.random() * w,
        y: -Math.random() * h,
        r: 1.5 + Math.random() * 3.5,
        v: 0.6 + Math.random() * 0.8,
        d: Math.random() * 7,
      }))

      /** Hauteur d'une langue de flamme en x, à l'instant s (secondes). */
      const tongue = (x: number, s: number, amp: number) => {
        const v =
          (Math.sin(x * 0.012 + s * 3.2 + ph[0]) +
            0.6 * Math.sin(x * 0.029 - s * 4.6 + ph[1]) +
            0.35 * Math.sin(x * 0.067 + s * 7.5 + ph[2])) /
          1.95
        return (20 + (v * 0.5 + 0.5) ** 2 * 190) * amp
      }

      const fireWall = (base: number, s: number) => {
        // lueur de chaleur qui monte devant le mur
        const glow = ctx.createLinearGradient(0, base - 420, 0, base)
        glow.addColorStop(0, 'rgba(255,90,20,0)')
        glow.addColorStop(1, 'rgba(255,90,20,0.35)')
        ctx.fillStyle = glow
        ctx.fillRect(0, base - 420, w, 420)
        const layers: [number, number, string][] = [
          [0, 1.6, 'rgb(110,8,6)'],
          [40, 1.25, 'rgb(205,40,12)'],
          [95, 0.9, 'rgb(250,125,20)'],
          [160, 0.5, 'rgb(255,210,110)'],
        ]
        for (const [off, amp, color] of layers) {
          ctx.beginPath()
          ctx.moveTo(0, h + 10)
          for (let x = 0; x <= w + 12; x += 12) ctx.lineTo(x, base + off - tongue(x, s + off, amp))
          ctx.lineTo(w, h + 10)
          ctx.closePath()
          ctx.fillStyle = color
          ctx.fill()
        }
        // braise sombre sous les flammes : c'est elle qui couvre l'écran
        const top = base + 230
        const coal = ctx.createLinearGradient(0, top, 0, top + 160)
        coal.addColorStop(0, 'rgba(40,4,4,0)')
        coal.addColorStop(1, 'rgb(40,4,4)')
        ctx.fillStyle = coal
        ctx.fillRect(0, top, w, 160)
        ctx.fillStyle = 'rgb(40,4,4)'
        ctx.fillRect(0, top + 159, w, Math.max(0, h - top))
        // étincelles
        if (base < h && sparks.length < 260)
          for (let i = 0; i < 6; i++)
            sparks.push({
              x: Math.random() * w,
              y: base + Math.random() * 60,
              vx: (Math.random() - 0.5) * 1.6,
              vy: -3 - Math.random() * 5,
              life: 1,
              r: 1 + Math.random() * 2.5,
            })
      }

      const drawSparks = () => {
        ctx.globalCompositeOperation = 'lighter'
        for (const p of sparks) {
          p.x += p.vx
          p.y += p.vy
          p.vy += 0.03
          p.life -= 0.012
          if (p.life <= 0) continue
          ctx.globalAlpha = p.life
          ctx.fillStyle = p.r > 2.2 ? 'rgb(255,200,90)' : 'rgb(255,120,30)'
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'source-over'
      }

      const blood = (ms: number) => {
        const k = clamp(ms / 300)
        ctx.fillStyle = 'rgb(118,4,10)'
        // bande de sang le long du haut, bord inférieur ondulé
        ctx.beginPath()
        ctx.moveTo(0, 0)
        for (let x = 0; x <= w + 10; x += 10)
          ctx.lineTo(x, k * (14 + 12 * Math.sin(x * 0.05 + ph[0]) + 8 * Math.sin(x * 0.13 + ph[1])))
        ctx.lineTo(w, 0)
        ctx.fill()
        for (const d of drips) {
          const t = ms - d.delay
          if (t <= 0) continue
          // la goutte ralentit en s'allongeant
          const len = d.max * (1 - Math.exp((-t * d.speed) / 900))
          ctx.fillStyle = 'rgb(118,4,10)'
          ctx.fillRect(d.x - d.w / 2, 0, d.w, len)
          ctx.beginPath()
          ctx.arc(d.x, len, d.w * 0.68, 0, Math.PI * 2)
          ctx.fill()
          // reflet
          ctx.fillStyle = 'rgba(255,120,120,0.35)'
          ctx.fillRect(d.x - d.w / 4, 0, Math.max(1.5, d.w / 6), len * 0.92)
        }
      }

      const snowWall = (edge: number, fromTop: number, s: number) => {
        // neige entre fromTop et edge (bord ondulé comme une congère)
        ctx.fillStyle = 'rgb(238,244,255)'
        ctx.beginPath()
        ctx.moveTo(0, fromTop)
        for (let x = 0; x <= w + 12; x += 12)
          ctx.lineTo(
            x,
            edge + 26 * Math.sin(x * 0.02 + ph[0] + s) + 14 * Math.sin(x * 0.055 + ph[1]),
          )
        ctx.lineTo(w, fromTop)
        ctx.closePath()
        ctx.fill()
        const shade = ctx.createLinearGradient(0, edge - 120, 0, edge + 40)
        shade.addColorStop(0, 'rgba(170,195,235,0)')
        shade.addColorStop(1, 'rgba(170,195,235,0.5)')
        ctx.fillStyle = shade
        ctx.fill()
        ctx.fillStyle = 'rgb(255,255,255)'
        for (const f of flakes) {
          f.d += 0.04
          f.y += f.v * 9
          f.x += Math.sin(f.d) * 1.2
          if (f.y > h + 10) f.y = -10
          ctx.globalAlpha = 0.9
          ctx.beginPath()
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1
      }

      const t0 = performance.now()
      let applied = false
      const total = COVER + HOLD + REVEAL + (toHell ? BLOOD : 0)
      const frame = (now: number) => {
        const ms = now - t0
        const s = ms / 1000
        ctx.clearRect(0, 0, w, h)
        if (!applied && ms >= COVER) {
          applied = true
          apply()
        }
        const cover = ease(clamp(ms / COVER))
        const reveal = ease(clamp((ms - COVER - HOLD) / REVEAL))
        if (toHell) {
          // le mur monte jusqu'à couvrir l'écran, puis redescend
          const up = h + 80 + (-480 - (h + 80)) * cover
          const base = ms < COVER + HOLD ? up : -480 + (h + 420 - -480) * reveal
          fireWall(base, s)
          drawSparks()
          const after = ms - COVER - HOLD
          if (after > 0) {
            const fade = 1 - clamp((ms - (total - 800)) / 800)
            ctx.globalAlpha = fade
            ctx.globalCompositeOperation = 'destination-over'
            blood(after)
            ctx.globalCompositeOperation = 'source-over'
            ctx.globalAlpha = 1
          }
        } else {
          // la neige tombe du haut, puis toute la masse glisse vers le bas et sort
          if (ms < COVER + HOLD) snowWall(-60 + (h + 120) * cover, 0, s)
          else snowWall(h + 60 + 200 * reveal, -60 + (h + 200) * reveal, s)
        }
        if (ms < total) raf = requestAnimationFrame(frame)
        else {
          ctx.clearRect(0, 0, w, h)
          canvas.style.display = 'none'
          end()
        }
      }
      raf = requestAnimationFrame(frame)
    })
    return () => {
      cancelAnimationFrame(raf)
      unregister()
    }
  }, [])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[100] hidden size-full"
    />
  )
}
