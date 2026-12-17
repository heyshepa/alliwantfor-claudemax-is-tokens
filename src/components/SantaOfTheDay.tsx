import { DEVILS, useHellMode } from '@/lib/hellMode'
import { SANTAS, dayOfYear } from '@/lib/peresNoel'

const STATUS = [
  'En pause carotte',
  'Coincé dans la cheminée',
  'Vérifie la liste',
  'Emballe en silence',
  'Cherche ses clés de traîneau',
  'Gère la grève des lutins',
  'Teste les biscuits',
  'Répète son « Ho ho ho »',
  'Fait le plein de poudre magique',
]
const EVIL_STATUS = ['Aiguise ses cornes', 'Surveille les lapins', 'Recompte les âmes']

/** Le père Noël du jour, dans le pied de page : un visage et un statut qui changent chaque jour. */
export function SantaOfTheDay() {
  const hell = useHellMode()
  const d = dayOfYear()
  const src = (hell ? DEVILS : SANTAS)[d % 6]
  const status = hell ? EVIL_STATUS[d % EVIL_STATUS.length] : STATUS[d % STATUS.length]
  return (
    <span className="inline-flex items-center gap-1.5 align-middle">
      <img
        src={src}
        alt=""
        className="size-6 rounded-full border border-christmas-gold/70 object-cover"
      />
      <span>
        {hell ? 'Démon' : 'Père Noël'} du jour :{' '}
        <span className="text-christmas-gold">{status}</span>
      </span>
    </span>
  )
}
