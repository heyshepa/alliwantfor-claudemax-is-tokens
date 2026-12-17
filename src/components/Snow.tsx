import { useEffect, useRef } from 'react'
import { DEVILS, useHellMode } from '@/lib/hellMode'
import { cn } from '@/lib/utils'

// Logos qui tombent doucement sur la nuit. Le code des rennes déclenche une tempête
// (événement `santa:blizzard`). Figés si l'utilisateur réduit les animations.
// En mode enfer, ce sont les pères Noël diaboliques de l'équipe qui montent avec les braises.
export function Snow({ className }: { className?: string } = {}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const hell = useHellMode()

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0
    let h = 0
    let storm = 0
    let raf = 0
    const sources = hell ? DEVILS : ['/logos/claude.svg', '/logos/chatgpt.svg', '/logos/gemini.svg']
    const logos = sources.map((src) => {
      const image = new Image()
      image.src = src
      return image
    })
    type Flake = {
      x: number
      y: number
      size: number
      speed: number
      drift: number
      logo: number
      opacity: number
    }
    let flakes: Flake[] = []
    let stormTimeout = 0
    const normalCount = () =>
      hell ? Math.max(6, Math.round((w * h) / 90000)) : Math.max(12, Math.round((w * h) / 32000))
    // braises (mode enfer seulement)
    type Ember = { x: number; y: number; r: number; v: number; d: number }
    let embers: Ember[] = []
    const ember = (): Ember => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.8 + Math.random() * 2.2,
      v: 0.4 + Math.random() * 1.1,
      d: Math.random() * Math.PI * 2,
    })

    const make = (): Flake => ({
      x: Math.random() * w,
      y: Math.random() * h,
      size: hell ? 44 + Math.random() * 30 : 15 + Math.random() * 13,
      speed: 0.25 + Math.random() * 0.55,
      drift: Math.random() * Math.PI * 2,
      logo: Math.floor(Math.random() * logos.length),
      opacity: hell ? 0.55 + Math.random() * 0.3 : 0.35 + Math.random() * 0.3,
    })
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      flakes = Array.from({ length: normalCount() }, make)
      embers = hell ? Array.from({ length: Math.round((w * h) / 9000) }, ember) : []
    }
    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      const wind = storm > 0 ? 3.5 : 0.25
      for (const f of flakes) {
        if (!reduced) {
          f.drift += 0.01
          f.y += f.speed * (storm > 0 ? 4 : 1) * (hell ? -0.8 : 1)
          f.x += Math.sin(f.drift) * 0.35 + wind * f.speed
        }
        if (f.y > h + f.size) {
          f.y = -f.size
          f.x = Math.random() * w
        }
        if (f.y < -f.size * 1.5) {
          f.y = h + f.size
          f.x = Math.random() * w
        }
        if (f.x > w + f.size) f.x = -f.size
        const logo = logos[f.logo]
        if (logo.complete && logo.naturalWidth) {
          ctx.globalAlpha = f.opacity
          if (hell) {
            // portrait rond, liseré de braise
            ctx.save()
            ctx.beginPath()
            ctx.arc(f.x + f.size / 2, f.y + f.size / 2, f.size / 2, 0, Math.PI * 2)
            ctx.clip()
            ctx.drawImage(logo, f.x, f.y, f.size, f.size)
            ctx.restore()
            ctx.strokeStyle = 'oklch(0.72 0.19 50 / 0.8)'
            ctx.lineWidth = 2
            ctx.beginPath()
            ctx.arc(f.x + f.size / 2, f.y + f.size / 2, f.size / 2, 0, Math.PI * 2)
            ctx.stroke()
          } else ctx.drawImage(logo, f.x, f.y, f.size, f.size)
        }
      }
      for (const e of embers) {
        if (!reduced) {
          e.d += 0.03
          e.y -= e.v
          e.x += Math.sin(e.d) * 0.5
          if (e.y < -4) {
            e.y = h + 4
            e.x = Math.random() * w
          }
        }
        ctx.globalAlpha = 0.5 + Math.sin(e.d * 3) * 0.3
        ctx.fillStyle = e.r > 2 ? 'oklch(0.8 0.17 70)' : 'oklch(0.66 0.21 40)'
        ctx.beginPath()
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      if (storm > 0) storm--
      if (!reduced && !document.hidden) raf = requestAnimationFrame(draw)
    }
    const onVisibility = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden && !reduced) raf = requestAnimationFrame(draw)
    }
    const onBlizzard = () => {
      storm = 360
      flakes.push(...Array.from({ length: 80 }, make))
      clearTimeout(stormTimeout)
      stormTimeout = window.setTimeout(() => (flakes = flakes.slice(0, normalCount())), 7000)
    }
    resize()
    for (const logo of logos) logo.onload = () => reduced && draw()
    if (reduced) draw()
    else raf = requestAnimationFrame(draw)
    const onResize = () => {
      resize()
      if (reduced) draw()
    }
    window.addEventListener('resize', onResize)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('santa:blizzard', onBlizzard)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(stormTimeout)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('santa:blizzard', onBlizzard)
    }
  }, [hell])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={cn('pointer-events-none fixed inset-0 z-0', className)}
    />
  )
}
