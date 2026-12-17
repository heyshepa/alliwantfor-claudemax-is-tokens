// Compteur d'easter eggs (« chaussettes cachées ») : chaque clin d'œil trouvé est noté une fois.
// Gardé en localStorage : c'est une préférence d'affichage, pas une donnée métier.
import { useSyncExternalStore } from 'react'
import { trackStat } from '@/lib/stats'

export const EGGS = [
  {
    id: 'konami',
    name: 'Le code des rennes',
    hint: 'Un vieux code de jeu vidéo, avec les flèches.',
  },
  { id: 'hohoho', name: 'Le traîneau', hint: 'Le rire du père Noël, tapé au clavier.' },
  {
    id: 'cadeau',
    name: 'Le cadeau fugitif',
    hint: 'Attrape le cadeau qui se cache dans l’en-tête.',
  },
  {
    id: 'lance-noel',
    name: 'Père Noël tireur d’élite',
    hint: 'Envoie le Père Noël cinq fois de suite dans la cheminée.',
  },
  {
    id: 'lance-fouettard',
    name: 'Père Fouettard tireur d’élite',
    hint: 'Marque cinq points au lancer du Père Fouettard.',
  },
  {
    id: 'pole-nord',
    name: 'Le Pôle Nord secret',
    hint: 'Clique plusieurs fois sur l’étoile du logo.',
  },
  { id: 'radar', name: 'Le radar du traîneau', hint: 'La lune de l’accueil.' },
  { id: 'credits', name: 'Le générique', hint: 'Tout en bas de la page.' },
  { id: 'avent', name: 'Le calendrier de l’Avent', hint: 'Tape le nom de la période avant Noël.' },
  { id: 'voleur', name: 'Le voleur de page', hint: 'Une page qui n’existe pas.' },
  { id: 'espion', name: 'Le père Noël espion', hint: 'Trompe-toi d’énigme.' },
  {
    id: 'machine',
    name: 'La machine à deviner',
    hint: 'Sur ta famille, avant de résoudre l’énigme.',
  },
  { id: 'satan', name: 'Super Secret Satan', hint: 'Déplace les lettres du logo.' },
  { id: 'casino', name: 'Le casino des Enfers', hint: 'Un petit diable propose de se refaire.' },
  { id: 'lapin', name: 'Le lapin de Pâques', hint: 'Il se promène en bas de l’écran.' },
  { id: 'chasse', name: 'La chasse infernale', hint: 'Lance fort le lapin contre un bord.' },
  {
    id: 'arme-secrete',
    name: 'Une arme secrète',
    hint: 'Tape le nom d’un jeu vidéo pendant la chasse.',
  },
  { id: 'kaiju', name: 'Le roi des monstres', hint: 'Une arme secrète, encore plus grosse.' },
  { id: 'chien', name: 'Le chien nettoyeur', hint: 'Lance un os au lieu de passer la raclette.' },
  { id: 'stoppaques', name: 'Le code anti-lapins', hint: 'Un code façon GTA pour arrêter Pâques.' },
  { id: 'nicolas', name: 'Le faux saint Nicolas', hint: 'Inscris-toi avec le mauvais prénom.' },
  // objets de l'école qui tombent avec la neige (SchoolTrinkets)
  { id: 'objet-clope', name: 'La pause clope', hint: 'Ça sent le tabac entre les flocons.' },
  {
    id: 'objet-croissant',
    name: 'Le croissant du lundi',
    hint: 'Une viennoiserie se glisse dans la neige.',
  },
  { id: 'objet-cafe', name: 'Le café silencieux', hint: 'Une tasse fumante tombe du ciel.' },
  { id: 'objet-crepe', name: 'La crêpe à 1 euro', hint: 'Une crêpe passe de temps en temps.' },
] as const

export type EggId = (typeof EGGS)[number]['id']

const KEY = 'sss:oeufs'
const read = (): EggId[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}
let found = read()
const listeners = new Set<() => void>()

/** Note un easter egg comme trouvé ; annonce-le (événement « santa:egg ») la première fois. */
export function findEgg(id: EggId) {
  if (found.includes(id)) return
  found = [...found, id]
  localStorage.setItem(KEY, JSON.stringify(found))
  trackStat('egg_found')
  listeners.forEach((l) => l())
  window.dispatchEvent(new CustomEvent('santa:egg', { detail: id }))
}

export function useEggs() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => found,
  )
}
