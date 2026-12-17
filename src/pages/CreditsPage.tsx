import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import { SANTAS } from '@/lib/peresNoel'
import { findEgg } from '@/lib/eggs'
import { Maximize, Minimize, Music, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { setMuted, useMuted } from '@/lib/sounds'
import { trackStat } from '@/lib/stats'

// Page des crédits, tout en ASCII : défile comme un générique de fin, et les dessins sont
// animés image par image (neige, étoile du sapin, traîneau, lapin, titre tapé au clavier).
// Tout s'arrête avec le bouton pause, et reste fixe si l'on a réduit les animations.

/** Le groupe, dans l'ordre alphabétique des noms affichés. */
const TEAM: { name: string; handle: string }[] = [
  { name: 'Aldebaran1409', handle: 'Aldebaran1409' },
  { name: 'Antoine', handle: 'AntOneofM' },
  { name: 'BertrandBJ', handle: 'BertrandBJ' },
  { name: 'Johann Valle', handle: 'Triazyze' },
  { name: 'Nitsugi', handle: 'Nitsugi' },
  { name: 'Noémie Schaendel', handle: 'NoemieSchaendel' },
  { name: 'shepa', handle: 'heyshepa' },
]

const TICK = 120 // ms par image
const W = 44 // largeur intérieure des cadres
const FULL = W + 2 // largeur d'une ligne de cadre : les dessins animés sont calés dessus

const lines = (s: string) => s.replace(/^\n/, '').replace(/\n$/, '').split('\n')
/** Complète une ligne à la largeur fixe, pour que le bloc ne bouge pas d'une image à l'autre. */
const pad = (s: string, n = FULL) => (s.length >= n ? s.slice(0, n) : s + ' '.repeat(n - s.length))

// ---------- titre « CREDITS », tapé au clavier puis fixe ----------
const TITLE = lines(String.raw`
  ____ ____  _____ ____ ___ _____ ____
 / ___|  _ \| ____|  _ \_ _|_   _/ ___|
| |   | |_) |  _| | | | | |  | | \___ \
| |___|  _ <| |___| |_| | |  | |  ___) |
 \____|_| \_\_____|____/___| |_| |____/
`)
const TITLE_W = Math.max(...TITLE.map((l) => l.length))
function title(f: number) {
  const cols = Math.min(TITLE_W, f * 2) // deux colonnes par image
  const typing = cols < TITLE_W
  return TITLE.map((l, i) => {
    let s = l.slice(0, cols)
    if (typing && i === 2) s = pad(s, cols) + (f % 4 < 2 ? '_' : ' ')
    return pad(' '.repeat(Math.floor((FULL - TITLE_W) / 2)) + s)
  })
}

// ---------- sapin : l'étoile clignote, les boules s'allument ----------
const TREE = lines(String.raw`
            #
           /.\
          /..'\
          /'.'\
         /.''.'\
         /.'.'.\
        /'.''.'.\
        ^^^[_]^^^
`)
const STAR = ['*', '+', 'x', '+']
function tree(f: number) {
  let k = 0
  return TREE.map((l) =>
    pad(
      l.replace('#', STAR[Math.floor(f / 3) % STAR.length]).replace(/'/g, () => {
        // chaque boule s'allume à son tour
        const on = (Math.floor(f / 2) + k++ * 3) % 7 < 3
        return on ? 'o' : "'"
      }),
    ),
  )
}

// ---------- traîneau qui traverse la largeur, rennes au galop ----------
const SLEIGH_A = lines(String.raw`
                      ,^,  ,^,
 __________ ~~~~~~~~ (o.o)(o.O)
/_ HO HO! _\~~~~~~~~  /|\  /|\
  '--'--'              / \  / \
`)
const SLEIGH_B = lines(String.raw`
                      ,^,  ,^,
 __________ ~~~~~~~~ (o.o)(o.O)
/_ HO HO! _\~~~~~~~~  \|/  \|/
  '--'--'              \ /  \ /
`)
const SLEIGH_W = Math.max(...SLEIGH_A.map((l) => l.length))
function sleigh(f: number) {
  const frame = Math.floor(f / 2) % 2 ? SLEIGH_B : SLEIGH_A
  const span = FULL + SLEIGH_W // il entre par la gauche et sort par la droite
  const x = (f % span) - SLEIGH_W
  return frame.map((l) => pad(x >= 0 ? ' '.repeat(x) + l : l.slice(-x)))
}

// ---------- lapin K.O. qui cligne des yeux ----------
const BUNNY = (eyes: string) =>
  lines(String.raw`
   (\(\
   ( ${eyes})   <- un lapin de Pâques
   o_(")(")    (aucun n'a été épargné)
`)
const bunny = (f: number) => BUNNY(f % 25 < 2 ? '-.-' : 'x.x').map((l) => pad(l))

/** Une ligne centrée dans un cadre ASCII. */
const row = (text = '') => {
  const t = text.length > W ? text.slice(0, W) : text
  const left = Math.floor((W - t.length) / 2)
  return `|${' '.repeat(left)}${t}${' '.repeat(W - t.length - left)}|`
}
const rule = (c = '-') => `+${c.repeat(W)}+`
/** Un bloc encadré : titre de section, puis les lignes. */
const box = (head: string, body: string[]) => [
  rule('='),
  row(head),
  rule('='),
  row(),
  ...body.map((l) => row(l)),
  row(),
  rule(),
]

type Line = { text: string; gold?: boolean }
const gold = (ls: string[]): Line[] => ls.map((text) => ({ text, gold: true }))
const plain = (ls: string[]): Line[] => ls.map((text) => ({ text }))
/** Cadre : les traits et le titre en or, le reste en blanc neige. */
const framed = (head: string, body: string[]): Line[] =>
  box(head, body).map((text, i) => ({ text, gold: i < 3 }))

function credits(f: number): Line[] {
  return [
    { text: '' },
    ...gold(title(f)),
    { text: '' },
    { text: '      Super Secret Santa · Escape Santa Corp™' },
    { text: '            Hackathon UHA 4.0 · Noël 2026' },
    { text: '' },
    ...plain(tree(f)),
    { text: '' },
    ...framed("L'ÉQUIPE", TEAM.flatMap((m) => [m.name, `@${m.handle}`, '']).slice(0, -1)),
    { text: '' },
    ...framed('AVEC LA PARTICIPATION DE', [
      'Le père Noël, toujours en retard',
      'Les rennes, payés en carottes',
      'Cousin Bernard, que personne ne tire',
      'Florent, contourné par le traîneau',
      'Pierre, lancé à la main',
      'Un chiot qui lèche les vitres',
    ]),
    { text: '' },
    ...plain(sleigh(f)),
    { text: '' },
    ...framed('AUCUN LAPIN DE PÂQUES', [
      "n'a été épargné pendant le tournage.",
      '',
      'Tape « lapin » pour vérifier.',
    ]),
    { text: '' },
    ...plain(bunny(f)),
    { text: '' },
    ...framed('MERCI', [
      "aux formateurs de l'UHA 4.0",
      'et à tous les pères Noël secrets',
      'qui ont résolu leur énigme.',
    ]),
    { text: '' },
    { text: '      Joyeux Noël, et à l’année prochaine.' },
    { text: '' },
    { text: '                   [ FIN ]' },
    { text: '' },
  ]
}

// ---------- neige ASCII qui tombe derrière le texte ----------
const SNOW_COLS = 110
const SNOW_ROWS = 48
const FLAKES = ".*+.'*."
type Flake = { x: number; y: number; v: number; ch: string }
const makeFlakes = (): Flake[] =>
  Array.from({ length: 90 }, (_, i) => ({
    x: (i * 37) % SNOW_COLS,
    y: (i * 53) % SNOW_ROWS,
    v: 0.25 + ((i * 7) % 5) * 0.12,
    ch: FLAKES[i % FLAKES.length],
  }))
function snow(flakes: Flake[], f: number) {
  const grid = Array.from({ length: SNOW_ROWS }, () => Array<string>(SNOW_COLS).fill(' '))
  for (const k of flakes) {
    const y = Math.floor(k.y + f * k.v) % SNOW_ROWS
    // léger balancement de gauche à droite
    const x = (k.x + Math.round(Math.sin((f + k.x) / 6)) + SNOW_COLS) % SNOW_COLS
    grid[y][x] = k.ch
  }
  return grid.map((r) => r.join('')).join('\n')
}

export function CreditsPage() {
  useEffect(() => findEgg('credits'), [])
  const [reduced] = useState(
    () =>
      typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [paused, setPaused] = useState(false)
  const scrolling = !reduced
  // image courante ; figée sur une image « finie » (titre tapé) si l'on a réduit les animations
  const [frame, setFrame] = useState(reduced ? 60 : 0)
  const flakes = useMemo(makeFlakes, [])

  useEffect(() => {
    if (reduced || paused) return
    const id = setInterval(() => setFrame((f) => f + 1), TICK)
    return () => clearInterval(id)
  }, [reduced, paused])

  // musique du générique (fichier fourni par l'équipe) : suit la pause et le « couper le son »
  // du site. Si le navigateur bloque la lecture automatique, un bouton permet de la lancer.
  const music = useRef<HTMLAudioElement>(null)
  const muted = useMuted()
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    const a = music.current
    if (!a) return
    a.volume = 0.7
    if (paused || muted) {
      a.pause()
      return
    }
    a.play().then(
      () => setBlocked(false),
      () => setBlocked(true),
    )
  }, [paused, muted])
  const startMusic = () => {
    trackStat('credits_music')
    music.current?.play().then(
      () => setBlocked(false),
      () => setBlocked(true),
    )
  }

  // vrai plein écran du navigateur (API Fullscreen), en plus de la page qui couvre la fenêtre
  const stage = useRef<HTMLElement>(null)
  const [full, setFull] = useState(false)
  const canFullscreen = typeof document !== 'undefined' && !!document.fullscreenEnabled
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => {
      document.removeEventListener('fullscreenchange', on)
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    }
  }, [])
  const toggleFullscreen = () => {
    trackStat('credits_fullscreen')
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else stage.current?.requestFullscreen().catch(() => {})
  }

  const text = credits(frame)

  return createPortal(
    // plein écran : le générique recouvre toute la fenêtre (en-tête et pied du site compris) ;
    // le bouton « Plein écran » passe en plus le navigateur en plein écran (Échap pour sortir)
    <section
      ref={stage}
      aria-label="Crédits"
      className="fixed inset-0 z-[80] bg-christmas-night bg-[url(/credits/decor.webp)] bg-cover bg-[position:50%_25%]"
    >
      <audio ref={music} src="/credits/musique.mp3" loop preload="auto" />

      {/* le générique défile dans le ciel, au centre du décor */}
      <div
        className={
          (scrolling
            ? '[container-type:size] overflow-hidden [mask-image:linear-gradient(transparent,black_10%,black_90%,transparent)] '
            : 'overflow-auto ') +
          'absolute inset-x-[5%] top-[14%] bottom-[24%] sm:inset-x-[20%] sm:top-[12%] sm:bottom-[26%]'
        }
      >
        {scrolling && (
          <pre
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden font-mono text-[10px] leading-snug whitespace-pre text-christmas-snow/30 sm:text-[13px] lg:text-[16px]"
          >
            {snow(flakes, frame)}
          </pre>
        )}
        <div
          className={scrolling ? 'absolute inset-x-0 top-[30%] credits-roll' : undefined}
          style={scrolling ? { animationPlayState: paused ? 'paused' : 'running' } : undefined}
        >
          <pre className="relative mx-auto w-fit px-2 py-4 font-mono text-[10px] leading-snug whitespace-pre text-christmas-snow [text-shadow:0_1px_6px_rgb(0_0_0/0.8)] sm:text-[13px] lg:text-[16px]">
            {text.map((l, i) => (
              <span key={i} className={l.gold ? 'block text-christmas-gold' : 'block'}>
                {l.text || ' '}
              </span>
            ))}
          </pre>
        </div>
      </div>

      {/* guirlande des pères Noël de l'équipe : chaque boule-visage s'allume à son tour */}
      <ul
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[8%] bottom-[16%] flex items-start justify-around sm:inset-x-[22%] sm:bottom-[19%]"
      >
        {SANTAS.map((src, i) => {
          const lit = Math.floor(frame / 5) % SANTAS.length === i
          return (
            <li
              key={src}
              className="flex flex-col items-center"
              style={{ marginTop: i % 2 ? 14 : 0 }}
            >
              <span className="h-3 w-px bg-christmas-gold/70" />
              <img
                src={src}
                alt=""
                className={
                  'size-9 rounded-full border-2 object-cover transition-all duration-300 sm:size-12 ' +
                  (lit
                    ? 'scale-110 border-christmas-gold shadow-[0_0_18px_6px_oklch(0.82_0.15_85/0.6)]'
                    : 'border-christmas-gold/40 brightness-50')
                }
              />
            </li>
          )
        })}
      </ul>

      {/* commandes, en haut */}
      <div className="absolute inset-x-3 top-3 flex flex-wrap items-center gap-2 font-mono text-xs uppercase">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 border border-christmas-gold/50 bg-christmas-night/70 px-2 py-1 text-christmas-snow backdrop-blur-sm hover:border-christmas-gold hover:text-christmas-gold"
        >
          {'<'} retour au site
        </Link>
        <span className="ml-auto" />
        {blocked && !muted && !paused && (
          <button
            type="button"
            onClick={startMusic}
            className="inline-flex animate-pulse items-center gap-1.5 border border-christmas-gold bg-christmas-gold px-2 py-1 font-bold text-christmas-night"
          >
            <Music className="size-3.5" aria-hidden="true" />
            Lancer la musique
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            trackStat('credits_sound')
            setMuted(!muted)
          }}
          aria-label={muted ? 'Remettre le son' : 'Couper le son'}
          title={muted ? 'Remettre le son' : 'Couper le son'}
          className="inline-flex items-center gap-1.5 border border-christmas-gold/50 bg-christmas-night/70 px-2 py-1 text-christmas-snow backdrop-blur-sm hover:border-christmas-gold hover:text-christmas-gold"
        >
          {muted ? (
            <VolumeX className="size-3.5" aria-hidden="true" />
          ) : (
            <Volume2 className="size-3.5" aria-hidden="true" />
          )}
        </button>
        {scrolling && (
          <button
            type="button"
            onClick={() => {
              trackStat('credits_pause')
              setPaused((p) => !p)
            }}
            className="inline-flex items-center gap-1.5 border border-christmas-gold/50 bg-christmas-night/70 px-2 py-1 text-christmas-snow backdrop-blur-sm hover:border-christmas-gold hover:text-christmas-gold"
          >
            {paused ? (
              <Play className="size-3.5" aria-hidden="true" />
            ) : (
              <Pause className="size-3.5" aria-hidden="true" />
            )}
            {paused ? 'Reprendre' : 'Pause'}
          </button>
        )}
        {canFullscreen && (
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={full ? 'Quitter le plein écran' : 'Plein écran'}
            title={full ? 'Quitter le plein écran (Échap)' : 'Plein écran'}
            className="inline-flex items-center gap-1.5 border border-christmas-gold/50 bg-christmas-night/70 px-2 py-1 text-christmas-snow backdrop-blur-sm hover:border-christmas-gold hover:text-christmas-gold"
          >
            {full ? (
              <Minimize className="size-3.5" aria-hidden="true" />
            ) : (
              <Maximize className="size-3.5" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
    </section>,
    // rendu directement dans <body> : le conteneur <main> du site crée son propre empilement,
    // qui laisserait passer l’en-tête du site par-dessus
    document.body,
  )
}
