import { useEffect, useRef } from 'react'

// Neige qui tombe doucement sur la nuit. Le code des rennes déclenche une tempête
// (événement `santa:blizzard`). Figée si l'utilisateur réduit les animations.
export function Snow() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0
    let h = 0
    let storm = 0
    let raf = 0
    type Flake = { x: number; y: number; r: number; s: number; d: number }
    let flakes: Flake[] = []

    const make = (): Flake => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.6 + Math.random() * 2.2,
      s: 0.25 + Math.random() * 0.8,
      d: Math.random() * Math.PI * 2,
    })
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      flakes = Array.from({ length: Math.round((w * h) / 14000) }, make)
    }
    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      const wind = storm > 0 ? 3.5 : 0.25
      for (const f of flakes) {
        f.d += 0.01
        f.y += f.s * (storm > 0 ? 4 : 1)
        f.x += Math.sin(f.d) * 0.35 + wind * f.s
        if (f.y > h + 4) {
          f.y = -4
          f.x = Math.random() * w
        }
        if (f.x > w + 4) f.x = -4
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
        ctx.fillStyle = `oklch(0.97 0.01 240 / ${0.35 + f.r * 0.2})`
        ctx.fill()
      }
      if (storm > 0) storm--
      if (!document.hidden) raf = requestAnimationFrame(draw)
    }
    const onVisibility = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden && !reduced) raf = requestAnimationFrame(draw)
    }
    const onBlizzard = () => {
      storm = 360
      flakes.push(...Array.from({ length: 250 }, make))
      setTimeout(() => (flakes = flakes.slice(0, Math.round((w * h) / 14000))), 7000)
    }
    resize()
    if (reduced) draw()
    else raf = requestAnimationFrame(draw)
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('santa:blizzard', onBlizzard)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('santa:blizzard', onBlizzard)
    }
  }, [])

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0" />
}
