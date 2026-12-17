import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { CircleHelp, X } from 'lucide-react'
import { Link } from 'react-router'
import { Btn } from '@/components/kit'
import {
  CHIP_VALUES,
  RESHUFFLE_AT,
  STARTING_BANK,
  chipStacks,
  dealerMustHit,
  handValue,
  isBlackjack,
  newShoe,
  settle,
  type ChipValue,
  type Outcome,
  type PlayingCard,
} from '@/lib/blackjack'
import { useMuted } from '@/lib/sounds'
import { cn } from '@/lib/utils'
import { findEgg } from '@/lib/eggs'
import { trackStat } from '@/lib/stats'

// Le casino des Enfers (chaussette cachée du mode enfer, on y entre par le petit diable de
// HellDealer). Vue depuis la place du joueur, en calques : le décor, le croupier, puis la table
// qui passe devant lui (images générées par IA dans public/casino/). Par-dessus la table : sa main
// à lui au fond, la nôtre au premier plan, notre mise et nos piles de jetons, dont la hauteur suit
// le solde.
//
// Mise en page : la « scène » occupe toute la largeur. Dedans, une « estrade » au format 16:9 des
// images la recouvre comme un object-cover (sur mobile, on ne voit que son centre). Tout ce qui
// est posé sur la table se place en pourcentages de l'image de la table, et se dimensionne en cqw
// (largeur de l'estrade) : l'alignement tient à toutes les tailles d'écran.

type Phase = 'bet' | 'player' | 'dealer' | 'done'
type Game = {
  shoe: PlayingCard[]
  player: PlayingCard[]
  dealer: PlayingCard[]
  stake: number
  phase: Phase
  outcome?: Outcome
  payout?: number
}

// Solde du mini-jeu (comme le record de /pole-nord) : pas une donnée métier. La clé a changé
// quand le solde de départ est passé à 5 000 $ : tout le monde repart avec ce montant.
const KEY = 'sss-casino'
const MIN_BET = 5
const DEALER_DELAY = 700 // ms entre deux cartes du croupier
// Bande-son du cours du croupier (MP3 fourni par l'équipe). encodeURI : le nom contient des espaces.
const RAP_GOD = encodeURI('/casino/Eminem - Rap God (Fast part).mp3')
const RAP_GOD_START = 5 // s : on saute l'intro du MP3
// Le cours du croupier sur les architectures de projet. Il est trop long exprès : la bulle le
// déroule au fur et à mesure, comme un prompteur (voir RollingText).
const LECTURE = [
  'Un monolithe déploie toute l’application d’un seul bloc : simple au départ, mais plus dur à faire grandir.',
  'Les microservices la découpent en services déployés séparément, souvent avec leur propre base, au prix d’une complexité réseau.',
  'L’architecture hexagonale place le métier au centre et l’isole de la base et de l’interface grâce à des ports et des adaptateurs.',
  'Le MVC sépare le modèle, qui porte les données, la vue, qui les affiche, et le contrôleur, qui traite les actions de l’utilisateur.',
  'Le serverless exécute le code en fonctions lancées à la demande, et le fournisseur gère les serveurs comme la montée en charge.',
  'L’architecture en couches empile présentation, logique métier et accès aux données, chaque couche ne parlant qu’à celle du dessous.',
  'La Clean Architecture pousse l’idée plus loin : les dépendances pointent toujours vers le métier, jamais vers les frameworks.',
  'Une architecture orientée événements fait communiquer les services par messages, ce qui les découple mais complique le suivi d’une requête.',
  'CQRS sépare les écritures des lectures, pour optimiser chacune avec son propre modèle.',
  'Les micro-frontends appliquent le même découpage à l’interface : chaque équipe livre sa partie de l’écran.',
  'Le monolithe modulaire garde un seul déploiement, mais découpe le code en modules aux frontières bien nettes.',
  'L’event sourcing ne stocke pas l’état, mais la suite des événements qui y ont mené : on peut rejouer l’histoire.',
  'Le MVVM, cher à WPF et à Vue, relie la vue à un modèle de vue par liaison de données.',
  'Flux et Redux font circuler les données dans un seul sens : une action, un store, puis la vue.',
  'Le pattern BFF donne à chaque client, web ou mobile, son propre backend taillé sur mesure.',
  'Un service mesh comme Istio gère le réseau entre microservices : chiffrement, nouvelles tentatives et observabilité.',
  'La JAMstack sert des pages pré-générées depuis un CDN et confie la partie dynamique à des API.',
  'L’architecture pipes and filters enchaîne des traitements indépendants, comme des commandes Unix reliées par des pipes.',
  'Le peer-to-peer se passe de serveur central : chaque nœud est à la fois client et serveur.',
  'Et surtout, aucune architecture ne sauve un projet sans tests, sans revue de code et sans quelqu’un qui lit la doc.',
  'Tu suis toujours ? Prends ton temps, moi j’ai toute l’éternité.',
].join(' ')

// Le croupier fait la conversation pendant toute la partie : il se présente, fait son
// cours, puis se moque.
const BANTER = [
  'On m’appelle Kim-ferno, le prince de ce monde !',
  LECTURE,
  'Ton code me fume de rire !',
  'Infodémoniak m’a refusé comme stagiaire, je vais les faire payer !',
]
// Vitesse du déroulé du cours. Il commence à une vitesse de lecture normale (un caractère par
// tick) pendant environ 4 lignes de bulle, puis s'emballe en quelques mots jusqu'à 5 caractères par
// tick. On accélère en écrivant plusieurs caractères par tick plutôt qu'en raccourcissant le tick :
// le navigateur bride les setTimeout autour de 4 ms.
const TICK_MS = 30
const SLOW_CHARS = 130 // ~4 lignes de la bulle sur grand écran
const RAMP_CHARS = 25 // un caractère par tick de plus tous les 25 caractères
const MAX_CHARS_PER_TICK = 5
const rollStep = (shown: number) =>
  shown < SLOW_CHARS
    ? 1
    : Math.min(MAX_CHARS_PER_TICK, 2 + Math.floor((shown - SLOW_CHARS) / RAMP_CHARS))

/** Durée du déroulé complet d'un texte, en ms. */
function rollDuration(length: number) {
  let ticks = 0
  for (let shown = 0; shown < length; shown += rollStep(shown)) ticks++
  return ticks * TICK_MS
}
// Durée d'affichage d'une réplique : 10 s, ou le temps de dérouler le cours plus une pause.
const banterDelay = (text: string) => (text === LECTURE ? rollDuration(text.length) + 5000 : 10_000)

function loadBank() {
  const saved = localStorage.getItem(KEY)
  const n = Number(saved)
  return saved === null || !Number.isFinite(n) || n < 0 ? STARTING_BANK : n
}

/** Les n dernières cartes du sabot (on tire par la fin) et ce qui reste. */
function take(shoe: PlayingCard[], n: number): [PlayingCard[], PlayingCard[]] {
  return [shoe.slice(-n).reverse(), shoe.slice(0, -n)]
}

function end(game: Game): Game & { payout: number } {
  return { ...game, phase: 'done', ...settle(game.player, game.dealer, game.stake) }
}

function trackOutcome(outcome?: Outcome) {
  if (outcome === 'blackjack' || outcome === 'win') trackStat('casino_win')
  else if (outcome === 'push') trackStat('casino_push')
  else if (outcome === 'lose' || outcome === 'bust') trackStat('casino_loss')
}

const money = (n: number) => `${n.toLocaleString('fr-FR')} $`

export function BlackjackPage() {
  useEffect(() => findEgg('casino'), [])
  const [bank, setBank] = useState(loadBank)
  const [bet, setBet] = useState(0)
  const [g, setG] = useState<Game>(() => ({
    shoe: newShoe(),
    player: [],
    dealer: [],
    stake: 0,
    phase: 'bet',
  }))

  useEffect(() => localStorage.setItem(KEY, String(bank)), [bank])

  const [banter, setBanter] = useState(0)
  useEffect(() => {
    const t = setTimeout(
      () => setBanter((i) => (i + 1) % BANTER.length),
      banterDelay(BANTER[banter]),
    )
    return () => clearTimeout(t)
  }, [banter])

  const finish = (game: Game) => {
    const done = end(game)
    trackOutcome(done.outcome)
    setG(done)
    if (done.payout) setBank((b) => b + done.payout)
  }

  // Le croupier joue seul, une carte à la fois, pour qu'on ait le temps de souffrir.
  useEffect(() => {
    if (g.phase !== 'dealer') return
    const t = setTimeout(() => {
      if (dealerMustHit(g.dealer)) {
        const [[card], shoe] = take(g.shoe, 1)
        setG({ ...g, shoe, dealer: [...g.dealer, card] })
      } else {
        const done = end(g)
        trackOutcome(done.outcome)
        setG(done)
        if (done.payout) setBank((b) => b + done.payout)
      }
    }, DEALER_DELAY)
    return () => clearTimeout(t)
  }, [g])

  const canDeal = g.phase === 'bet' && bet >= MIN_BET && bet <= bank

  const deal = () => {
    if (!canDeal) return
    trackStat('casino_hand')
    const source = g.shoe.length < RESHUFFLE_AT ? newShoe() : g.shoe
    const [c, shoe] = take(source, 4)
    const next: Game = {
      shoe,
      player: [c[0], c[2]],
      dealer: [c[1], c[3]],
      stake: bet,
      phase: 'player',
    }
    setBank((b) => b - bet)
    if (isBlackjack(next.player) || isBlackjack(next.dealer)) finish(next)
    else setG(next)
  }

  const hit = () => {
    trackStat('casino_hit')
    const [[card], shoe] = take(g.shoe, 1)
    const next = { ...g, shoe, player: [...g.player, card] }
    const total = handValue(next.player).total
    if (total > 21) finish(next)
    else setG(total === 21 ? { ...next, phase: 'dealer' } : next)
  }

  const stand = () => {
    trackStat('casino_stand')
    setG({ ...g, phase: 'dealer' })
  }

  const double = () => {
    trackStat('casino_double')
    const [[card], shoe] = take(g.shoe, 1)
    const next = { ...g, shoe, player: [...g.player, card], stake: g.stake * 2 }
    setBank((b) => b - g.stake)
    if (handValue(next.player).total > 21) finish(next)
    else setG({ ...next, phase: 'dealer' })
  }

  // Nouvelle main : on ramasse les cartes et on remise depuis zéro.
  const newBet = () => {
    setBet(0)
    setG({ ...g, player: [], dealer: [], stake: 0, phase: 'bet' })
  }

  const pact = () => {
    setBank(STARTING_BANK)
    newBet()
  }

  const broke = (g.phase === 'bet' || g.phase === 'done') && bank < MIN_BET
  const holeHidden = g.phase === 'player'
  const canDouble = g.phase === 'player' && g.player.length === 2 && bank >= g.stake
  // la mise visible sur le tapis : en jeu pendant la main, sinon celle qu'on prépare
  const onFelt = g.phase === 'bet' ? Math.min(bet, bank) : g.stake
  const line = quip(g, bank, banter)

  // Rap God accompagne le cours (la longue bulle) et s'arrête avec lui. On le joue ici et non dans
  // RollingText, rendu deux fois (bulle grand écran et bandeau mobile). Le bouton « son coupé » de
  // l'armurerie le coupe aussi.
  const muted = useMuted()
  const lecturing = line === LECTURE
  useEffect(() => {
    if (!lecturing || muted) return
    const a = new Audio(RAP_GOD)
    a.volume = 0.55
    a.currentTime = RAP_GOD_START
    a.play().catch(() => {}) // le navigateur peut refuser avant le premier clic : on ignore
    return () => a.pause()
  }, [lecturing, muted])

  return (
    <div
      role="region"
      aria-label="Le casino des Enfers, table de blackjack"
      className="[container-type:size] relative h-[max(560px,calc(100svh-7.5rem))] w-full overflow-hidden border-y-2 border-christmas-night bg-black sm:h-[max(520px,min(56.25vw,calc(100svh-7.5rem)))]"
    >
      <img
        src="/casino/decor.webp"
        alt=""
        className="absolute inset-0 size-full object-cover brightness-[0.8]"
      />
      {/* lueur du brasier derrière le croupier, et vignettage */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(22% 30% at 50% 30%, oklch(0.6 0.2 40 / .35), transparent 70%), radial-gradient(120% 90% at 50% 40%, transparent 45%, oklch(0.08 0.02 25 / .85))',
        }}
      />

      {/* L'estrade 16:9, posée sur le bas de la scène (le pied de la table touche le footer).
          Sa largeur suit la hauteur de la scène, pour un cadrage rapproché : la table occupe
          environ la moitié basse, et ses extrémités peuvent sortir du cadre. Le haut de l'estrade
          (vide) dépasse et est coupé. Sur mobile, on plafonne la largeur pour garder la table
          lisible, et on la pose au-dessus d'une bande réservée aux commandes. */}
      <div className="[container-type:inline-size] absolute bottom-38 left-1/2 aspect-video w-[min(235cqh,260cqw)] -translate-x-1/2 [--card-scale:1.3] sm:bottom-0 sm:[--card-scale:1]">
        {/* le croupier, debout derrière la table */}
        <img
          src="/casino/croupier.webp"
          alt="Le croupier, un diable en gilet de brocart"
          className="absolute top-[27%] left-1/2 w-[20.5%] -translate-x-1/2 drop-shadow-[0_0_2.5cqw_oklch(0.55_0.2_35/0.55)]"
        />
        <p className="absolute top-[29%] left-[56.5%] z-20 hidden w-max max-w-[17cqw] animate-pop border-2 border-christmas-night bg-christmas-snow px-[0.8cqw] py-[0.5cqw] font-mono text-[clamp(10px,1.05cqw,16px)] leading-snug font-bold text-christmas-night shadow-[3px_3px_0_var(--color-christmas-gold)] sm:block">
          <span
            aria-hidden="true"
            className="absolute top-[0.9cqw] -left-[7px] size-3 rotate-45 border-b-2 border-l-2 border-christmas-night bg-christmas-snow"
          />
          {/* la clé relance le fondu (ou le déroulé) à chaque nouvelle réplique */}
          {line === LECTURE ? (
            <RollingText key={line} text={line} className="max-h-[10cqw]" />
          ) : (
            <span key={line} className="animate-in duration-300 fade-in">
              {line}
            </span>
          )}
        </p>

        {/* la table (même cadre que l'estrade : l'image la pose déjà en bas) */}
        <div className="absolute inset-0">
          <img
            src="/casino/table.webp"
            alt=""
            className="absolute inset-0 size-full drop-shadow-[0_-1cqw_3cqw_oklch(0_0_0/0.6)]"
          />
          <FeltLettering />

          {/* main du croupier, sur le bord lointain */}
          <div className="absolute top-[65.4%] left-1/2 -translate-x-1/2">
            <Hand
              cards={g.dealer}
              hideSecond={holeHidden}
              size="far"
              total={g.phase === 'bet' ? null : handTotal(g.dealer, holeHidden)}
            />
          </div>

          {/* Notre main, sur la case dorée du tapis. La table est trop plate pour empiler les
              cartes et la mise en profondeur : la mise se pose à gauche, devant nous. */}
          <div className="absolute top-[72.3%] left-1/2 -translate-x-1/2">
            <Hand
              cards={g.player}
              size="near"
              total={g.phase === 'bet' ? null : handTotal(g.player, false)}
            />
          </div>
          <div className="absolute bottom-[16.5%] left-[41.5%] flex -translate-x-1/2 flex-col items-center gap-[0.3cqw]">
            <BetStack amount={onFelt} />
            {onFelt > 0 && (
              <p className="rounded-full bg-christmas-night/85 px-[0.7cqw] font-mono text-[clamp(11px,1.1cqw,18px)] font-black text-christmas-gold tabular-nums">
                <span className="sr-only">Mise : </span>
                {money(onFelt)}
              </p>
            )}
          </div>

          {/* nos piles de jetons, à droite sur le tapis */}
          <div className="absolute bottom-[18.6%] left-[59.5%] sm:left-[62.5%]">
            <BankStacks amount={bank} />
          </div>
        </div>
      </div>

      {/* interface par-dessus la scène */}
      <Link
        to="/"
        className="absolute top-3 left-3 z-40 border-2 border-christmas-night bg-christmas-night/80 px-2 py-1 font-mono text-xs font-bold text-moon uppercase backdrop-blur hover:text-white"
      >
        ← Fuir le casino
      </Link>
      <p className="absolute top-3 right-3 z-40 border-2 border-christmas-night bg-christmas-gold px-3 py-1 font-mono text-lg font-black text-christmas-night tabular-nums shadow-[3px_3px_0_var(--color-christmas-night)] sm:text-2xl">
        <span className="sr-only">Solde : </span>
        {money(bank)}
      </p>

      {/* résultat de la main, sur le buste du croupier (là où il ne cache aucune carte) */}
      <div
        aria-live="polite"
        className="pointer-events-none absolute inset-x-0 top-[40%] z-40 flex justify-center"
      >
        {g.phase === 'done' && g.outcome && (
          <p
            key={g.player.map((c) => c.id).join()}
            className={cn(
              'animate-pop border-2 border-christmas-night px-4 py-2 font-mono text-xl font-black uppercase shadow-[4px_4px_0_var(--color-christmas-night)] sm:text-4xl',
              g.outcome === 'blackjack' || g.outcome === 'win'
                ? 'bg-christmas-gold text-christmas-night'
                : g.outcome === 'push'
                  ? 'bg-christmas-snow text-christmas-night'
                  : 'bg-christmas-red text-white',
            )}
          >
            {verdict(g.outcome, g.stake, g.payout ?? 0)}
          </p>
        )}
      </div>

      {/* sur mobile, la réplique du croupier s'affiche au-dessus de lui, où il reste du décor libre */}
      <p className="absolute inset-x-0 top-14 z-30 mx-auto w-max max-w-[80%] border-2 border-christmas-night bg-christmas-snow px-2 py-1 text-center font-mono text-[11px] font-bold text-christmas-night shadow-[3px_3px_0_var(--color-christmas-gold)] sm:hidden">
        {line === LECTURE ? (
          <RollingText key={line} text={line} className="max-h-16 text-left" />
        ) : (
          <span key={line} className="animate-in duration-300 fade-in">
            {line}
          </span>
        )}
      </p>

      {/* actions de la main, au centre du rebord de la table */}
      <div
        className={cn(
          'absolute inset-x-0 bottom-3 z-40 flex justify-center px-2',
          g.phase === 'bet' && !broke && 'max-sm:bottom-[6.5rem]',
        )}
      >
        <div className="flex min-h-12 flex-wrap items-center justify-center gap-2">
          {broke ? (
            <Btn tone="red" size="lg" onClick={pact}>
              Signer le pacte (+{money(STARTING_BANK)})
            </Btn>
          ) : g.phase === 'bet' ? (
            <Btn tone="gold" size="lg" onClick={deal} disabled={!canDeal}>
              {bet ? `Distribuer · ${money(bet)}` : 'Misez pour jouer'}
            </Btn>
          ) : g.phase === 'player' ? (
            <>
              <Btn tone="gold" size="lg" onClick={hit}>
                Tirer
              </Btn>
              <Btn tone="red" size="lg" onClick={stand}>
                Rester
              </Btn>
              <Btn tone="ghost" size="lg" onClick={double} disabled={!canDouble}>
                Doubler
              </Btn>
            </>
          ) : g.phase === 'dealer' ? (
            <p className="bg-christmas-night/80 px-3 py-2 font-mono text-sm font-bold text-moon uppercase">
              Le croupier joue…
            </p>
          ) : (
            <Btn tone="gold" size="lg" onClick={newBet}>
              Rejouer
            </Btn>
          )}
        </div>
      </div>

      <RulesPanel betting={g.phase === 'bet' && !broke} />

      {/* le rack de jetons pour miser, en bas à droite */}
      {g.phase === 'bet' && !broke && (
        <ChipRack
          bank={bank}
          bet={bet}
          onAdd={(v) => {
            trackStat('casino_chip')
            setBet((b) => b + v)
          }}
          onClear={() => setBet(0)}
        />
      )}
    </div>
  )
}

/**
 * Les règles, en bas à gauche (le coin droit est au rack de jetons). Fermées à l'arrivée : un
 * bouton « Règles » les ouvre dans un panneau non modal (on peut jouer avec). Entre sm et xl, le
 * panneau ouvert remonte au-dessus des boutons d'action, centrés en bas, qu'il chevaucherait. Sur
 * mobile, le rack et les actions prennent toute la largeur du bas : il se pose au-dessus d'eux.
 */
function RulesPanel({ betting }: { betting: boolean }) {
  const [open, setOpen] = useState(false)
  const titleId = useId()
  const place = cn(
    'absolute left-3 z-50 sm:left-5 sm:bottom-5',
    betting ? 'bottom-44' : 'bottom-20',
    open && 'sm:bottom-20 xl:bottom-5',
  )

  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          place,
          'flex items-center gap-2 border-2 border-christmas-night bg-christmas-gold px-4 py-2 font-mono text-base font-black text-christmas-night uppercase shadow-[4px_4px_0_var(--color-christmas-night)] outline-none hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-christmas-gold sm:text-lg',
        )}
      >
        <CircleHelp className="size-5 sm:size-6" aria-hidden="true" />
        Règles
      </button>
    )

  return (
    <section
      role="dialog"
      aria-labelledby={titleId}
      className={cn(
        place,
        'max-h-[55cqh] w-[min(26rem,calc(100%-1.5rem))] animate-rise overflow-y-auto rounded-2xl border border-christmas-gold/45 p-4 font-mono text-sm text-christmas-snow shadow-[0_18px_40px_-8px_oklch(0_0_0/0.9),inset_0_1px_0_oklch(1_0_0/0.14)] sm:text-base',
      )}
      style={{
        background: 'linear-gradient(180deg, oklch(0.24 0.04 28 / .94), oklch(0.12 0.02 25 / .96))',
      }}
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id={titleId} className="font-bold tracking-[0.25em] text-christmas-gold uppercase">
          Règles du blackjack
        </h2>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Fermer les règles"
          className="rounded text-moon outline-none hover:text-white focus-visible:text-white focus-visible:outline-2 focus-visible:outline-christmas-gold"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      <p className="mb-2 border-l-2 border-christmas-gold bg-christmas-gold/15 px-2 py-1 font-bold text-christmas-gold">
        Pour miser : clique sur les jetons en bas à droite.
      </p>
      {/* le reste des règles (croupier sur 17, blackjack 3 contre 2) est écrit sur le tapis */}
      <ul className="list-disc space-y-1 pl-4 leading-snug">
        <li>Approche 21 sans dépasser, et bats le croupier.</li>
        <li>Figures : 10. As : 1 ou 11.</li>
        <li>
          <b>Tirer</b> : prendre une carte.
        </li>
        <li>
          <b>Rester</b> : garder sa main, le croupier joue.
        </li>
        <li>
          <b>Doubler</b> : mise ×2, une seule carte.
        </li>
      </ul>
    </section>
  )
}

/**
 * Texte qui s'écrit au fur et à mesure (quelques caractères par tick). Une fois la hauteur
 * maximale atteinte (className), il défile vers le haut pour garder la fin visible. Le texte
 * complet est donné tout de suite aux lecteurs d'écran, et affiché d'un coup si l'utilisateur
 * a demandé à réduire les animations.
 */
function RollingText({ text, className }: { text: string; className?: string }) {
  const [shown, setShown] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? text.length : 0,
  )
  const box = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (shown >= text.length) return
    const t = setTimeout(() => setShown((n) => n + rollStep(n)), TICK_MS)
    return () => clearTimeout(t)
  }, [shown, text.length])

  // on suit la dernière ligne écrite
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight
  }, [shown])

  return (
    <>
      <span className="sr-only">{text}</span>
      <span ref={box} aria-hidden="true" className={cn('block overflow-hidden', className)}>
        {text.slice(0, shown)}
        {shown < text.length && <span className="animate-pulse">▌</span>}
      </span>
    </>
  )
}

function handTotal(cards: PlayingCard[], hideSecond: boolean) {
  const visible = hideSecond ? cards.slice(0, 1) : cards
  const { total, soft } = handValue(visible)
  return soft && total < 21 ? `${total - 10}/${total}` : String(total)
}

function quip(g: Game, bank: number, banter: number) {
  if (g.phase === 'bet' && bank < MIN_BET) return 'Plus un sou ? Signe ici, en lettres de sang.'
  // le reste du temps, mise, partie ou résultat, le croupier continue sa conversation
  return BANTER[banter]
}

function verdict(outcome: Outcome, stake: number, payout: number) {
  const gain = `+${money(payout - stake)}`
  return {
    blackjack: `Blackjack ! ${gain}`,
    win: `Gagné ! ${gain}`,
    push: 'Égalité, mise rendue',
    lose: `Perdu, −${money(stake)}`,
    bust: `Brûlé ! −${money(stake)}`,
  }[outcome]
}

/**
 * Inscriptions dorées du tapis, dans la bande de l'arc dessiné sur l'image de la table
 * (coordonnées en pixels de table.webp, 1344×756). Une de chaque côté : le centre de l'arc est
 * sous nos cartes.
 */
function FeltLettering() {
  return (
    <svg
      viewBox="0 0 1344 756"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full font-mono font-black"
    >
      <path id="felt-arc" d="M380 528 Q672 590 964 528" fill="none" />
      <text fill="oklch(0.84 0.12 80 / .9)" fontSize="10.5" letterSpacing="1.2">
        <textPath href="#felt-arc" startOffset="23%" textAnchor="middle">
          LE BLACKJACK PAIE 3 CONTRE 2
        </textPath>
      </text>
      <text fill="oklch(0.84 0.12 80 / .9)" fontSize="10.5" letterSpacing="1.2">
        <textPath href="#felt-arc" startOffset="77%" textAnchor="middle">
          LE CROUPIER RESTE SUR 17
        </textPath>
      </text>
    </svg>
  )
}

const SUIT_SYMBOL = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' } as const
const SUIT_NAME = { spades: 'pique', hearts: 'cœur', diamonds: 'carreau', clubs: 'trèfle' } as const
const RANK_NAME: Record<string, string> = { A: 'As', J: 'Valet', Q: 'Dame', K: 'Roi' }

// Taille des cartes selon leur éloignement (en cqw, largeur de l'estrade).
const CARD_SIZE = {
  far: { w: 3.4, overlap: 1.6, tilt: 50 },
  near: { w: 4.4, overlap: 2.1, tilt: 40 },
}

function Hand({
  cards,
  hideSecond = false,
  size,
  total,
}: {
  cards: PlayingCard[]
  hideSecond?: boolean
  size: keyof typeof CARD_SIZE
  total: string | null
}) {
  const s = CARD_SIZE[size]
  return (
    <div className="relative flex flex-col items-center">
      {/* les cartes sont couchées sur le tapis : même inclinaison que la table */}
      <div
        role="group"
        aria-label={size === 'far' ? 'Main du croupier' : 'Ta main'}
        className="flex"
        style={{ transform: `perspective(900px) rotateX(${s.tilt}deg)` }}
      >
        {cards.map((c, i) => (
          <CardFace
            key={c.id}
            card={c}
            hidden={hideSecond && i === 1}
            style={{
              width: `calc(${s.w}cqw * var(--card-scale, 1))`,
              marginLeft: i ? `calc(-${s.overlap}cqw * var(--card-scale, 1))` : 0,
              fontSize: `calc(${s.w * 0.23}cqw * var(--card-scale, 1))`,
            }}
          />
        ))}
      </div>
      {total && (
        <p
          className="absolute top-1/2 left-full ml-[0.8cqw] -translate-y-1/2 rounded-full border-2 border-christmas-gold/80 bg-christmas-night/85 px-[0.7cqw] font-mono font-black whitespace-nowrap text-christmas-gold tabular-nums"
          style={{ fontSize: `clamp(11px, ${s.w * 0.24}cqw, 22px)` }}
        >
          {total}
        </p>
      )}
    </div>
  )
}

function CardFace({
  card,
  hidden,
  style,
}: {
  card: PlayingCard
  hidden: boolean
  style: CSSProperties
}) {
  const base =
    'relative aspect-[5/7] shrink-0 animate-in rounded-[0.12em] fade-in slide-in-from-top-12 zoom-in-90 duration-300 shadow-[0_0.15em_0.35em_oklch(0_0_0/0.55)]'
  if (hidden)
    return (
      <div
        aria-label="Carte cachée"
        className={cn(base, 'border border-black/40 bg-[oklch(0.97_0.01_80)] p-[0.12em]')}
        style={style}
      >
        <div
          className="size-full rounded-[0.08em] border-[0.06em] border-christmas-gold"
          style={{
            background:
              'repeating-linear-gradient(45deg, transparent 0 0.18em, oklch(0.82 0.14 80 / .35) 0.18em 0.24em), repeating-linear-gradient(-45deg, transparent 0 0.18em, oklch(0.82 0.14 80 / .35) 0.18em 0.24em), radial-gradient(circle at 50% 50%, oklch(0.45 0.18 25), oklch(0.28 0.12 25))',
          }}
        />
      </div>
    )
  const red = card.suit === 'hearts' || card.suit === 'diamonds'
  const face = ['J', 'Q', 'K'].includes(card.rank)
  const symbol = SUIT_SYMBOL[card.suit]
  return (
    <div
      aria-label={`${RANK_NAME[card.rank] ?? card.rank} de ${SUIT_NAME[card.suit]}`}
      className={cn(
        base,
        'border border-black/30 bg-[linear-gradient(160deg,oklch(0.99_0.005_90),oklch(0.93_0.015_80))] font-serif font-bold',
        red ? 'text-[oklch(0.5_0.2_27)]' : 'text-[oklch(0.18_0.02_260)]',
      )}
      style={style}
    >
      <span className="absolute top-[0.12em] left-[0.16em] flex flex-col items-center leading-[0.95]">
        {card.rank}
        <span className="text-[0.85em]">{symbol}</span>
      </span>
      <span className="absolute right-[0.16em] bottom-[0.12em] flex rotate-180 flex-col items-center leading-[0.95]">
        {card.rank}
        <span className="text-[0.85em]">{symbol}</span>
      </span>
      {face ? (
        <span className="absolute inset-x-[0.55em] inset-y-[0.7em] grid place-items-center rounded-[0.06em] border border-current/40 bg-[oklch(0.82_0.14_80/0.22)] text-[1.5em] leading-none">
          <span className="flex flex-col items-center">
            {card.rank}
            <span className="text-[0.7em]">{symbol}</span>
          </span>
        </span>
      ) : (
        <span className="absolute inset-0 grid place-items-center text-[2.3em] leading-none">
          {symbol}
        </span>
      )}
    </div>
  )
}

// Jetons. body et stripe servent aussi aux piles vues de biais ; light, edge et inner donnent le
// relief du jeton vu de dessus (rack de mise).
type ChipLook = {
  body: string
  light: string
  edge: string
  inner: string
  stripe: string
  text: string
}
const CHIP_COLOR: Record<ChipValue, ChipLook> = {
  500: {
    body: 'oklch(0.27 0.06 305)',
    light: 'oklch(0.42 0.09 305)',
    edge: 'oklch(0.17 0.04 305)',
    inner: 'oklch(0.22 0.05 305)',
    stripe: 'oklch(0.84 0.14 82)',
    text: 'oklch(0.86 0.13 85)',
  },
  100: {
    body: 'oklch(0.74 0.15 72)',
    light: 'oklch(0.88 0.12 88)',
    edge: 'oklch(0.5 0.12 58)',
    inner: 'oklch(0.8 0.14 80)',
    stripe: 'oklch(0.24 0.04 290)',
    text: 'oklch(0.24 0.04 290)',
  },
  25: {
    body: 'oklch(0.5 0.2 27)',
    light: 'oklch(0.64 0.21 30)',
    edge: 'oklch(0.32 0.13 27)',
    inner: 'oklch(0.45 0.19 27)',
    stripe: 'oklch(0.96 0.02 85)',
    text: 'oklch(0.97 0.02 85)',
  },
  5: {
    body: 'oklch(0.92 0.03 85)',
    light: 'oklch(0.99 0.01 90)',
    edge: 'oklch(0.7 0.05 70)',
    inner: 'oklch(0.95 0.02 85)',
    stripe: 'oklch(0.5 0.2 27)',
    text: 'oklch(0.42 0.17 27)',
  },
}

// Angles des 8 inserts du pourtour, en degrés depuis le haut, dans le sens horaire.
const INSERTS = Array.from({ length: 8 }, (_, i) => i * 45 + 22.5)

/**
 * Face d'un jeton, dans un carré 100×100 (cercle de rayon 47 centré en 50,50) : inserts sur le
 * pourtour, anneau imprimé, valeur au centre et reflet. Sert au jeton vu de dessus (rack) et,
 * aplatie, au dessus des piles posées sur la table.
 */
function ChipFaceArt({ value }: { value: ChipValue }) {
  const c = CHIP_COLOR[value]
  const id = useId()
  return (
    <g>
      <defs>
        <radialGradient id={`${id}b`} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor={c.light} />
          <stop offset="0.65" stopColor={c.body} />
          <stop offset="1" stopColor={c.edge} />
        </radialGradient>
        <radialGradient id={`${id}s`} cx="32%" cy="24%" r="50%">
          <stop offset="0" stopColor="white" stopOpacity="0.55" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="47" fill={`url(#${id}b)`} stroke={c.edge} strokeWidth="1.5" />
      {INSERTS.map((a) => (
        <rect
          key={a}
          x="44.5"
          y="3.5"
          width="11"
          height="14"
          rx="2"
          fill={c.stripe}
          transform={`rotate(${a} 50 50)`}
        />
      ))}
      <circle
        cx="50"
        cy="50"
        r="32"
        fill="none"
        stroke={c.stripe}
        strokeWidth="2.2"
        strokeDasharray="5 3.4"
      />
      <circle cx="50" cy="50" r="27.5" fill={c.inner} stroke={c.stripe} strokeWidth="1.4" />
      <text
        x="50"
        y="51"
        textAnchor="middle"
        dominantBaseline="central"
        fill={c.text}
        fontSize={value >= 100 ? 21 : 27}
        fontWeight="900"
        style={{ fontFamily: 'var(--font-display)' }}
      >
        {value}
      </text>
      <circle cx="50" cy="50" r="47" fill={`url(#${id}s)`} />
    </g>
  )
}

/** Jeton vu de dessus (rack de mise), avec sa tranche visible dessous. */
function Chip({ value, className }: { value: ChipValue; className?: string }) {
  const c = CHIP_COLOR[value]
  return (
    <svg viewBox="0 0 100 106" aria-hidden="true" className={className}>
      <circle cx="50" cy="55" r="47" fill={c.edge} />
      {/* les inserts vus sur la tranche : seuls ceux du bas dépassent sous la face */}
      {INSERTS.map((a) => (
        <rect
          key={a}
          x="44.5"
          y="8"
          width="11"
          height="14"
          fill={c.stripe}
          opacity="0.8"
          transform={`rotate(${a} 50 55)`}
        />
      ))}
      <ChipFaceArt value={value} />
    </svg>
  )
}

/** Le rack de mise, en bas à droite : un clic sur un jeton l'ajoute à la mise. */
function ChipRack({
  bank,
  bet,
  onAdd,
  onClear,
}: {
  bank: number
  bet: number
  onAdd: (v: ChipValue) => void
  onClear: () => void
}) {
  return (
    <div className="absolute inset-x-0 bottom-3 z-40 flex animate-rise justify-center sm:inset-x-auto sm:right-5 sm:bottom-5">
      <div
        className="rounded-2xl border border-christmas-gold/45 p-2 pt-1.5 shadow-[0_18px_40px_-8px_oklch(0_0_0/0.9),inset_0_1px_0_oklch(1_0_0/0.14)]"
        style={{
          background:
            'linear-gradient(180deg, oklch(0.24 0.04 28 / .94), oklch(0.12 0.02 25 / .96))',
        }}
      >
        <div className="mb-1.5 flex items-center justify-between gap-3 px-1 font-mono text-[10px] font-bold text-christmas-gold/85 uppercase sm:text-xs">
          <span className="tracking-[0.25em]">Miser</span>
          <button
            type="button"
            onClick={onClear}
            disabled={!bet}
            className="text-moon underline-offset-2 outline-none hover:text-white hover:underline focus-visible:text-white focus-visible:underline disabled:pointer-events-none disabled:opacity-30"
          >
            Effacer
          </button>
        </div>
        <div
          className="flex gap-1 rounded-xl p-1.5 sm:gap-2 sm:p-2"
          style={{
            background:
              'radial-gradient(120% 140% at 50% 0%, oklch(0.4 0.14 25), oklch(0.26 0.1 25))',
            boxShadow: 'inset 0 3px 8px oklch(0 0 0 / .7), inset 0 -1px 0 oklch(1 0 0 / .08)',
          }}
        >
          {[...CHIP_VALUES].reverse().map((v) => (
            <button
              key={v}
              type="button"
              disabled={bet + v > bank}
              onClick={() => onAdd(v)}
              aria-label={`Miser ${v} $ de plus`}
              className="rounded-full transition duration-200 ease-(--ease-back-out) outline-none hover:-translate-y-1.5 hover:drop-shadow-[0_8px_10px_oklch(0.7_0.2_45/0.45)] focus-visible:-translate-y-1.5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-christmas-gold active:translate-y-0 active:scale-95 disabled:pointer-events-none disabled:opacity-35 disabled:grayscale"
            >
              <Chip
                value={v}
                className="block size-12 drop-shadow-[0_4px_4px_oklch(0_0_0/0.6)] sm:size-16"
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

const SQUASH = 0.42 // aplatissement d'un jeton vu de biais (hauteur / largeur de l'ellipse)
const THICK = 7 // épaisseur d'un jeton, en unités du viewBox (largeur 100)

/**
 * Une pile vue de biais, en SVG, avec le même dessin que les jetons du rack : chaque jeton montre
 * sa tranche (avec les inserts qui passent devant), celui du dessus montre sa face, aplatie.
 * `chips` va du bas vers le haut ; `width` est en cqw (largeur de l'estrade).
 */
function ChipPile({ chips, width }: { chips: ChipValue[]; width: number }) {
  const id = useId()
  const ry = 47 * SQUASH
  const n = chips.length
  const topY = ry + 2 // centre de la face du jeton du dessus
  return (
    <svg
      viewBox={`0 0 100 ${2 * ry + THICK * n + 4}`}
      aria-hidden="true"
      className="block overflow-visible drop-shadow-[0_0.3cqw_0.3cqw_oklch(0_0_0/0.6)]"
      style={{ width: `${width}cqw` }}
    >
      <defs>
        {[...new Set(chips)].map((v) => {
          const c = CHIP_COLOR[v]
          return (
            <linearGradient key={v} id={`${id}${v}`} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor={c.edge} />
              <stop offset="0.35" stopColor={c.light} />
              <stop offset="0.6" stopColor={c.body} />
              <stop offset="1" stopColor={c.edge} />
            </linearGradient>
          )
        })}
      </defs>
      {chips.map((v, i) => {
        const cy = topY + THICK * (n - 1 - i)
        return (
          <g key={i}>
            {/* la tranche : la moitié avant de l'ellipse, épaissie */}
            <path
              d={`M3 ${cy} A47 ${ry} 0 0 0 97 ${cy} V${cy + THICK} A47 ${ry} 0 0 1 3 ${cy + THICK} Z`}
              fill={`url(#${id}${v})`}
              stroke="oklch(0 0 0 / .35)"
              strokeWidth="0.6"
            />
            {INSERTS.map((a) => {
              const rad = ((a - 90) * Math.PI) / 180
              const front = Math.sin(rad) // > 0 : l'insert est sur la moitié avant
              if (front <= 0.05) return null
              const w = 11 * front
              return (
                <rect
                  key={a}
                  x={50 + 47 * Math.cos(rad) - w / 2}
                  y={cy + ry * front}
                  width={w}
                  height={THICK}
                  fill={CHIP_COLOR[v].stripe}
                  opacity="0.9"
                />
              )
            })}
          </g>
        )
      })}
      <g transform={`translate(0 ${topY - 50 * SQUASH}) scale(1 ${SQUASH})`}>
        <ChipFaceArt value={chips[n - 1]} />
      </g>
    </svg>
  )
}

const MAX_PILE = 20 // jetons par pile, au-delà la pile ne grandit plus

/** Nos piles, une par valeur : leur hauteur suit le solde. */
function BankStacks({ amount }: { amount: number }) {
  const stacks = chipStacks(amount)
  return (
    <div aria-hidden="true" className="flex items-end gap-[0.5cqw]">
      {CHIP_VALUES.filter((v) => stacks[v] > 0).map((v) => (
        <ChipPile key={v} chips={Array(Math.min(stacks[v], MAX_PILE)).fill(v)} width={3.8} />
      ))}
    </div>
  )
}

/** La mise dans le cercle du tapis : une pile mélangée, gros jetons en dessous. */
function BetStack({ amount }: { amount: number }) {
  const stacks = chipStacks(amount)
  const chips = CHIP_VALUES.flatMap((v) => Array<ChipValue>(stacks[v]).fill(v)).slice(0, 12)
  return chips.length > 0 ? <ChipPile chips={chips} width={3.2} /> : null
}
