// Chasse infernale : au calme, un seul lapin de Pâques se promène sur le site. Le jour où on en
// tue un, le site passe en mode enfer et disparaît : il ne reste que les lapins, de plus en plus
// nombreux, et l'armurerie. Seul le code STOPPAQUES (puis la raclette) rend le site.
// Préférence d'affichage, gardée d'une visite à l'autre : on ne sort pas de la chasse en
// rechargeant la page.
import { useSyncExternalStore } from 'react'

const KEY = 'sss:chasse'
const listeners = new Set<() => void>()

function apply(on: boolean) {
  if (on) document.documentElement.dataset.chasse = '1'
  else delete document.documentElement.dataset.chasse
}

let current = typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1'
if (typeof document !== 'undefined') apply(current)

export function isHunting() {
  return current
}

export function setHunt(on: boolean) {
  if (on === current) return
  current = on
  if (on) localStorage.setItem(KEY, '1')
  else localStorage.removeItem(KEY)
  apply(on)
  listeners.forEach((l) => l())
}

export function useHunt() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
}
