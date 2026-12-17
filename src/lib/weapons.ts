// Armurerie anti-lapins de Pâques : 12 armes de base × 17 effets = 204 armes.
// Une arme de base dit comment on tire (balle, plombs, rafale, explosion, flamme, rayon) ;
// un effet la modifie (dégâts, cadence, taille, effet sur le lapin, couleur). Tout est en 2D,
// dessiné sur un canvas par Bunny.tsx.

export type Kind = 'hitscan' | 'explode' | 'stream' | 'beam'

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
    id: 'revolver',
    name: 'Revolver',
    g: 'm',
    kind: 'hitscan',
    dmg: 70,
    rate: 550,
    radius: 18,
    knock: 600,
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
    id: 'minigun',
    name: 'Minigun',
    g: 'm',
    kind: 'hitscan',
    dmg: 9,
    rate: 40,
    radius: 15,
    spread: 28,
    auto: true,
    knock: 140,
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
    kind: 'hitscan',
    dmg: 95,
    rate: 700,
    radius: 13,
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
  { id: 'noel', m: 'de Noël', f: 'de Noël', dmgX: 1.1, color: 'rgb(255,77,90)' },
  { id: 'givre', m: 'givré', f: 'givrée', effect: 'freeze', color: 'rgb(160,228,255)' },
  { id: 'feu', m: 'enflammé', f: 'enflammée', effect: 'burn', color: 'rgb(255,140,30)' },
  { id: 'explosif', m: 'explosif', f: 'explosive', blastAdd: 70, color: 'rgb(255,180,70)' },
  { id: 'dore', m: 'doré', f: 'dorée', dmgX: 1.5, color: 'rgb(255,215,0)' },
  { id: 'toxique', m: 'toxique', f: 'toxique', effect: 'poison', color: 'rgb(140,255,77)' },
  { id: 'elec', m: 'électrique', f: 'électrique', effect: 'chain', color: 'rgb(127,212,255)' },
  { id: 'boucher', m: 'de boucher', f: 'de boucher', gore: 3, dmgX: 1.1, color: 'rgb(193,18,31)' },
  { id: 'sanglant', m: 'sanglant', f: 'sanglante', gore: 2, color: 'rgb(150,10,20)' },
  {
    id: 'confettis',
    m: 'à confettis',
    f: 'à confettis',
    dmgX: 0.8,
    effect: 'confetti',
    color: 'rgb(255,122,217)',
  },
  {
    id: 'arcenciel',
    m: 'arc-en-ciel',
    f: 'arc-en-ciel',
    effect: 'rainbow',
    color: 'rgb(255,255,255)',
  },
  { id: 'xxl', m: 'XXL', f: 'XXL', sizeX: 1.6, dmgX: 1.2, rateX: 1.3, color: 'rgb(255,255,255)' },
  { id: 'turbo', m: 'turbo', f: 'turbo', rateX: 0.5, dmgX: 0.85, color: 'rgb(94,255,200)' },
  { id: 'magnetique', m: 'magnétique', f: 'magnétique', knockX: 3, color: 'rgb(200,160,255)' },
  {
    id: 'nucleaire',
    m: 'nucléaire',
    f: 'nucléaire',
    blastAdd: 160,
    dmgX: 1.4,
    rateX: 1.8,
    gore: 2,
    color: 'rgb(200,255,60)',
  },
  { id: 'silencieux', m: 'silencieux', f: 'silencieuse', silent: true, color: 'rgb(180,180,190)' },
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

export const WEAPONS: Weapon[] = BASES.flatMap((b) => ELEMENTS.map((e) => make(b, e)))
