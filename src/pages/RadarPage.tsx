import { useEffect, useState } from 'react'
import { findEgg } from '@/lib/eggs'
import { Link } from 'react-router'
import { Moon, Navigation, TriangleAlert } from 'lucide-react'
import { Card } from '@/components/kit'

// Page cachée : un clic sur la lune du toit (accueil). Le traîneau fait sa tournée chez les
// formateurs « en direct », mais tout est inventé et calculé à partir de l'heure : aucune
// donnée du tirage ici. Florent n'a pas été sage : le traîneau le contourne.

type P = { x: number; y: number }
type Stop = P & { name: string; note: string }

// Positions dans l'écran radar (viewBox 0..400, Pôle Nord au centre)
const POLE: Stop = { name: 'Pôle Nord', x: 200, y: 200, note: 'Plein de carottes pour les rennes' }
const PIERRE: Stop = {
  name: 'Pierre',
  x: 292,
  y: 104,
  note: 'Cheminée étroite, il passe quand même',
}
const ASHRAF: Stop = { name: 'Ashraf', x: 338, y: 214, note: 'Biscuits maison, les rennes adorent' }
const FLORENT: Stop = { name: 'Florent', x: 276, y: 282, note: 'Pas été sage : on contourne' }
const DANIEL: Stop = {
  name: 'Daniel',
  x: 214,
  y: 346,
  note: 'Une carotte l’attendait sur le rebord',
}
const MOUNIR: Stop = {
  name: 'Mounir',
  x: 104,
  y: 300,
  note: 'Le sapin le plus illuminé de la tournée',
}
const AUDREY: Stop = { name: 'Audrey', x: 84, y: 160, note: 'Dernière cheminée avant le retour' }
const STOPS = [POLE, PIERRE, ASHRAF, FLORENT, DANIEL, MOUNIR, AUDREY]

type Leg = { from: Stop; to: Stop; ms: number; via?: P }
// Le trajet Ashraf → Daniel passe au large de chez Florent (courbe de Bézier).
const LEGS: Leg[] = [
  { from: POLE, to: PIERRE, ms: 12_000 },
  { from: PIERRE, to: ASHRAF, ms: 12_000 },
  { from: ASHRAF, to: DANIEL, ms: 17_000, via: { x: 366, y: 368 } },
  { from: DANIEL, to: MOUNIR, ms: 12_000 },
  { from: MOUNIR, to: AUDREY, ms: 12_000 },
  { from: AUDREY, to: POLE, ms: 12_000 },
]
const LOOP = LEGS.reduce((n, l) => n + l.ms, 0)
const SWEEP_MS = 3600

const ease = (t: number) => t * t * (3 - 2 * t)
const nf = new Intl.NumberFormat('fr-FR')
// espace insécable classique : l'espace fine des milliers manque dans Fraunces
const fmt = (n: number) => nf.format(n).replace(/ /g, ' ')
const hour = (ms: number) =>
  new Date(ms).toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
const prevIdx = (i: number) => (i - 1 + LEGS.length) % LEGS.length

function pointOn(l: Leg, u: number): P {
  const { from: a, to: b, via: c } = l
  if (!c) return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }
  const v = 1 - u
  return {
    x: v * v * a.x + 2 * v * u * c.x + u * u * b.x,
    y: v * v * a.y + 2 * v * u * c.y + u * u * b.y,
  }
}

/** Où en est la tournée à l'instant `now`. */
function tour(now: number) {
  const cycle = Math.floor(now / LOOP)
  let rest = now % LOOP
  let i = 0
  while (rest >= LEGS[i].ms) rest -= LEGS[i++].ms
  const leg = LEGS[i]
  const t = rest / leg.ms
  const u = ease(t)
  const p = pointOn(leg, u)
  const q = pointOn(leg, Math.min(1, u + 0.01))
  // derniers passages, du plus récent au plus ancien
  const log: { stop: Stop; at: number; skipped?: boolean }[] = []
  let at = now - rest
  let idx = i
  while (log.length < 5) {
    log.push({ stop: LEGS[idx].from, at })
    const before = LEGS[prevIdx(idx)]
    if (before.via) log.push({ stop: FLORENT, at: at - before.ms / 2, skipped: true })
    at -= before.ms
    idx = prevIdx(idx)
  }
  return {
    cycle,
    leg,
    t,
    u,
    p,
    angle: (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI,
    eta: Math.ceil((1 - t) * (leg.ms / 1000)),
    detour: !!leg.via,
    log: log.slice(0, 5),
  }
}

/** L'heure, à chaque image (ou chaque seconde si l'on a réduit les animations). */
function useNow(reduced: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (reduced) {
      const id = setInterval(() => setNow(Date.now()), 1000)
      return () => clearInterval(id)
    }
    let raf = 0
    const tick = () => {
      setNow(Date.now())
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [reduced])
  return now
}

export function RadarPage() {
  useEffect(() => findEgg('radar'), [])
  const [reduced] = useState(
    () =>
      typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const now = useNow(reduced)
  const s = tour(now)
  const sweep = reduced ? -60 : ((now % SWEEP_MS) / SWEEP_MS) * 360 - 90

  // chiffres « en direct », qui ne font que monter depuis minuit
  const since = (now - new Date(now).setHours(0, 0, 0, 0)) / 1000
  const gifts = Math.floor(since * 41.7)
  const cookies = Math.floor(since * 3.2)
  const speed = Math.round(2340 + Math.sin(now / 1700) * 180 + Math.sin(now / 530) * 40)
  const fatigue = Math.round(20 + ((since / 864) % 70))

  // traînée : la portion du trajet déjà parcourue
  const trail = Array.from({ length: 24 }, (_, k) => pointOn(s.leg, (s.u * k) / 23))
  // l'écho d'un arrêt s'allume quand le balayage passe dessus, puis s'éteint
  const echo = (p: P) => {
    if (reduced) return 0.75
    const a = (Math.atan2(p.y - 200, p.x - 200) * 180) / Math.PI
    const behind = (((sweep - a) % 360) + 360) % 360
    return Math.max(0.4, 1 - behind / 220)
  }
  // la bulle « pas sage » au milieu du détour
  const bubble = s.detour && s.t > 0.28 && s.t < 0.78
  // sous le traîneau, pour ne pas cacher Florent ; la pointe vise le traîneau
  const bx = Math.min(246, Math.max(4, s.p.x - 75))
  const by = Math.min(366, s.p.y + 18)
  const tail = Math.min(138, Math.max(12, s.p.x - bx))
  const arrived = s.t < 0.12 // onde sur l'arrêt qu'on vient de quitter

  return (
    <div className="mx-auto grid max-w-6xl animate-rise gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <section
        aria-label="Écran radar"
        className="relative overflow-hidden border-[3px] border-christmas-night bg-[oklch(0.16_0.05_262)] shadow-[7px_7px_0_var(--color-christmas-gold)]"
      >
        <header className="flex items-center gap-2 border-b border-christmas-gold/25 px-4 py-2.5 font-mono text-xs text-christmas-gold uppercase">
          <span className="size-2 animate-pulse rounded-full bg-christmas-red" aria-hidden="true" />
          Suivi en direct · {hour(now)}
          <span className="ml-auto text-christmas-snow/60 tabular-nums">
            Tournée n° {fmt(s.cycle % 10_000)}
          </span>
        </header>

        {s.detour && (
          <p className="absolute inset-x-0 top-12 z-10 mx-auto flex w-fit max-w-[90%] items-center gap-2 border-2 border-christmas-night bg-christmas-red px-3 py-1.5 font-mono text-xs font-bold text-white uppercase shadow-[3px_3px_0_var(--color-christmas-gold)] motion-safe:animate-pulse">
            <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
            Détour d’urgence : Florent n’a pas été sage
          </p>
        )}

        <svg
          viewBox="0 0 400 400"
          className="block w-full"
          role="img"
          aria-label={`Le traîneau vole de ${s.leg.from.name} vers ${s.leg.to.name}${s.detour ? ', en contournant Florent' : ''}`}
        >
          <defs>
            <radialGradient id="radar-bg" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="oklch(0.3 0.07 262)" />
              <stop offset="100%" stopColor="oklch(0.13 0.04 262)" />
            </radialGradient>
            <linearGradient id="radar-sweep" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--color-christmas-gold)" stopOpacity="0" />
              <stop offset="100%" stopColor="var(--color-christmas-gold)" stopOpacity="0.4" />
            </linearGradient>
            <radialGradient id="radar-glow">
              <stop offset="0%" stopColor="var(--color-christmas-red)" stopOpacity="0.9" />
              <stop offset="100%" stopColor="var(--color-christmas-red)" stopOpacity="0" />
            </radialGradient>
            <pattern id="radar-scan" width="4" height="4" patternUnits="userSpaceOnUse">
              <rect width="4" height="1" fill="oklch(1 0 0 / 0.035)" />
            </pattern>
          </defs>
          <rect width="400" height="400" fill="url(#radar-bg)" />

          {/* graduations */}
          {[50, 100, 150, 190].map((r) => (
            <circle
              key={r}
              cx="200"
              cy="200"
              r={r}
              fill="none"
              stroke="var(--color-christmas-gold)"
              strokeOpacity={r === 190 ? 0.35 : 0.16}
            />
          ))}
          {Array.from({ length: 36 }, (_, k) => {
            const a = (k * 10 * Math.PI) / 180
            const r1 = k % 3 ? 184 : 178
            return (
              <line
                key={k}
                x1={200 + Math.cos(a) * r1}
                y1={200 + Math.sin(a) * r1}
                x2={200 + Math.cos(a) * 190}
                y2={200 + Math.sin(a) * 190}
                stroke="var(--color-christmas-gold)"
                strokeOpacity="0.4"
              />
            )
          })}
          <path
            d="M200 10V390M10 200H390M66 66L334 334M334 66L66 334"
            stroke="var(--color-christmas-gold)"
            strokeOpacity="0.08"
          />

          {/* balayage, piloté en JS pour allumer les échos au passage */}
          <g transform={`rotate(${sweep} 200 200)`}>
            <path d="M200 200 L390 200 A190 190 0 0 0 334.4 65.6 Z" fill="url(#radar-sweep)" />
            <path
              d="M200 200 L390 200"
              stroke="var(--color-christmas-gold)"
              strokeOpacity="0.8"
              strokeWidth="1.5"
            />
          </g>

          {/* tournée complète en pointillés, détour compris */}
          {LEGS.map((l) => (
            <path
              key={l.from.name}
              d={
                l.via
                  ? `M${l.from.x} ${l.from.y}Q${l.via.x} ${l.via.y} ${l.to.x} ${l.to.y}`
                  : `M${l.from.x} ${l.from.y}L${l.to.x} ${l.to.y}`
              }
              fill="none"
              stroke="var(--color-christmas-snow)"
              strokeOpacity="0.2"
              strokeDasharray="3 5"
            />
          ))}

          {/* zone interdite autour de chez Florent */}
          <circle
            cx={FLORENT.x}
            cy={FLORENT.y}
            r="30"
            fill="var(--color-christmas-red)"
            fillOpacity={s.detour ? 0.18 : 0.08}
            stroke="var(--color-christmas-red)"
            strokeOpacity="0.7"
            strokeDasharray="4 4"
            className={s.detour ? 'motion-safe:animate-pulse' : undefined}
          />

          {/* traînée qui s'épaissit vers le traîneau */}
          {trail.slice(1).map((p, k) => (
            <line
              key={k}
              x1={trail[k].x}
              y1={trail[k].y}
              x2={p.x}
              y2={p.y}
              stroke="var(--color-christmas-red)"
              strokeWidth={1 + (k / trail.length) * 3}
              strokeOpacity={0.15 + (k / trail.length) * 0.85}
              strokeLinecap="round"
            />
          ))}

          {/* arrêts */}
          {STOPS.map((p) => {
            const florent = p === FLORENT
            const next = p === s.leg.to
            return (
              <g key={p.name} opacity={florent ? 1 : echo(p)}>
                {florent ? (
                  <path
                    d={`M${p.x - 6} ${p.y - 6}l12 12m0 -12l-12 12`}
                    stroke="var(--color-christmas-red)"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                ) : (
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={next ? 6 : 4}
                    fill={next ? 'var(--color-christmas-gold)' : 'var(--color-christmas-snow)'}
                  />
                )}
                <text
                  x={p.x + 10}
                  y={p.y + 4}
                  fontSize="12"
                  fontWeight={next ? 700 : 400}
                  fill={florent ? 'oklch(0.75 0.17 25)' : 'var(--color-christmas-snow)'}
                  className="font-mono"
                >
                  {p.name}
                </text>
                {florent && (
                  <text
                    x={p.x + 10}
                    y={p.y + 17}
                    fontSize="9"
                    fill="oklch(0.75 0.17 25)"
                    className="font-mono uppercase"
                  >
                    pas sage
                  </text>
                )}
              </g>
            )
          })}

          {/* onde d'arrivée sur l'arrêt qu'on vient de quitter */}
          {arrived && !reduced && (
            <circle
              cx={s.leg.from.x}
              cy={s.leg.from.y}
              r={6 + (s.t / 0.12) * 34}
              fill="none"
              stroke="var(--color-christmas-gold)"
              strokeWidth="2"
              strokeOpacity={1 - s.t / 0.12}
            />
          )}

          {/* le traîneau et ses rennes, tournés dans le sens du vol */}
          <g transform={`translate(${s.p.x} ${s.p.y})`}>
            <circle r="22" fill="url(#radar-glow)" opacity="0.55" />
            <g transform={`rotate(${s.angle})`}>
              <circle cx="15" cy="-3.5" r="2.4" fill="oklch(0.55 0.08 55)" />
              <circle cx="15" cy="3.5" r="2.4" fill="oklch(0.55 0.08 55)" />
              <circle cx="21" cy="0" r="2.4" fill="oklch(0.55 0.08 55)" />
              <circle cx="23.6" cy="0" r="1.1" fill="var(--color-christmas-red)" />
              <path d="M5 0H13" stroke="var(--color-christmas-gold)" strokeWidth="1" />
              <path
                d="M-9 -5.5H4.5L7.5 0L4.5 5.5H-9Q-11 0 -9 -5.5Z"
                fill="var(--color-christmas-red)"
                stroke="var(--color-christmas-snow)"
                strokeWidth="1.4"
              />
              <path
                d="M-11 -7.5H8M-11 7.5H8"
                stroke="var(--color-christmas-gold)"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </g>
          </g>

          {/* « Ah, lui, il a pas été sage ! » */}
          {bubble && (
            <g transform={`translate(${bx} ${by})`}>
              <rect
                width="150"
                height="30"
                rx="3"
                fill="var(--color-christmas-snow)"
                stroke="var(--color-christmas-night)"
                strokeWidth="2"
              />
              <path
                d={`M${tail - 7} 1 L${tail} -10 L${tail + 7} 1`}
                fill="var(--color-christmas-snow)"
                stroke="var(--color-christmas-night)"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <rect x={tail - 6} y="1" width="12" height="4" fill="var(--color-christmas-snow)" />
              <text
                x="75"
                y="19.5"
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="700"
                fill="var(--color-christmas-night)"
              >
                Ah, lui, il a pas été sage !
              </text>
            </g>
          )}

          <rect width="400" height="400" fill="url(#radar-scan)" pointerEvents="none" />
        </svg>
      </section>

      <div className="space-y-4">
        <Card>
          <h1 className="retro-title-card text-2xl leading-tight font-black">Radar du traîneau</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Tu as trouvé la lune. D’ici, les lutins suivent le père Noël pendant sa tournée chez les
            formateurs.
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
            <div className="col-span-2">
              <dt className="text-ink-soft">Prochain arrêt</dt>
              <dd className="flex items-center gap-1.5 font-display text-xl font-bold">
                <Navigation
                  className="size-4 text-christmas-red"
                  style={{ rotate: `${s.angle + 45}deg` }}
                  aria-hidden="true"
                />
                {s.leg.to === POLE ? 'Pôle Nord' : `Chez ${s.leg.to.name}`}
              </dd>
              <dd className="text-ink-soft">
                dans <span className="font-semibold text-ink tabular-nums">{s.eta} s</span> ·{' '}
                {s.detour ? 'Détour par le large : on évite Florent' : s.leg.to.note}
              </dd>
            </div>
            <Stat label="Vitesse" value={`${fmt(speed)} km/s`} />
            <Stat label="Fatigue des rennes" value={`${fatigue} %`} />
            <Stat label="Cadeaux livrés" value={fmt(gifts)} />
            <Stat label="Biscuits mangés" value={fmt(cookies)} />
          </dl>
        </Card>

        <Card>
          <h2 className="text-sm font-bold">Journal de bord</h2>
          <ol className="mt-2 space-y-1.5 text-sm">
            {s.log.map((e) => (
              <li key={`${e.stop.name}-${e.at}`} className="flex gap-2">
                <span className="shrink-0 font-mono text-xs text-ink-soft tabular-nums">
                  {hour(e.at)}
                </span>
                <span>
                  <span
                    className={e.skipped ? 'font-semibold text-christmas-red' : 'font-semibold'}
                  >
                    {e.skipped ? `${e.stop.name} (contourné)` : e.stop.name}
                  </span>
                  <span className="text-ink-soft"> · {e.stop.note}</span>
                </span>
              </li>
            ))}
          </ol>
        </Card>

        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-christmas-snow underline-offset-4 hover:underline"
        >
          <Moon className="size-4 text-christmas-gold" aria-hidden="true" />
          Redescendre sur le toit
        </Link>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-ink-soft">{label}</dt>
      <dd className="font-display text-lg font-bold tabular-nums">{value}</dd>
    </div>
  )
}
