import { useEffect, useState } from 'react'
import { DEVILS } from '@/lib/hellMode'
import { SANTAS, pick } from '@/lib/peresNoel'
import { findEgg } from '@/lib/eggs'
import { cn } from '@/lib/utils'

const LINES = [
  'Mauvaise réponse… je vois tout.',
  'Raté. Je note ça dans mon carnet.',
  'Même les rennes avaient trouvé.',
  'Hmm. Tu veux un indice ? Non.',
  'Je reste là, je ne regarde pas. Si.',
]
const EVIL_LINES = [
  'Trois erreurs. Tu commences à m’énerver.',
  'Encore raté. Ton cadeau rapetisse.',
  'Je t’observe depuis la cheminée.',
]

type Peek = { id: number; src: string; text: string; side: 'left' | 'right' | 'bottom' }

/**
 * Un père Noël surgit du bord de l'écran quand on se trompe d'énigme, secoue la tête et repart.
 * À partir de la troisième erreur, c'est sa version diabolique. Événement : « santa:spy ».
 */
export function SantaSpy() {
  const [peek, setPeek] = useState<Peek | null>(null)
  useEffect(() => {
    const on = (e: Event) => {
      findEgg('espion')
      const evil = !!(e as CustomEvent<{ evil?: boolean }>).detail?.evil
      setPeek({
        id: Date.now(),
        src: pick(evil ? DEVILS : SANTAS),
        text: pick(evil ? EVIL_LINES : LINES),
        side: pick(['left', 'right', 'bottom'] as const),
      })
    }
    window.addEventListener('santa:spy', on)
    return () => window.removeEventListener('santa:spy', on)
  }, [])
  useEffect(() => {
    if (!peek) return
    const t = setTimeout(() => setPeek(null), 3000)
    return () => clearTimeout(t)
  }, [peek])
  if (!peek) return null
  return (
    <div
      key={peek.id}
      aria-live="polite"
      className={cn(
        'pointer-events-none fixed z-[75] flex items-center gap-2',
        peek.side === 'left' && 'top-1/3 left-0 animate-peek-left flex-row',
        peek.side === 'right' && 'top-1/3 right-0 animate-peek-right flex-row-reverse',
        peek.side === 'bottom' && 'bottom-0 left-1/2 -ml-16 animate-peek-up flex-col-reverse',
      )}
    >
      <img
        src={peek.src}
        alt=""
        className="size-28 animate-head-shake rounded-full border-4 border-christmas-gold object-cover shadow-[0_8px_30px_rgb(0_0_0/0.5)] sm:size-36"
      />
      <p className="max-w-52 border-2 border-christmas-night bg-christmas-snow px-3 py-2 font-mono text-sm font-bold text-christmas-night shadow-[3px_3px_0_var(--color-christmas-gold)]">
        {peek.text}
      </p>
    </div>
  )
}
