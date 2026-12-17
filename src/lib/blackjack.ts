// Règles du blackjack du casino des Enfers (/casino), sans JSX.
// Sabot de 6 jeux, le croupier tire jusqu'à 16 et reste sur tous les 17, blackjack payé 3 contre 2,
// on peut doubler sur les deux premières cartes. Pas de split ni d'assurance.
// Tout reste côté client : c'est un mini-jeu sans enjeu, pas une donnée du tirage.

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs'
export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K'
export type PlayingCard = { id: number; rank: Rank; suit: Suit }
export type Outcome = 'blackjack' | 'win' | 'push' | 'lose' | 'bust'

export const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs']
export const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
export const STARTING_BANK = 5000
const DECKS = 6
/** En dessous de ce nombre de cartes, on remélange avant la main suivante (carte de coupe). */
export const RESHUFFLE_AT = 78

/** Sabot mélangé (Fisher-Yates). On tire par la fin du tableau. */
export function newShoe(): PlayingCard[] {
  const shoe: PlayingCard[] = []
  for (let d = 0; d < DECKS; d++)
    for (const suit of SUITS) for (const rank of RANKS) shoe.push({ id: shoe.length, rank, suit })
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shoe[i], shoe[j]] = [shoe[j], shoe[i]]
  }
  return shoe
}

/** Total de la main : un as compte 11 tant que la main ne dépasse pas 21, sinon 1. */
export function handValue(cards: PlayingCard[]): { total: number; soft: boolean } {
  let total = 0
  let aces = 0
  for (const c of cards) {
    if (c.rank === 'A') {
      aces++
      total += 11
    } else total += ['J', 'Q', 'K'].includes(c.rank) ? 10 : Number(c.rank)
  }
  while (total > 21 && aces > 0) {
    total -= 10
    aces--
  }
  return { total, soft: aces > 0 }
}

export const isBlackjack = (cards: PlayingCard[]) =>
  cards.length === 2 && handValue(cards).total === 21

export const dealerMustHit = (cards: PlayingCard[]) => handValue(cards).total < 17

/**
 * Résultat de la main et somme rendue au joueur (mise comprise, déjà retirée du solde).
 * Le 3 contre 2 est arrondi à l'inférieur : au casino des Enfers, la maison arrondit pour elle.
 */
export function settle(
  player: PlayingCard[],
  dealer: PlayingCard[],
  bet: number,
): { outcome: Outcome; payout: number } {
  const p = handValue(player).total
  const d = handValue(dealer).total
  const pBJ = isBlackjack(player)
  const dBJ = isBlackjack(dealer)
  if (pBJ && dBJ) return { outcome: 'push', payout: bet }
  if (pBJ) return { outcome: 'blackjack', payout: Math.floor(bet * 2.5) }
  if (dBJ) return { outcome: 'lose', payout: 0 }
  if (p > 21) return { outcome: 'bust', payout: 0 }
  if (d > 21 || p > d) return { outcome: 'win', payout: bet * 2 }
  if (p === d) return { outcome: 'push', payout: bet }
  return { outcome: 'lose', payout: 0 }
}

export const CHIP_VALUES = [500, 100, 25, 5] as const
export type ChipValue = (typeof CHIP_VALUES)[number]

/**
 * Répartit un solde en piles de jetons pour l'affichage. On commence par les plus gros jetons,
 * puis on « fait la monnaie » tant qu'une pile plus petite est presque vide : sans ça, 1000 $
 * donneraient deux jetons de 500 seulement, et les piles ne bougeraient presque pas.
 */
export function chipStacks(amount: number): Record<ChipValue, number> {
  const stacks = { 500: 0, 100: 0, 25: 0, 5: 0 } as Record<ChipValue, number>
  let rest = Math.max(0, Math.floor(amount / 5) * 5)
  for (const v of CHIP_VALUES) {
    stacks[v] = Math.floor(rest / v)
    rest -= stacks[v] * v
  }
  for (let changed = true; changed;) {
    changed = false
    for (let i = 0; i < CHIP_VALUES.length - 1; i++) {
      const big = CHIP_VALUES[i]
      const small = CHIP_VALUES[i + 1]
      if (stacks[small] < 4 && stacks[big] > 0) {
        stacks[big]--
        stacks[small] += big / small
        changed = true
      }
    }
  }
  return stacks
}
