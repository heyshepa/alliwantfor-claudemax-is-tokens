import { useEffect, useRef } from 'react'

// Logos qui tombent doucement sur la nuit. Le code des rennes déclenche une tempête
// (événement `santa:blizzard`). Figés si l'utilisateur réduit les animations.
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
    const logos = ['/logos/claude.svg', '/logos/chatgpt.svg', '/logos/gemini.svg'].map((src) => {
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
    const normalCount = () => Math.max(12, Math.round((w * h) / 32000))

    const make = (): Flake => ({
      x: Math.random() * w,
      y: Math.random() * h,
      size: 15 + Math.random() * 13,
      speed: 0.25 + Math.random() * 0.55,
      drift: Math.random() * Math.PI * 2,
      logo: Math.floor(Math.random() * logos.length),
      opacity: 0.35 + Math.random() * 0.3,
    })
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      flakes = Array.from({ length: normalCount() }, make)
    }
    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      const wind = storm > 0 ? 3.5 : 0.25
      for (const f of flakes) {
        if (!reduced) {
          f.drift += 0.01
          f.y += f.speed * (storm > 0 ? 4 : 1)
          f.x += Math.sin(f.drift) * 0.35 + wind * f.speed
        }
        if (f.y > h + f.size) {
          f.y = -f.size
          f.x = Math.random() * w
        }
        if (f.x > w + f.size) f.x = -f.size
        const logo = logos[f.logo]
        if (logo.complete && logo.naturalWidth) {
          ctx.globalAlpha = f.opacity
          ctx.drawImage(logo, f.x, f.y, f.size, f.size)
        }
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
  }, [])

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0" />
}
