// Mode enfer (« Super Secret Satan ») : on l'active en remettant les lettres de « Santa »
// dans l'ordre « Satan » dans le logo. Il reste actif d'une visite à l'autre, jusqu'à ce qu'on
// remette « Santa ». Le site entier change de palette via l'attribut data-mode sur <html>.
import { useSyncExternalStore } from 'react'

const KEY = 'sss:enfer'
const listeners = new Set<() => void>()

function apply(on: boolean) {
  document.documentElement.dataset.mode = on ? 'enfer' : 'noel'
}

let current = typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1'
if (typeof document !== 'undefined') apply(current)

export function setHellMode(on: boolean) {
  if (on === current) return
  current = on
  localStorage.setItem(KEY, on ? '1' : '0')
  apply(on)
  listeners.forEach((l) => l())
}

export function useHellMode() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
}

/** Les pères Noël de l'équipe, version diabolique (public/peres-noel/enfer). */
export const DEVILS = [1, 2, 3, 4, 5, 6].map((n) => `/peres-noel/enfer/diable-${n}.webp`)
