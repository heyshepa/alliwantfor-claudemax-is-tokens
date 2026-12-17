// La descente par la cheminée, pilotée au scroll avec le moteur scroll-craft
// (Nate Herk, MIT : src/vendor/scrollcraft). Le moteur ne fait que publier la progression
// --sc-p (0 à 1) de chaque acte épinglé et gérer les apparitions de texte ; toute la mise
// en scène est ici, en CSS calculé à partir de --sc-p.
//
//   Acte 1, le toit   : on ne voit que la cheminée. Le père Noël tombe du ciel, se pose
//                       sur le rebord, puis s'enfonce dedans ; la caméra plonge dans le conduit.
//   Acte 2, le conduit : on descend avec lui entre les briques, la lueur du feu monte.
//   Acte 3, le salon   : il atterrit dans le feu, se brûle les fesses et bondit hors de l'âtre.
//
// Images : père Noël illustré avec ChatGPT à partir d'une photo de l'équipe, décors
// générés dans le même style (public/cheminee).
import '@/vendor/scrollcraft/scrollcraft.js'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Snow } from '@/components/Snow'
import { useHellMode } from '@/lib/hellMode'

declare global {
  interface Window {
    ScrollCraft?: { mount: (root: Element) => { destroy: () => void } }
  }
}

const IMG = '/cheminee'
const FOUETTARD = '/peres-noel/roles-noel/pere-fouettard/pere-fouettard-transparent.png'

// Avancement 0..1 d'un segment [a, b] de l'acte.
const seg = (a: number, b: number) => `clamp(0, (var(--sc-p) - ${a}) / ${b - a}, 1)`

// Boîte à l'échelle de l'image (1600 x 1067) qui couvre toujours l'écran, comme
// object-fit: cover, pour placer personnages et masques en % de l'image.
const cover: CSSProperties = {
  position: 'absolute',
  left: '50%',
  top: '50%',
  width: 'max(100vw, 150svh)',
  aspectRatio: '1600 / 1067',
  translate: '-50% -50%',
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () =>
      typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setReduced(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return reduced
}

function Ctas() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link
        to="/inscription"
        className="inline-flex h-12 items-center glow-red rounded-none px-6 font-mono font-bold uppercase hover:brightness-110"
      >
        Organiser le Noël de ma famille
      </Link>
      <Link
        to="/connexion"
        className="inline-flex h-12 items-center rounded-none border-2 border-christmas-gold px-5 font-mono font-bold text-white uppercase shadow-[4px_4px_0_var(--color-christmas-red)] hover:bg-white/10"
      >
        J’ai déjà un compte
      </Link>
    </div>
  )
}

function Title() {
  return (
    <h1 className="font-display text-[clamp(2.5rem,6.2vw,5rem)] leading-[0.98] font-bold tracking-[-0.03em] text-white [text-shadow:0_2px_24px_oklch(0.12_0.05_260/.7)]">
      Un père Noël chacun.
      <span className="mt-1 block text-christmas-gold italic">
        Encore <span className="whitespace-nowrap">faut-il</span> le mériter.
      </span>
    </h1>
  )
}

// Petits nuages de fumée qui suivent le père Noël brûlé.
function Smoke({ style }: { style: CSSProperties }) {
  return (
    <div aria-hidden="true" className="absolute" style={style}>
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className="absolute animate-puff rounded-full bg-[oklch(0.55_0.01_60/.55)] blur-[6px]"
          style={{
            width: `${38 - i * 6}%`,
            aspectRatio: '1',
            left: `${10 + i * 12}%`,
            top: `${i * 10}%`,
            animationDelay: `${i * 260}ms`,
          }}
        />
      ))}
    </div>
  )
}

/** Feu aux fesses (père Fouettard) : des flammes qui jaillissent de derrière ses hanches. */
const FLAME_PATH = 'M50 0C58 22 80 34 82 60a32 32 0 0 1-64 0C20 40 44 30 50 0Z'
const FLAMES = [
  { x: 0, y: 34, s: 0.8, rot: -46, delay: 0 },
  { x: 12, y: 14, s: 1, rot: -28, delay: 260 },
  { x: 25, y: -2, s: 1.2, rot: -12, delay: 120 },
  { x: 38, y: -10, s: 1.35, rot: 2, delay: 200 },
  { x: 50, y: -2, s: 1.2, rot: 14, delay: 60 },
  { x: 62, y: 14, s: 1, rot: 30, delay: 320 },
  { x: 72, y: 34, s: 0.8, rot: 48, delay: 160 },
]
function Flame() {
  return (
    <svg viewBox="0 0 100 100" className="size-full overflow-visible">
      <path d={FLAME_PATH} fill="oklch(0.55 0.22 30)" />
      <path d={FLAME_PATH} fill="oklch(0.74 0.2 50)" transform="translate(18 28) scale(.64)" />
      <path d={FLAME_PATH} fill="oklch(0.92 0.15 90)" transform="translate(32 52) scale(.36)" />
    </svg>
  )
}
function ButtFire() {
  return (
    <div aria-hidden="true" className="absolute inset-x-[-24%] top-[30%] h-[36%]">
      <div className="absolute inset-[-5%] animate-flicker rounded-full bg-[radial-gradient(ellipse_at_50%_70%,oklch(0.85_0.19_60/.8),oklch(0.65_0.22_35/.35)_45%,transparent_70%)] blur-lg" />
      {FLAMES.map((f, i) => (
        <span
          key={i}
          className="absolute w-[34%] origin-bottom drop-shadow-[0_0_10px_oklch(0.8_0.2_55)]"
          style={{
            left: `${f.x}%`,
            top: `${f.y}%`,
            aspectRatio: '1 / 1.1',
            transform: `rotate(${f.rot}deg) scale(${f.s})`,
          }}
        >
          <span
            className="block size-full origin-bottom animate-burn"
            style={{ animationDelay: `${f.delay}ms` }}
          >
            <Flame />
          </span>
        </span>
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={'e' + i}
          className="absolute top-[30%] size-[3%] animate-ember rounded-full bg-[oklch(0.92_0.15_85)] shadow-[0_0_6px_oklch(0.85_0.18_60)]"
          style={{ left: `${20 + i * 15}%`, animationDelay: `${i * 230}ms` }}
        />
      ))}
    </div>
  )
}

// Couleur de raccord : la fin d'un acte et le début du suivant passent par ce même aplat,
// pour que le moment où un acte se décroche et où le suivant s'accroche ne montre aucune
// coupure (les deux scènes sont alors toutes deux à l'écran, l'une au-dessus de l'autre).
const SEAM = 'oklch(0.14 0.03 40)'

function Act({
  span,
  label,
  children,
  bg,
  fadeIn,
  fadeOut,
}: {
  span: number
  label: string
  children: ReactNode
  bg: string
  /** l'acte sort de l'aplat de raccord sur [0, fadeIn] */
  fadeIn?: number
  /** l'acte se fond dans l'aplat de raccord sur [fadeOut, 1] */
  fadeOut?: number
}) {
  const parts = [fadeIn ? `(1 - ${seg(0, fadeIn)})` : '', fadeOut ? seg(fadeOut, 0.97) : ''].filter(
    Boolean,
  )
  return (
    <section data-sc-act="pin" data-sc-span={span} aria-label={label}>
      <div className="sc-stage" style={{ background: bg }}>
        {children}
        {parts.length > 0 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30"
            style={{ background: SEAM, opacity: `calc(${parts.join(' + ')})` }}
          />
        )}
      </div>
    </section>
  )
}

export function ChimneyScene() {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = usePrefersReducedMotion()
  const hell = useHellMode()
  const fallingCharacter = hell ? FOUETTARD : `${IMG}/santa-saut.webp`
  const landedCharacter = hell ? FOUETTARD : `${IMG}/santa-brule.webp`

  useEffect(() => {
    if (reduced || !ref.current || !window.ScrollCraft) return
    const inst = window.ScrollCraft.mount(ref.current)
    return () => inst.destroy()
  }, [reduced])

  // Mouvement réduit : une seule image fixe, sans scroll épinglé, avec tout le texte.
  if (reduced) {
    return (
      <section className="relative ml-[calc(50%-50vw)] h-[100svh] w-screen overflow-hidden">
        <div style={cover}>
          <img data-decor src={`${IMG}/salon.webp`} alt="" className="size-full" />
          <img
            src={landedCharacter}
            alt={
              hell
                ? 'Le père Fouettard sort de la cheminée'
                : 'Le père Noël, les fesses brûlées, bondit hors de la cheminée'
            }
            className="absolute bottom-[22%] left-[50%] w-[13%]"
          />
        </div>
        <div className="absolute inset-x-0 top-0 h-2/3 bg-linear-to-b from-[oklch(0.12_0.04_40/.85)] to-transparent" />
        <div className="relative mx-auto max-w-5xl space-y-8 px-6 pt-24">
          <Title />
          <Ctas />
        </div>
      </section>
    )
  }

  return (
    <div ref={ref} className="relative ml-[calc(50%-50vw)] w-screen">
      {/* ------------------------------------------------------------ 1. le toit */}
      <Act span={2.4} label="Sur le toit" bg="oklch(0.2 0.06 262)">
        <div
          style={{
            ...cover,
            transformOrigin: '50% 46.5%',
            // la caméra plonge dans le conduit (accélération en fin d'acte)
            transform: `scale(calc(1 + pow(${seg(0.62, 1)}, 2.2) * 9))`,
          }}
        >
          <img data-decor src={`${IMG}/toit.webp`} alt="" className="absolute inset-0 size-full" />

          {/* chaussette cachée : la lune mène au radar du traîneau */}
          <Link
            to="/radar"
            aria-label="La lune : suivre le traîneau sur le radar"
            className="absolute z-[1] aspect-square w-[11.5%] -translate-1/2 cursor-pointer rounded-full transition-shadow duration-300 ease-out hover:shadow-[0_0_60px_18px_oklch(0.92_0.08_85/.45)] focus-visible:outline-4 focus-visible:outline-christmas-gold"
            style={{ left: '10%', top: '14.6%' }}
          />

          {/* le père Noël : tombe du ciel, se pose sur le rebord, s'enfonce */}
          <img
            src={fallingCharacter}
            alt=""
            className="absolute left-1/2 w-[11.5%] -translate-x-1/2"
            style={{
              bottom: '53.8%',
              transform: `translateY(calc((${seg(0.04, 0.3)} - 1) * 300% + ${seg(0.4, 0.62)} * 135%)) rotate(calc((1 - ${seg(0.04, 0.3)}) * -12deg))`,
            }}
          />

          {/* avant-plan : la même image, coupée sous la bouche de la cheminée,
              qui passe devant le père Noël quand il s'enfonce */}
          <img
            data-decor
            src={`${IMG}/toit.webp`}
            alt=""
            className="absolute inset-0 size-full [clip-path:polygon(0_46.2%,100%_46.2%,100%_100%,0_100%)]"
          />

          {/* fond du conduit qui remplit l'écran en fin de plongée */}
          <div
            className="absolute inset-0"
            style={{ background: SEAM, opacity: seg(0.86, 0.98) }}
          />
        </div>

        {/* La neige passe devant le toit, puis s'arrête à l'entrée du conduit. */}
        <Snow className="absolute inset-0 z-10" />

        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[55%] bg-linear-to-b from-[oklch(0.16_0.06_262/.75)] to-transparent"
          style={{ opacity: `calc(1 - ${seg(0.14, 0.3)})` }}
        />
        <div
          className="pointer-events-none relative z-20 mx-auto max-w-5xl px-6 pt-[clamp(5.5rem,14vh,9rem)]"
          style={{
            opacity: `calc(1 - ${seg(0.14, 0.26)})`,
            transform: `translateY(calc(${seg(0.14, 0.26)} * -40px))`,
          }}
        >
          <Title />
          <p className="mt-5 max-w-[30rem] text-lg leading-relaxed text-white/85 [text-shadow:0_1px_12px_oklch(0.12_0.05_260/.9)]">
            Le tirage au sort de pères Noël pour les familles trop nombreuses. Descends avec lui.
          </p>
        </div>
      </Act>

      {/* ------------------------------------------------------- 2. le conduit */}
      <Act span={1.7} label="Dans le conduit" bg={SEAM} fadeIn={0.1} fadeOut={0.86}>
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage: `linear-gradient(180deg, oklch(0.2 0.03 40 / .25), oklch(0.2 0.03 40 / .55)), url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%27120%27%20height%3D%2788%27%3E%3Crect%20width%3D%27120%27%20height%3D%2788%27%20fill%3D%27%232a1712%27%2F%3E%3Cg%20fill%3D%27%237a3524%27%3E%3Crect%20x%3D%272%27%20y%3D%272%27%20width%3D%2756%27%20height%3D%2740%27%20rx%3D%273%27%2F%3E%3Crect%20x%3D%2762%27%20y%3D%272%27%20width%3D%2756%27%20height%3D%2740%27%20rx%3D%273%27%20fill%3D%27%236c2e20%27%2F%3E%3Crect%20x%3D%27-28%27%20y%3D%2746%27%20width%3D%2756%27%20height%3D%2740%27%20rx%3D%273%27%20fill%3D%27%23843b28%27%2F%3E%3Crect%20x%3D%2732%27%20y%3D%2746%27%20width%3D%2756%27%20height%3D%2740%27%20rx%3D%273%27%2F%3E%3Crect%20x%3D%2792%27%20y%3D%2746%27%20width%3D%2756%27%20height%3D%2740%27%20rx%3D%273%27%20fill%3D%27%23843b28%27%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E")`,
            backgroundSize: '100% 100%, 132px 97px',
            backgroundPosition: '0 0, 50% calc(var(--sc-p) * -1600px)',
          }}
        />
        {/* suie sur les bords, et la lueur du feu qui monte d'en bas */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_55%_75%_at_50%_50%,transparent_35%,oklch(0.08_0.02_40/.95)_100%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_60%_45%_at_50%_100%,oklch(0.75_0.18_55/.9),transparent_70%)]"
          style={{ opacity: seg(0.35, 1) }}
        />
        <img
          src={fallingCharacter}
          alt=""
          className="absolute top-1/2 left-1/2 h-[44svh] -translate-x-1/2 -translate-y-1/2 md:h-[min(62svh,560px)]"
          style={{
            transform: `translateY(calc(${seg(0, 1)} * 18vh)) rotate(calc(sin(var(--sc-p) * 9rad) * 5deg))`,
          }}
        />
        <div className="relative mx-auto grid h-full max-w-5xl content-between px-6 py-24 md:grid-cols-2 md:content-center md:items-center md:py-0">
          <p
            data-sc-cue="0.08 0.55"
            className="font-display text-[clamp(1.6rem,3.6vw,2.75rem)] leading-tight font-bold text-white"
          >
            Personne ne voit le tirage.
            <br />
            Pas même lui.
          </p>
          <p
            data-sc-cue="0.45 0.95"
            className="justify-self-end text-right font-display text-[clamp(1.4rem,3vw,2.25rem)] leading-tight font-bold text-christmas-gold"
          >
            Il ne sait pas encore
            <br />
            chez qui il atterrit.
          </p>
        </div>
      </Act>

      {/* --------------------------------------------------------- 3. le salon */}
      <Act span={2.8} label="Dans le salon" bg={SEAM} fadeIn={0.07}>
        <div style={cover}>
          <img data-decor src={`${IMG}/salon.webp`} alt="" className="absolute inset-0 size-full" />

          {/* le feu qui vit, et qui s'embrase à l'impact */}
          <div
            aria-hidden="true"
            className="absolute top-[52%] left-[37%] h-[30%] w-[29%] animate-flicker rounded-t-[45%] bg-[radial-gradient(ellipse_60%_55%_at_50%_80%,oklch(0.85_0.17_70/.55),transparent_70%)] mix-blend-screen"
          />
          <div
            aria-hidden="true"
            className="absolute top-[40%] left-[30%] h-[50%] w-[43%] rounded-full bg-[radial-gradient(circle,oklch(0.92_0.15_80/.95),oklch(0.75_0.2_45/.6)_40%,transparent_70%)] mix-blend-screen"
            style={{
              opacity: `calc(${seg(0.27, 0.31)} - ${seg(0.33, 0.5)})`,
              transform: `scale(calc(0.6 + ${seg(0.27, 0.4)} * 0.8))`,
            }}
          />

          {/* chute dans l'âtre : on ne le voit que dans l'ouverture de la cheminée */}
          <div className="absolute top-[49%] left-[37%] h-[31%] w-[29%] overflow-hidden">
            <img
              src={fallingCharacter}
              alt=""
              className="absolute bottom-[8%] left-1/2 h-[92%] -translate-x-1/2"
              style={{
                transform: `translateY(calc((${seg(0.02, 0.28)} - 1) * 120%))`,
                opacity: `calc(1 - ${seg(0.3, 0.31)})`,
              }}
            />
          </div>

          {/* aïe : il bondit hors de l'âtre, les fesses en feu */}
          <div
            className="absolute bottom-[21%] left-[44%] w-[13%]"
            style={{
              opacity: seg(0.3, 0.31),
              transform: `translate(calc(${seg(0.31, 0.62)} * 95%), calc(${seg(0.31, 0.5)} * -42% + ${seg(0.5, 0.7)} * 28%)) scale(calc(1 + ${seg(0.31, 0.7)} * 0.45)) rotate(calc(${seg(0.31, 0.6)} * 10deg))`,
              transformOrigin: '50% 100%',
            }}
          >
            <Smoke style={{ left: '-30%', top: '18%', width: '70%', height: '60%' }} />
            {hell && <ButtFire />}
            <img
              src={landedCharacter}
              alt={
                hell
                  ? 'Le père Fouettard bondit hors de la cheminée'
                  : 'Le père Noël s’est brûlé les fesses en atterrissant dans le feu'
              }
              className="relative w-full drop-shadow-[0_18px_20px_oklch(0.1_0.04_40/.6)]"
            />
          </div>
        </div>

        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1/2 bg-linear-to-b from-[oklch(0.1_0.03_40/.8)] to-transparent"
        />
        {/* voile uniquement là où le texte final se pose */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-full bg-linear-to-r from-[oklch(0.12_0.04_40/.92)] via-[oklch(0.12_0.04_40/.7)] via-45% to-transparent to-75% max-md:bg-linear-to-b max-md:via-60% max-md:to-90%"
          style={{ opacity: `${seg(0.58, 0.72)}` }}
        />
        <div className="relative mx-auto h-full max-w-5xl px-6 pt-[clamp(5rem,12vh,8rem)]">
          <p
            data-sc-cue="0.3 0.62 0.08"
            className="font-display text-[clamp(4rem,13vw,10rem)] leading-none font-bold tracking-[-0.04em] text-white [text-shadow:0_4px_40px_oklch(0.4_0.2_40/.8)]"
          >
            Aïe.
          </p>
          <div data-sc-cue="0.62 1.4" className="max-w-xl space-y-6">
            <p className="font-display text-[clamp(2rem,4.6vw,3.6rem)] leading-[1.02] font-bold tracking-tight text-white">
              Même le père Noël doit <span className="text-christmas-gold italic">mériter</span> son
              cadeau.
            </p>
            <p className="text-lg leading-relaxed text-white/85">
              Chacun cache le nom de son destinataire derrière une énigme. Tant qu’elle n’est pas
              résolue, même lui ne sait pas à qui il offre.
            </p>
            <Ctas />
          </div>
        </div>
      </Act>
    </div>
  )
}
