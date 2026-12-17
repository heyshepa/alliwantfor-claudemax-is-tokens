// Tirage au sort des pères Noël — 100 % côté serveur.
// Contraintes : personne ne s'offre à soi-même, chaque membre n'est le père Noël
// que d'une seule personne, chaque membre reçoit d'un seul père Noël, et les refus
// déclarés sont absolument respectés.
import crypto from 'node:crypto'

function shuffle(arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * @param {number[]} memberIds
 * @param {Set<string>} forbidden  clés "giver>receiver" interdites
 * @returns {Map<number, number>|null} giver -> receiver, ou null si impossible
 */
function computeDraw(memberIds, forbidden) {
  if (memberIds.length < 2) return null
  const allowed = new Map()
  for (const g of memberIds) {
    allowed.set(
      g,
      memberIds.filter((r) => r !== g && !forbidden.has(`${g}>${r}`)),
    )
  }
  // Givers les plus contraints d'abord, puis aléatoire parmi égalités
  const givers = shuffle(memberIds).sort((a, b) => allowed.get(a).length - allowed.get(b).length)
  const used = new Set()
  const result = new Map()
  let steps = 0

  function bt(i) {
    if (++steps > 200000) return false
    if (i === givers.length) return true
    const g = givers[i]
    for (const r of shuffle(allowed.get(g))) {
      if (used.has(r)) continue
      used.add(r)
      result.set(g, r)
      if (bt(i + 1)) return true
      used.delete(r)
      result.delete(g)
    }
    return false
  }
  return bt(0) ? result : null
}

/** Diagnostic anonyme pour l'administrateur : combien de pères Noël possibles pour chacun. */
function diagnose(memberIds, forbidden) {
  const possibleSantas = new Map()
  const possibleReceivers = new Map()
  for (const m of memberIds) {
    possibleSantas.set(m, memberIds.filter((g) => g !== m && !forbidden.has(`${g}>${m}`)).length)
    possibleReceivers.set(m, memberIds.filter((r) => r !== m && !forbidden.has(`${m}>${r}`)).length)
  }
  const feasible = !!computeDraw(memberIds, forbidden)
  return { possibleSantas, possibleReceivers, feasible }
}

/**
 * Membres que plus de la moitié des autres membres ont déclarés « personne que je déteste ».
 * Ils sont écartés du tirage (et reçoivent une fausse énigme).
 * @param {number[]} memberIds
 * @param {Set<string>} forbidden  clés "giver>receiver"
 * @returns {Set<number>}
 */
function detested(memberIds, forbidden) {
  const out = new Set()
  const others = memberIds.length - 1
  if (others < 2) return out
  for (const m of memberIds) {
    const votes = memberIds.filter((g) => g !== m && forbidden.has(`${g}>${m}`)).length
    if (votes / others > 0.5) out.add(m)
  }
  return out
}

export { computeDraw, diagnose, detested }
