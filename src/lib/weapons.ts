// Armurerie anti-lapins de Pâques : 10 armes de base × 5 effets = 50 armes.
// Une arme de base dit comment on tire (balle, plombs, rafale, explosion, flamme, rayon) ;
// un effet la modifie (dégâts, cadence, taille, effet sur le lapin, couleur). Tout est en 2D,
// dessiné sur un canvas par Bunny.tsx.
// En plus : la Sainte Grenade, et des armes cachées inspirées de jeux vidéo, qu'on débloque en
// tapant le nom du jeu (n'importe où, ou dans la recherche de l'armurerie).

export type Kind = 'hitscan' | 'explode' | 'stream' | 'beam' | 'arrow'

export type Base = {
  id: string
  name: string
  /** genre du nom, pour accorder l'effet (« givré » / « givrée ») */
  g: 'm' | 'f'
  kind: Kind
  dmg: number
  /** ms entre deux tirs */
  rate: number
  /** rayon touché autour du point visé, px */
  radius: number
  pellets?: number
  /** dispersion des plombs, px */
  spread?: number
  /** rayon d'explosion, px */
  blast?: number
  /** ms avant l'explosion (vol du projectile) */
  delay?: number
  /** tir continu tant qu'on reste appuyé */
  auto?: boolean
  /** projectile en cloche (grenade) */
  arc?: boolean
  /** force de recul donnée au lapin touché, px/s */
  knock: number
}

/** comportement à part des armes spéciales */
export type Special =
  | 'holy'
  | 'bfg'
  | 'gravity'
  | 'portal'
  | 'raygun'
  | 'sheep'
  | 'respect'
  | 'pierre'
  | 'invoke'
  | 'kaiju'

export type Effect = 'freeze' | 'burn' | 'poison' | 'chain' | 'confetti' | 'rainbow' | null

export type Element = {
  id: string
  m: string
  f: string
  dmgX?: number
  rateX?: number
  sizeX?: number
  knockX?: number
  blastAdd?: number
  /** multiplicateur de sang et de morceaux */
  gore?: number
  effect?: Effect
  silent?: boolean
  color: string
}

export type Weapon = {
  id: string
  name: string
  base: Base
  el: Element
  kind: Kind
  dmg: number
  rate: number
  radius: number
  pellets: number
  spread: number
  blast: number
  delay: number
  auto: boolean
  knock: number
  gore: number
  effect: Effect
  color: string
  special?: Special
}

export const BASES: Base[] = [
  {
    id: 'pistolet',
    name: 'Pistolet',
    g: 'm',
    kind: 'hitscan',
    dmg: 34,
    rate: 260,
    radius: 16,
    knock: 350,
  },
  {
    id: 'pompe',
    name: 'Fusil à pompe',
    g: 'm',
    kind: 'hitscan',
    dmg: 16,
    rate: 750,
    radius: 14,
    pellets: 8,
    spread: 48,
    knock: 260,
  },
  {
    id: 'mitraillette',
    name: 'Mitraillette',
    g: 'f',
    kind: 'hitscan',
    dmg: 13,
    rate: 90,
    radius: 15,
    spread: 16,
    auto: true,
    knock: 160,
  },
  {
    id: 'sniper',
    name: 'Fusil de précision',
    g: 'm',
    kind: 'hitscan',
    dmg: 220,
    rate: 1100,
    radius: 12,
    knock: 1400,
  },
  {
    id: 'arbalete',
    name: 'Arbalète',
    g: 'f',
    kind: 'arrow',
    dmg: 95,
    rate: 700,
    radius: 30,
    delay: 120,
    knock: 900,
  },
  {
    id: 'roquettes',
    name: 'Lance-roquettes',
    g: 'm',
    kind: 'explode',
    dmg: 160,
    rate: 1000,
    radius: 0,
    blast: 150,
    delay: 260,
    knock: 1900,
  },
  {
    id: 'grenade',
    name: 'Grenade',
    g: 'f',
    kind: 'explode',
    dmg: 180,
    rate: 900,
    radius: 0,
    blast: 170,
    delay: 850,
    arc: true,
    knock: 2100,
  },
  {
    id: 'boules',
    name: 'Canon à boules de Noël',
    g: 'm',
    kind: 'explode',
    dmg: 80,
    rate: 420,
    radius: 0,
    blast: 90,
    delay: 160,
    knock: 1300,
  },
  {
    id: 'flammes',
    name: 'Lance-flammes',
    g: 'm',
    kind: 'stream',
    dmg: 5,
    rate: 45,
    radius: 70,
    auto: true,
    knock: 60,
  },
  {
    id: 'laser',
    name: 'Laser',
    g: 'm',
    kind: 'beam',
    dmg: 7,
    rate: 40,
    radius: 20,
    auto: true,
    knock: 90,
  },
]

export const ELEMENTS: Element[] = [
  { id: 'classique', m: '', f: '', color: 'rgb(255,214,140)' },
  { id: 'givre', m: 'givré', f: 'givrée', effect: 'freeze', color: 'rgb(160,228,255)' },
  { id: 'feu', m: 'enflammé', f: 'enflammée', effect: 'burn', color: 'rgb(255,140,30)' },
  { id: 'elec', m: 'électrique', f: 'électrique', effect: 'chain', color: 'rgb(127,212,255)' },
  { id: 'boucher', m: 'de boucher', f: 'de boucher', gore: 3, dmgX: 1.1, color: 'rgb(193,18,31)' },
]

function make(base: Base, el: Element): Weapon {
  const suffix = base.g === 'f' ? el.f : el.m
  const size = el.sizeX ?? 1
  const blast = (base.blast ?? 0) + (el.blastAdd ?? 0)
  return {
    id: `${base.id}-${el.id}`,
    name: suffix ? `${base.name} ${suffix}` : base.name,
    base,
    el,
    kind: base.kind === 'hitscan' && el.blastAdd ? 'explode' : base.kind,
    dmg: Math.round(base.dmg * (el.dmgX ?? 1)),
    rate: Math.round(base.rate * (el.rateX ?? 1)),
    radius: base.radius * size,
    pellets: base.pellets ?? 1,
    spread: (base.spread ?? 0) * size,
    blast: blast * size,
    delay: base.delay ?? (el.blastAdd ? 60 : 0),
    auto: !!base.auto,
    knock: base.knock * (el.knockX ?? 1),
    gore: el.gore ?? 1,
    effect: el.effect ?? null,
    color: el.color,
  }
}

/** Une seule version par arme, avec l'effet qui lui va naturellement (sans suffixe au nom). */
const NATURAL: Partial<Record<string, Element['id']>> = {
  pompe: 'boucher', // part en morceaux
  flammes: 'feu',
  laser: 'elec', // l'arc saute d'un lapin à l'autre
  grenade: 'givre',
}
export const WEAPONS: Weapon[] = BASES.map((b) => {
  const el = ELEMENTS.find((e) => e.id === NATURAL[b.id]) ?? ELEMENTS[0]
  return { ...make(b, el), name: b.name }
})

const PLAIN = ELEMENTS[0]
function special(base: Base, kind: Special, color: string): Weapon {
  return { ...make(base, { ...PLAIN, color }), id: base.id, special: kind }
}

/** Toujours disponible : on la lance, elle compte jusqu'à trois, puis le ciel s'ouvre. */
export const SAINTE_GRENADE = special(
  {
    id: 'sainte',
    name: 'Sainte Grenade',
    g: 'f',
    kind: 'explode',
    dmg: 420,
    rate: 2000,
    radius: 20,
    blast: 290,
    delay: 2600,
    arc: true,
    knock: 2600,
  },
  'holy',
  'rgb(255,214,90)',
)

/** Arme de la chasse : un père Noël diabolique tombe du ciel sur la cible (onde de choc). */
export const INVOCATION = special(
  {
    id: 'invocation',
    name: 'Invocation du père Noël',
    g: 'f',
    kind: 'explode',
    dmg: 380,
    rate: 1800,
    radius: 26,
    blast: 260,
    delay: 900,
    knock: 2600,
  },
  'invoke',
  'rgb(255,90,40)',
)

export type Secret = {
  game: string
  words: string[]
  hint: string
  weapons: Weapon[]
  /** ce qu'il faut taper, dans la ligne verrouillée (par défaut : le nom du jeu) */
  what?: string
}

/** Armes cachées : on tape le nom du jeu pour les débloquer. */
export const SECRETS: Secret[] = [
  {
    game: 'Doom',
    words: ['doom'],
    hint: 'Un marine seul contre les démons de Mars, en 1993.',
    weapons: [
      special(
        {
          id: 'bfg',
          name: 'BFG 9000',
          g: 'm',
          kind: 'explode',
          dmg: 320,
          rate: 1500,
          radius: 20,
          blast: 250,
          delay: 900,
          knock: 2200,
        },
        'bfg',
        'rgb(90,255,110)',
      ),
    ],
  },
  {
    game: 'Half-Life',
    words: ['halflife'],
    hint: 'Un physicien au pied-de-biche qui ne dit jamais un mot.',
    weapons: [
      special(
        {
          id: 'gravite',
          name: 'Pistolet anti-gravité',
          g: 'm',
          kind: 'hitscan',
          dmg: 15,
          rate: 450,
          radius: 40,
          knock: 4200,
        },
        'gravity',
        'rgb(255,160,40)',
      ),
    ],
  },
  {
    game: 'Portal',
    words: ['portal'],
    hint: 'On t’a promis un gâteau au bout des salles de test.',
    weapons: [
      special(
        {
          id: 'portails',
          name: 'Lanceur de portails',
          g: 'm',
          kind: 'hitscan',
          dmg: 0,
          rate: 500,
          radius: 26,
          knock: 0,
        },
        'portal',
        'rgb(90,170,255)',
      ),
    ],
  },
  {
    game: 'Call of Duty',
    words: ['callofduty'],
    hint: 'Une série de guerre où les zombies reviennent par vagues.',
    weapons: [
      special(
        {
          id: 'rayons',
          name: 'Pistolet à rayons',
          g: 'm',
          kind: 'explode',
          dmg: 130,
          rate: 330,
          radius: 14,
          blast: 80,
          delay: 140,
          knock: 1200,
        },
        'raygun',
        'rgb(120,255,80)',
      ),
    ],
  },
  {
    game: 'Worms',
    words: ['worms'],
    hint: 'Des vers de terre en guerre, chacun son tour.',
    weapons: [
      SAINTE_GRENADE,
      special(
        {
          id: 'mouton',
          name: 'Mouton explosif',
          g: 'm',
          kind: 'explode',
          dmg: 260,
          rate: 1600,
          radius: 16,
          blast: 220,
          delay: 1300,
          arc: true,
          knock: 2400,
        },
        'sheep',
        'rgb(245,245,240)',
      ),
    ],
  },
  {
    // Un kaïju original (pas le vrai Godzilla) : taper « godzilla ».
    game: 'Godzilla',
    words: ['godzilla'],
    hint: 'Le roi des monstres, sorti de la mer en 1954.',
    what: 'le nom du roi des monstres',
    weapons: [
      special(
        {
          id: 'kaiju',
          name: 'Kaïju des neiges',
          g: 'm',
          kind: 'explode',
          dmg: 400,
          rate: 11500,
          radius: 30,
          blast: 340,
          delay: 1200,
          knock: 3000,
        },
        'kaiju',
        'rgb(120,220,255)',
      ),
    ],
  },
  {
    // Code de la formation : taper « uha 4.0 » (ou « uha40 »).
    game: 'UHA 4.0',
    words: ['uha40'],
    hint: 'La formation de l’Université de Haute-Alsace où ce site est né.',
    what: 'le nom de la formation',
    weapons: [
      // À chaque lancer, « Il est où le respect ? » s'affiche au-dessus de la cible.
      special(
        {
          id: 'lance-respect',
          name: 'Lance-Respect',
          g: 'm',
          kind: 'explode',
          dmg: 320,
          rate: 1100,
          radius: 18,
          blast: 360,
          delay: 700,
          arc: true,
          knock: 2800,
        },
        'respect',
        'rgb(255,200,60)',
      ),
      // Lance-Pierre : on lance Pierre lui-même, qui tourne sur lui-même en vol
      special(
        {
          id: 'lance-pierre',
          name: 'Lance-Pierre',
          g: 'm',
          kind: 'explode',
          dmg: 210,
          rate: 1300,
          radius: 22,
          blast: 180,
          delay: 950,
          arc: true,
          knock: 2100,
        },
        'pierre',
        'rgb(230,120,70)',
      ),
    ],
  },
]

/** « Half-Life 2 », « call of duty » → « halflife2 », « callofduty » */
export const squash = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]/g, '')
