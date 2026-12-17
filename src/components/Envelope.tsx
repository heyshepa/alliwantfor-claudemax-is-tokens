// Le geste signature : l'enveloppe scellée à la cire. Fermée tant que l'énigme n'est pas
// résolue, elle s'ouvre et laisse monter la carte avec le nom du destinataire.
import { useRef, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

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

  const onMove = (e: React.PointerEvent) => {
    if (!tilt || !ref.current || e.pointerType !== 'mouse') return
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    ref.current.style.transform = `rotateX(${(-y * 10).toFixed(2)}deg) rotateY(${(x * 14).toFixed(2)}deg)`
  }
  const onLeave = () => {
    if (ref.current) ref.current.style.transform = ''
  }

  return (
    <div
      className={cn('[perspective:1100px]', className)}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      <div
        ref={ref}
        className="relative mx-auto aspect-[1.55] w-full max-w-(--env-w,420px) transition-transform duration-500 ease-(--ease-out-quint) [transform-style:preserve-3d]"
      >
        {/* carte qui sort */}
        <div
          className={cn(
            'absolute inset-x-[7%] top-[8%] bottom-[10%] flex flex-col items-center justify-center card-snow rounded-2xl px-4 text-center transition-transform duration-[900ms] ease-(--ease-out-quint)',
            open ? '-translate-y-[46%] delay-300' : 'translate-y-0',
          )}
        >
          {children}
        </div>
        {/* dos et poche de l'enveloppe */}
        <div
          className="absolute inset-0 rounded-[18px]"
          style={{
            background:
              'linear-gradient(in oklch 180deg, oklch(0.9 0.035 80), oklch(0.84 0.045 75))',
            boxShadow:
              'inset 0 1px 0 oklch(1 0 0 / .6), 0 2px 3px oklch(0.12 0.05 260 / .5), 0 40px 60px -28px oklch(0.08 0.06 260 / .95)',
            zIndex: -1,
          }}
        />
        <div
          className="absolute inset-0 rounded-[18px]"
          style={{
            clipPath: 'polygon(0 0, 50% 54%, 100% 0, 100% 100%, 0 100%)',
            background:
              'linear-gradient(in oklch 180deg, oklch(0.95 0.025 85), oklch(0.89 0.04 78))',
            boxShadow: 'inset 0 -1px 0 oklch(0.4 0.05 60 / .15)',
          }}
        />
        {/* rabat */}
        <div
          className={cn(
            'absolute inset-x-0 top-0 h-[58%] origin-top transition-transform duration-700 ease-(--ease-in-out-cubic) [backface-visibility:hidden]',
            open ? '[transform:rotateX(180deg)]' : '',
          )}
          style={{
            clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
            background:
              'linear-gradient(in oklch 180deg, oklch(0.93 0.03 82), oklch(0.87 0.045 76))',
            borderRadius: '18px 18px 0 0',
          }}
        />
        {/* sceau de cire */}
        <div
          className={cn(
            'absolute top-[46%] left-1/2 grid size-[19%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full transition-[opacity,transform] duration-300 ease-(--ease-in-quint)',
            open ? 'scale-75 opacity-0' : 'opacity-100',
          )}
          style={{
            background:
              'radial-gradient(circle at 35% 30%, oklch(0.62 0.2 27), oklch(0.45 0.18 27) 70%)',
            boxShadow:
              'inset 0 2px 2px oklch(1 0 0 / .25), inset 0 -3px 4px oklch(0.25 0.1 27 / .6), 0 6px 14px -4px oklch(0.3 0.15 27 / .8)',
          }}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="size-1/2">
            <path
              d="M12 3l2.4 5.2 5.7.6-4.3 3.8 1.3 5.6L12 15.4l-5.1 2.8 1.3-5.6-4.3-3.8 5.7-.6z"
              fill="oklch(0.38 0.15 27)"
              stroke="oklch(0.7 0.16 30)"
              strokeWidth="0.7"
            />
          </svg>
        </div>
      </div>
    </div>
  )
}
