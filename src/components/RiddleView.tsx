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
        <p className="font-display text-xl leading-snug font-medium whitespace-pre-line sm:text-2xl">
          {pub.question}
        </p>
      )
    case 'lettres_givrees':
      return (
        <div>
          <div className="flex flex-wrap gap-1">
            {(pub.letters ?? '').split(' ').map((l, i) => (
              <span
                key={i}
                className="grid size-10 animate-pop place-items-center border-2 border-christmas-night bg-white font-mono text-xl font-black text-ink shadow-[3px_3px_0_var(--color-christmas-gold)]"
                style={{ animationDelay: `${i * 40}ms` }}
              >
                {l}
              </span>
            ))}
          </div>
          <p className="mt-2 text-sm text-ink-soft">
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
          {pub.clue && <p className="mt-2 text-ink-soft">{pub.clue}</p>}
        </div>
      )
    case 'coffre_a_jouets':
      return (
        <ol className="grid gap-1">
          {(pub.clues ?? []).map((c, i) => (
            <li key={i} className="flex gap-2 border border-ink/30 bg-ink/4 px-2 py-1">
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
      <p className="border-2 border-christmas-night bg-christmas-gold/25 px-2 py-2 font-mono text-xl tracking-[0.18em] break-words text-ink">
        {pub.cipher}
      </p>
      <p className="mt-2 text-ink-soft">{pub.clue}</p>
      <details className="group mt-2 border-2 border-ink/30 px-2 py-1">
        <summary className="text-sm font-semibold text-christmas-red">Décodeur</summary>
        <div className="mt-2 grid gap-2">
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
