import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Moon, Navigation } from 'lucide-react'
import { Card } from '@/components/kit'

// Page cachée : un clic sur la lune du toit (accueil). Le traîneau est suivi « en direct »,
// mais tout est inventé et calculé à partir de l'heure : aucune donnée du tirage ici.

type Stop = { name: string; x: number; y: number; note: string }

// Positions dans l'écran radar (viewBox 0..400, Pôle Nord au centre)
const STOPS: Stop[] = [
  { name: 'Pôle Nord', x: 200, y: 200, note: 'Plein de carottes pour les rennes' },
  { name: 'Rovaniemi', x: 262, y: 118, note: 'Escale technique, graissage des patins' },
  { name: 'Strasbourg', x: 318, y: 236, note: 'Détour par le marché de Noël' },
  { name: 'Colmar', x: 290, y: 300, note: '312 cheminées en 4 minutes' },
  { name: 'Mulhouse', x: 220, y: 338, note: 'Livraison à la formation UHA 4.0' },
  { name: 'Chez Cousin Bernard', x: 132, y: 304, note: 'Passage rapide, personne n’ouvre' },
  { name: 'Bâle', x: 92, y: 220, note: 'Douane du ciel : traîneau en règle' },
  { name: 'Reykjavik', x: 128, y: 98, note: 'Les rennes boivent un coup' },
]
const LEG_MS = 20_000 // temps de vol entre deux arrêts

const ease = (t: number) => t * t * (3 - 2 * t)
const nf = new Intl.NumberFormat('fr-FR')
// espace insécable classique : l'espace fine des milliers manque dans Fraunces
const fmt = { format: (n: number) => nf.format(n).replace(/\u202f/g, '\u00a0') }
const hour = (ms: number) =>
  new Date(ms).toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })

function sleighAt(now: number) {
  const leg = Math.floor(now / LEG_MS)
  const t = (now % LEG_MS) / LEG_MS
  const from = STOPS[leg % STOPS.length]
  const to = STOPS[(leg + 1) % STOPS.length]
  const k = ease(t)
  return {
    leg,
    from,
    to,
    t,
    x: from.x + (to.x - from.x) * k,
    y: from.y + (to.y - from.y) * k,
    angle: (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI,
  }
}

export function RadarPage() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [])

  const s = sleighAt(now)
  const eta = Math.ceil((1 - s.t) * (LEG_MS / 1000))
  // chiffres « en direct », qui ne font que monter depuis minuit
  const midnight = new Date(now).setHours(0, 0, 0, 0)
  const since = (now - midnight) / 1000
  const gifts = Math.floor(since * 41.7)
  const cookies = Math.floor(since * 3.2)
  const speed = Math.round(2340 + Math.sin(now / 1700) * 180 + Math.sin(now / 530) * 40)
  const fatigue = Math.round(20 + ((since / 864) % 70))
  const log = [1, 2, 3, 4].map((i) => ({
    stop: STOPS[(s.leg - i + 1 + STOPS.length * 99) % STOPS.length],
    at: (s.leg - i + 1) * LEG_MS,
  }))

  return (
    <div className="mx-auto grid max-w-5xl animate-rise gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section
        aria-label="Écran radar"
        className="relative overflow-hidden border-[3px] border-christmas-night bg-[oklch(0.18_0.05_262)] shadow-[7px_7px_0_var(--color-christmas-gold)]"
      >
        <header className="flex items-center gap-2 border-b border-christmas-gold/25 px-4 py-2.5 font-mono text-xs text-christmas-gold uppercase">
          <span className="size-2 animate-pulse rounded-full bg-christmas-red" aria-hidden="true" />
          Suivi en direct · {hour(now)}
        </header>
        <svg
          viewBox="0 0 400 400"
          className="block w-full"
          role="img"
          aria-label={`Le traîneau vole de ${s.from.name} vers ${s.to.name}`}
        >
          <defs>
            <radialGradient id="radar-bg" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="oklch(0.28 0.06 262)" />
              <stop offset="100%" stopColor="oklch(0.18 0.05 262)" />
            </radialGradient>
            <linearGradient id="radar-sweep" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--color-christmas-gold)" stopOpacity="0" />
              <stop offset="100%" stopColor="var(--color-christmas-gold)" stopOpacity="0.35" />
            </linearGradient>
          </defs>
          <rect width="400" height="400" fill="url(#radar-bg)" />
          {[60, 120, 180].map((r) => (
            <circle
              key={r}
              cx="200"
              cy="200"
              r={r}
              fill="none"
              stroke="var(--color-christmas-gold)"
              strokeOpacity="0.18"
            />
          ))}
          <path
            d="M200 20V380M20 200H380"
            stroke="var(--color-christmas-gold)"
            strokeOpacity="0.12"
          />

          {/* balayage */}
          <g
            className="origin-center motion-safe:animate-[spin_4s_linear_infinite]"
            style={{ transformBox: 'view-box' }}
          >
            <path d="M200 200 L380 200 A180 180 0 0 0 327 73 Z" fill="url(#radar-sweep)" />
            <path d="M200 200 L380 200" stroke="var(--color-christmas-gold)" strokeOpacity="0.6" />
          </g>

          {/* trajet */}
          <polyline
            points={[...STOPS, STOPS[0]].map((p) => `${p.x},${p.y}`).join(' ')}
            fill="none"
            stroke="var(--color-christmas-snow)"
            strokeOpacity="0.18"
            strokeDasharray="3 5"
          />
          <line
            x1={s.from.x}
            y1={s.from.y}
            x2={s.x}
            y2={s.y}
            stroke="var(--color-christmas-red)"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {STOPS.map((p) => (
            <g key={p.name}>
              <circle
                cx={p.x}
                cy={p.y}
                r={p === s.to ? 5 : 3.5}
                fill={p === s.to ? 'var(--color-christmas-gold)' : 'var(--color-christmas-snow)'}
                fillOpacity={p === s.to ? 1 : 0.55}
              />
              <text
                x={p.x + 8}
                y={p.y + 4}
                fontSize="11"
                fill="var(--color-christmas-snow)"
                fillOpacity="0.75"
                className="font-mono"
              >
                {p.name}
              </text>
            </g>
          ))}

          {/* le traîneau */}
          <g
            style={{
              transform: `translate(${s.x}px, ${s.y}px)`,
              transition: 'transform 250ms linear',
            }}
          >
            <circle
              r="14"
              fill="var(--color-christmas-red)"
              fillOpacity="0.25"
              className="motion-safe:animate-ping"
              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            />
            <circle
              r="6.5"
              fill="var(--color-christmas-red)"
              stroke="var(--color-christmas-snow)"
              strokeWidth="2"
            />
          </g>
        </svg>
      </section>

      <div className="space-y-4">
        <Card>
          <h1 className="retro-title-card text-2xl leading-tight font-black">Radar du traîneau</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Tu as trouvé la lune. D’ici, les lutins suivent le père Noël pendant sa tournée.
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
                {s.to.name}
              </dd>
              <dd className="text-ink-soft">
                dans <span className="font-semibold text-ink tabular-nums">{eta} s</span> ·{' '}
                {s.to.note}
              </dd>
            </div>
            <Stat label="Vitesse" value={`${fmt.format(speed)} km/s`} />
            <Stat label="Fatigue des rennes" value={`${fatigue} %`} />
            <Stat label="Cadeaux livrés" value={fmt.format(gifts)} />
            <Stat label="Biscuits mangés" value={fmt.format(cookies)} />
          </dl>
        </Card>

        <Card>
          <h2 className="text-sm font-bold">Journal de bord</h2>
          <ol className="mt-2 space-y-1.5 text-sm">
            {log.map((e) => (
              <li key={e.at} className="flex gap-2">
                <span className="shrink-0 font-mono text-xs text-ink-soft tabular-nums">
                  {hour(e.at)}
                </span>
                <span>
                  <span className="font-semibold">{e.stop.name}</span>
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
