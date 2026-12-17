// Les six photos de pères Noël de l'équipe (public/peres-noel), pour les clins d'œil du site.
// Les versions diaboliques sont dans hellMode.ts (DEVILS).
export const SANTAS = [1, 2, 3, 4, 5, 6].map((n) => `/peres-noel/pere-noel-${n}.png`)

/** Un élément au hasard d'une liste. */
export const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]

/** Numéro du jour dans l'année (1 à 366), pour varier un affichage d'un jour à l'autre. */
export function dayOfYear(d = new Date()) {
  return Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86_400_000)
}
