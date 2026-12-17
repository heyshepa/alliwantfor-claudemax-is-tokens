// Le geste signature : l'enveloppe scellée à la cire. Fermée tant que l'énigme n'est pas
// résolue. À l'ouverture : le sceau se brise en deux, des éclats dorés jaillissent, le rabat
// bascule en 3D (on voit sa doublure) et la carte du destinataire monte avec un léger rebond.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

// Grain de papier en SVG (bruit fractal), superposé aux dégradés.
const PAPER =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .25 0 0 0 0 .1 0 0 0 .5 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"

const LINING =
  'repeating-linear-gradient(135deg, oklch(0.42 0.09 155) 0 10px, oklch(0.38 0.085 155) 10px 20px, oklch(0.75 0.12 85 / .9) 20px 22px)'

// Sceau généré avec ChatGPT (sapin étoilé), fond transparent.
const SEAL = '/sceau-sapin.webp'

// 14 éclats en éventail, surtout vers le haut.
const SPARKS = Array.from({ length: 14 }, (_, i) => {
  const a = (-165 + (i * 150) / 13) * (Math.PI / 180)
  const d = 70 + ((i * 37) % 60)
  return {
    dx: Math.round(Math.cos(a) * d),
    dy: Math.round(Math.sin(a) * d),
    size: 4 + (i % 3) * 2,
    delay: (i % 4) * 40,
    gold: i % 3 !== 0,
  }
})

export function Envelope({
  open,
  children,
  tilt = false,
  className,
}: {
  open: boolean
  children?: ReactNode
  tilt?: boolean
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  // La brisure du sceau ne se joue que si l'ouverture arrive sous nos yeux,
  // pas quand la page s'affiche avec une enveloppe déjà ouverte.
  const wasOpen = useRef(open)
  const [burst, setBurst] = useState(0)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open && !wasOpen.current) setBurst((b) => b + 1)
    wasOpen.current = open
  }, [open])

  const onMove = (e: React.PointerEvent) => {
    if (!tilt || !ref.current || e.pointerType !== 'mouse') return
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    ref.current.style.transform = `rotateX(${(-y * 10).toFixed(2)}deg) rotateY(${(x * 14).toFixed(2)}deg)`
    ref.current.style.setProperty('--gx', `${((x + 0.5) * 100).toFixed(1)}%`)
  }
  const onLeave = () => {
    if (!ref.current) return
    ref.current.style.transform = ''
    ref.current.style.removeProperty('--gx')
  }

  return (
    <div
      className={cn('group/env [perspective:1100px]', className)}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      <div className={cn(!open && 'animate-env-float')}>
        <div
          ref={ref}
          className="relative mx-auto aspect-[1.55] w-full max-w-(--env-w,420px) transition-transform duration-500 ease-(--ease-out-quint) [transform-style:preserve-3d]"
        >
          {/* ombre au sol */}
          <div
            aria-hidden="true"
            className="absolute inset-x-[10%] -bottom-[8%] h-[12%] rounded-[50%] bg-[oklch(0.08_0.06_260/.65)] blur-xl"
          />

          {/* dos de l'enveloppe */}
          <div
            className="absolute inset-0 rounded-[18px]"
            style={{
              background: `${PAPER}, linear-gradient(in oklch 180deg, oklch(0.88 0.04 78), oklch(0.82 0.05 72))`,
              boxShadow:
                'inset 0 1px 0 oklch(1 0 0 / .6), 0 2px 3px oklch(0.12 0.05 260 / .5), 0 40px 60px -28px oklch(0.08 0.06 260 / .95)',
            }}
          />
          {/* doublure intérieure, visible quand le rabat s'ouvre */}
          <div
            className="absolute inset-x-[3%] top-[3%] h-[60%] rounded-t-[14px]"
            style={{
              clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 30%, 0 100%)',
              background: LINING,
            }}
          />

          {/* rabat : passe derrière la carte une fois ouvert */}
          <div
            className={cn(
              'absolute inset-x-0 top-0 h-[58%] origin-top [transform-style:preserve-3d]',
              open
                ? 'z-[2] [transform:rotateX(180deg)] [transition:transform_700ms_var(--ease-in-out-cubic)_150ms,z-index_0s_500ms]'
                : 'z-[5] [transition:transform_500ms_var(--ease-in-out-cubic),z-index_0s]',
            )}
          >
            <div
              className="absolute inset-0 [backface-visibility:hidden]"
              style={{
                clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
                background: `${PAPER}, linear-gradient(in oklch 180deg, oklch(0.93 0.03 82), oklch(0.86 0.048 75))`,
                borderRadius: '18px 18px 0 0',
              }}
            />
            <div
              className="absolute inset-0 [transform:rotateX(180deg)] [backface-visibility:hidden]"
              style={{
                clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
                background: LINING,
                borderRadius: '18px 18px 0 0',
              }}
            />
          </div>

          {/* carte du destinataire */}
          <div
            className={cn(
              'absolute inset-x-[7%] top-[8%] bottom-[10%] z-[3] flex flex-col items-center justify-center rounded-2xl px-4 text-center transition-[translate] ease-(--ease-back-out)',
              open
                ? '-translate-y-[48%] delay-[550ms] duration-[900ms]'
                : 'translate-y-0 duration-300',
            )}
            style={{
              background: `${PAPER}, linear-gradient(in oklch 180deg, oklch(0.985 0.008 85), oklch(0.95 0.02 85))`,
              boxShadow:
                'inset 0 0 0 1px oklch(0.78 0.11 85 / .55), inset 0 0 0 5px oklch(0.985 0.008 85), inset 0 0 0 6px oklch(0.78 0.11 85 / .35), 0 10px 24px -12px oklch(0.2 0.05 260 / .55)',
            }}
          >
            <svg viewBox="0 0 24 24" className="mb-1 size-4 text-christmas-gold" aria-hidden="true">
              <path
                d="M12 2l2.6 6.1 6.4.5-4.9 4.2 1.5 6.3L12 15.8 6.4 19.1l1.5-6.3L3 8.6l6.4-.5z"
                fill="currentColor"
              />
            </svg>
            {children}
          </div>

          {/* poche avant, avec reflet qui suit la souris et plis latéraux */}
          <div
            className="pointer-events-none absolute inset-0 z-[4] rounded-[18px]"
            style={{
              clipPath: 'polygon(0 0, 50% 54%, 100% 0, 100% 100%, 0 100%)',
              background: `linear-gradient(110deg, transparent 40%, oklch(1 0 0 / .16) 50%, transparent 60%) var(--gx, 50%) 0 / 250% 100% no-repeat, ${PAPER}, linear-gradient(in oklch 180deg, oklch(0.95 0.026 84), oklch(0.88 0.042 77))`,
              boxShadow: 'inset 0 -1px 0 oklch(0.4 0.05 60 / .15)',
            }}
          />
          <svg
            className="pointer-events-none absolute inset-0 z-[4] size-full"
            viewBox="0 0 155 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M1 99 L77.5 52 L154 99"
              stroke="oklch(0.5 0.05 60 / .2)"
              strokeWidth="0.6"
              fill="none"
            />
          </svg>

          {/* sceau de cire entier */}
          <div
            aria-hidden="true"
            className={cn(
              'absolute top-[46%] left-1/2 z-[6] w-[24%] -translate-x-1/2 -translate-y-1/2',
              open && 'opacity-0',
            )}
          >
            <img
              src={SEAL}
              alt=""
              draggable={false}
              className="w-full drop-shadow-[0_6px_8px_oklch(0.2_0.1_27/.55)] transition-[scale,filter] duration-300 ease-(--ease-out-quint) group-hover/env:scale-[1.06] group-hover/env:brightness-110"
            />
            {/* reflet qui balaie le sceau au survol */}
            <span className="absolute inset-[10%] overflow-hidden rounded-full">
              <span className="absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-linear-to-r from-transparent via-white/50 to-transparent opacity-0 group-hover/env:animate-seal-shine" />
            </span>
          </div>

          {/* brisure : deux moitiés du sceau qui tombent, et des éclats */}
          {burst > 0 && (
            <div
              key={burst}
              aria-hidden="true"
              className="pointer-events-none absolute top-[46%] left-1/2 z-[7] w-[24%] -translate-x-1/2 -translate-y-1/2"
            >
              <img
                src={SEAL}
                alt=""
                className="absolute inset-0 w-full animate-seal-left [clip-path:polygon(0_0,55%_0,45%_40%,58%_62%,48%_100%,0_100%)]"
              />
              <img
                src={SEAL}
                alt=""
                className="w-full animate-seal-right [clip-path:polygon(55%_0,100%_0,100%_100%,48%_100%,58%_62%,45%_40%)]"
              />
              {SPARKS.map((s, i) => (
                <span
                  key={i}
                  className="absolute top-1/2 left-1/2 animate-spark rounded-full"
                  style={
                    {
                      width: s.size,
                      height: s.size,
                      marginLeft: -s.size / 2,
                      marginTop: -s.size / 2,
                      '--dx': `${s.dx}px`,
                      '--dy': `${s.dy}px`,
                      animationDelay: `${s.delay}ms`,
                      background: s.gold ? 'oklch(0.85 0.14 85)' : 'oklch(0.97 0.01 240)',
                      boxShadow: s.gold
                        ? '0 0 8px oklch(0.85 0.16 85 / .9)'
                        : '0 0 6px oklch(1 0 0 / .8)',
                    } as CSSProperties
                  }
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
