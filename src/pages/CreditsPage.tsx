import { useState } from 'react'
import { Link } from 'react-router'
import { Pause, Play } from 'lucide-react'

// Page des crédits, tout en ASCII : défile comme un générique de fin (figé si l'on a
// réduit les animations, ou avec le bouton pause).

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

const TITLE = String.raw`
  ____ ____  _____ ____ ___ _____ ____
 / ___|  _ \| ____|  _ \_ _|_   _/ ___|
| |   | |_) |  _| | | | | |  | | \___ \
| |___|  _ <| |___| |_| | |  | |  ___) |
 \____|_| \_\_____|____/___| |_| |____/
`

const TREE = String.raw`
            *
           /.\
          /..'\
          /'.'\
         /.''.'\
         /.'.'.\
        /'.''.'.\
        ^^^[_]^^^
`

const SLEIGH = String.raw`
   __        _____
  /  \______/  |  \~~~~ (\_/)  (\_/)
  \___________/      ~~ (o.o)  (o.o)
     '-'-'-'-'          (")(") (")(")
`

const BUNNY = String.raw`
   (\(\
   ( x.x)   <- un lapin de Pâques
   o_(")(")    (aucun n'a été épargné)
`

const W = 44 // largeur intérieure des cadres

/** Une ligne centrée dans un cadre ASCII. */
const row = (text = '') => {
  const t = text.length > W ? text.slice(0, W) : text
  const left = Math.floor((W - t.length) / 2)
  return `|${' '.repeat(left)}${t}${' '.repeat(W - t.length - left)}|`
}
const rule = (c = '-') => `+${c.repeat(W)}+`

/** Un bloc encadré : titre de section, puis les lignes. */
function box(title: string, lines: string[]) {
  return [rule('='), row(title), rule('='), row(), ...lines.map((l) => row(l)), row(), rule()].join(
    '\n',
  )
}

const CREDITS = [
  TITLE,
  '      Super Secret Santa · Escape Santa Corp™',
  '            Hackathon UHA 4.0 · Noël 2026',
  TREE,
  box("L'ÉQUIPE", TEAM.flatMap((m) => [m.name, `@${m.handle}`, '']).slice(0, -1)),
  '',
  box('AVEC LA PARTICIPATION DE', [
    'Le père Noël, toujours en retard',
    'Les rennes, payés en carottes',
    'Cousin Bernard, que personne ne tire',
    'Florent, contourné par le traîneau',
    'Pierre, lancé à la main',
    'Un chiot qui lèche les vitres',
  ]),
  SLEIGH,
  box('AUCUN LAPIN DE PÂQUES', [
    "n'a été épargné pendant le tournage.",
    '',
    'Tape « lapin » pour vérifier.',
  ]),
  BUNNY,
  box('MERCI', [
    "aux formateurs de l'UHA 4.0",
    'et à tous les pères Noël secrets',
    'qui ont résolu leur énigme.',
  ]),
  '',
  '              Joyeux Noël, et à l’année prochaine.',
  '',
  '                   [ FIN ]',
].join('\n')

export function CreditsPage() {
  const [reduced] = useState(
    () =>
      typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [paused, setPaused] = useState(false)
  const scrolling = !reduced

  return (
    <section
      aria-label="Crédits"
      className="mx-auto max-w-3xl animate-rise border-[3px] border-christmas-night bg-[oklch(0.15_0.04_262)] shadow-[7px_7px_0_var(--color-christmas-gold)]"
    >
      <header className="flex items-center gap-3 border-b border-christmas-gold/25 px-4 py-2.5 font-mono text-xs text-christmas-gold uppercase">
        <span aria-hidden="true">{'>'}_</span>
        credits.txt
        {scrolling && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="ml-auto inline-flex items-center gap-1.5 border border-christmas-gold/50 px-2 py-1 text-christmas-snow hover:border-christmas-gold hover:text-christmas-gold"
          >
            {paused ? (
              <Play className="size-3.5" aria-hidden="true" />
            ) : (
              <Pause className="size-3.5" aria-hidden="true" />
            )}
            {paused ? 'Reprendre' : 'Pause'}
          </button>
        )}
      </header>

      {/* fenêtre du générique : le texte monte en boucle, avec un fondu en haut et en bas */}
      <div
        className={
          scrolling
            ? 'relative h-[70vh] overflow-hidden [mask-image:linear-gradient(transparent,black_12%,black_88%,transparent)]'
            : 'relative overflow-x-auto'
        }
      >
        <div
          className={scrolling ? 'absolute inset-x-0 top-[22vh] credits-roll' : undefined}
          style={scrolling ? { animationPlayState: paused ? 'paused' : 'running' } : undefined}
        >
          <pre className="mx-auto w-fit px-4 py-6 font-mono text-[11px] leading-snug whitespace-pre text-christmas-snow sm:text-[14px] lg:text-[15px]">
            {CREDITS.split('\n').map((line, i) => (
              <span
                key={i}
                className={
                  /[_|\\/]{3}/.test(line) && i < 8
                    ? 'block text-christmas-gold'
                    : /^[+]=/.test(line) || /^\|\s+[A-ZÉ' ]+\s+\|$/.test(line)
                      ? 'block text-christmas-gold'
                      : 'block'
                }
              >
                {line || ' '}
              </span>
            ))}
          </pre>
        </div>
      </div>

      <footer className="border-t border-christmas-gold/25 px-4 py-2.5 font-mono text-xs">
        <Link
          to="/"
          className="text-christmas-snow underline-offset-4 hover:text-christmas-gold hover:underline"
        >
          {'<'} retour au site
        </Link>
      </footer>
    </section>
  )
}
