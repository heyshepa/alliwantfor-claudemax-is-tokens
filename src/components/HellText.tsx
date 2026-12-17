// Applique les textes du mode enfer (src/lib/hellText.ts) à tout ce qui est affiché : textes,
// placeholders, titres et libellés d'accessibilité, y compris ce qui apparaît ensuite (pages,
// toasts, réponses de l'API). Tout est remis à l'identique quand on revient à « Santa ».
// Une zone marquée data-no-hell (énigmes, envies, saisies) n'est jamais modifiée.
import { useEffect } from 'react'
import { useHellMode } from '@/lib/hellMode'
import { toHell } from '@/lib/hellText'

const ATTRS = ['placeholder', 'title', 'aria-label'] as const
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'NOSCRIPT'])

/** Texte d'origine et texte posé par nous, par nœud et par attribut. */
type Pair = { orig: string; ours: string }
const texts = new WeakMap<Text, Pair>()
const attrs = new WeakMap<Element, Map<string, Pair>>()

const skipped = (el: Element | null) =>
  !el || SKIP.has(el.tagName) || !!el.closest('[data-no-hell]')

function convertText(node: Text) {
  if (skipped(node.parentElement)) return
  const known = texts.get(node)
  if (known && node.data === known.ours) return
  const orig = node.data
  const ours = toHell(orig)
  texts.set(node, { orig, ours })
  if (ours !== orig) node.data = ours
}

function convertAttrs(el: Element) {
  if (skipped(el)) return
  for (const a of ATTRS) {
    const v = el.getAttribute(a)
    if (v == null) continue
    let m = attrs.get(el)
    const known = m?.get(a)
    if (known && v === known.ours) continue
    const ours = toHell(v)
    if (!m) attrs.set(el, (m = new Map()))
    m.set(a, { orig: v, ours })
    if (ours !== v) el.setAttribute(a, ours)
  }
}

function convertTree(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) return convertText(root as Text)
  if (root.nodeType !== Node.ELEMENT_NODE) return
  convertAttrs(root as Element)
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) convertText(n as Text)
    else convertAttrs(n as Element)
  }
}

function restoreTree(root: Node) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  for (let n: Node | null = root; n; n = walker.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) {
      const t = n as Text
      const known = texts.get(t)
      if (known && t.data === known.ours) t.data = known.orig
      texts.delete(t)
    } else if (n.nodeType === Node.ELEMENT_NODE) {
      const el = n as Element
      attrs.get(el)?.forEach((p, a) => {
        if (el.getAttribute(a) === p.ours) el.setAttribute(a, p.orig)
      })
      attrs.delete(el)
    }
  }
}

export function HellText() {
  const hell = useHellMode()
  useEffect(() => {
    if (!hell) return
    const title = document.title
    document.title = toHell(title)
    convertTree(document.body)
    const obs = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'characterData') convertText(m.target as Text)
        else if (m.type === 'attributes') convertAttrs(m.target as Element)
        else m.addedNodes.forEach(convertTree)
      }
    })
    obs.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...ATTRS],
    })
    return () => {
      obs.disconnect()
      document.title = title
      restoreTree(document.body)
    }
  }, [hell])
  return null
}
