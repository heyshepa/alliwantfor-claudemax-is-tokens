// Affichage de la partie publique d'une énigme (aperçu pour l'auteur, page de résolution).
import { useState } from 'react'
import type { RiddlePublic, RiddleType } from '@/lib/api'

export function caesar(text: string, shift: number) {
  return text.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97
    return String.fromCharCode(((((c.charCodeAt(0) - base + shift) % 26) + 26) % 26) + base)
  })
}

// data-no-hell : le mode enfer ne doit jamais réécrire le texte d'une énigme.
export function RiddleView(props: { type: RiddleType; pub: RiddlePublic }) {
  return (
    <div data-no-hell>
      <RiddleBody {...props} />
    </div>
  )
}

function RiddleBody({ type, pub }: { type: RiddleType; pub: RiddlePublic }) {
  switch (type) {
    case 'coin_du_feu':
    case 'quiz_traineau':
      return (
        <p className="font-display text-2xl leading-snug font-medium whitespace-pre-line sm:text-[1.75rem]">
          {pub.question}
        </p>
      )
    case 'lettres_givrees':
      return (
        <div>
          <div className="flex flex-wrap gap-2">
            {(pub.letters ?? '').split(' ').map((l, i) => (
              <span
                key={i}
                className="grid size-12 animate-pop place-items-center rounded-xl font-display text-2xl font-bold text-ink shadow-[inset_0_1px_0_oklch(1_0_0),inset_0_-2px_0_oklch(0.6_0.04_240/0.25),0_6px_14px_-6px_oklch(0.24_0.05_260/0.45)] [background:linear-gradient(in_oklch_180deg,oklch(0.97_0.02_230),oklch(0.89_0.04_230))]"
                style={{ animationDelay: `${i * 40}ms` }}
              >
                {l}
              </span>
            ))}
          </div>
          <p className="mt-3 text-ink-soft">
            {pub.length} lettres{pub.clue ? ` · ${pub.clue}` : ''}
          </p>
        </div>
      )
    case 'parchemin_chiffre':
      return <Parchment pub={pub} />
    case 'rebus_flocons':
      return (
        <div>
          <p className="text-5xl leading-tight tracking-wide sm:text-6xl">{pub.rebus}</p>
          {pub.clue && <p className="mt-3 text-ink-soft">{pub.clue}</p>}
        </div>
      )
    case 'coffre_a_jouets':
      return (
        <ol className="grid gap-2.5">
          {(pub.clues ?? []).map((c, i) => (
            <li key={i} className="flex gap-3 rounded-2xl bg-ink/4 px-4 py-3">
              <span className="font-display text-xl font-bold text-christmas-red tabular-nums">
                {i + 1}
              </span>
              <span className="pt-0.5">{c}</span>
            </li>
          ))}
        </ol>
      )
  }
}

function Parchment({ pub }: { pub: RiddlePublic }) {
  const [shift, setShift] = useState(0)
  return (
    <div>
      <p className="rounded-2xl bg-[linear-gradient(in_oklch_180deg,oklch(0.93_0.04_80),oklch(0.88_0.05_75))] px-5 py-4 font-mono text-xl tracking-[0.18em] break-words text-ink shadow-[inset_0_1px_0_oklch(1_0_0/0.6)]">
        {pub.cipher}
      </p>
      <p className="mt-3 text-ink-soft">{pub.clue}</p>
      <details className="group mt-4 rounded-2xl border border-ink/10 px-4 py-3">
        <summary className="text-sm font-semibold text-christmas-red">
          Ouvrir le décodeur du lutin
        </summary>
        <div className="mt-4 grid gap-3">
          <label className="flex items-center gap-4 text-sm font-medium">
            Recule de
            <input
              type="range"
              min={0}
              max={25}
              value={shift}
              onChange={(e) => setShift(Number(e.target.value))}
              className="flex-1"
              aria-label="Décalage"
            />
            <b className="w-6 text-right font-display text-lg tabular-nums">{shift}</b>
          </label>
          <p className="font-mono text-lg tracking-[0.18em] break-words">
            {caesar(pub.cipher ?? '', -shift)}
          </p>
        </div>
      </details>
    </div>
  )
}
