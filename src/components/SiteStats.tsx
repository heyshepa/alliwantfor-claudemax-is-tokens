import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChartNoAxesCombined, RotateCw, X } from 'lucide-react'
import { api } from '@/lib/api'
import { useEggs, EGGS } from '@/lib/eggs'
import { type SiteStats } from '@/lib/stats'

const fmt = (n: number) => n.toLocaleString('fr-FR')

function StatGrid({ rows }: { rows: { label: string; value: number }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {rows.map(({ label, value }) => (
        <div key={label} className="border border-christmas-night/15 bg-white p-2 text-center">
          <dt className="text-xs font-medium text-christmas-night/75">{label}</dt>
          <dd className="font-display text-2xl font-black text-christmas-red tabular-nums">
            {fmt(value)}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function SiteStats() {
  const found = useEggs()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [stats, setStats] = useState<SiteStats | null>(null)

  const load = () => {
    setLoading(true)
    setError('')
    void api<SiteStats>('GET', '/api/stats')
      .then(setStats, (e) => setError((e as Error).message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    void api<SiteStats>('GET', '/api/stats').then(setStats, () => {})
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const record = (key: string) => Number(localStorage.getItem(key) || 0) || 0
  const personal = [
    { label: 'Succès trouvés', value: found.length },
    { label: 'Succès possibles', value: EGGS.length },
    { label: 'Record Pôle Nord', value: record('sss-best') },
    { label: 'Série Père Noël', value: record('sss:chimney-record') },
    { label: 'Score Père Fouettard', value: record('sss:fouettard-chimney-record') },
  ]

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true)
          load()
        }}
        className="inline-flex items-center gap-1 align-middle hover:text-christmas-gold"
      >
        <ChartNoAxesCombined className="size-3.5" aria-hidden="true" />
        Statistiques
        {stats && (
          <span>
            {' '}
            · {fmt(stats.community.families)} familles · {fmt(stats.community.riddles)} énigmes
          </span>
        )}
      </button>
      {open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Statistiques du site"
            className="fixed inset-0 z-[85] grid place-items-center overflow-auto bg-christmas-night/80 p-3 text-left font-sans text-sm backdrop-blur-sm"
            onClick={() => setOpen(false)}
          >
            <div
              className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden border-[3px] border-christmas-night bg-christmas-snow text-christmas-night shadow-[7px_7px_0_var(--color-christmas-gold)]"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-center gap-3 bg-christmas-night p-3 text-christmas-snow sm:p-4">
                <ChartNoAxesCombined className="size-7 text-christmas-gold" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-2xl font-black">Statistiques du site</h2>
                  <p className="text-xs text-moon">Totaux du site, mon parcours et mes records</p>
                </div>
                <button
                  type="button"
                  onClick={load}
                  aria-label="Actualiser les statistiques"
                  className="grid size-9 place-items-center border border-white/25 hover:bg-white/10"
                >
                  <RotateCw className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Fermer les statistiques"
                  className="grid size-9 place-items-center border border-white/25 hover:bg-white/10"
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-5 overflow-y-auto p-3 sm:p-4">
                {loading && !stats && <p role="status">Chargement des statistiques…</p>}
                {error && (
                  <p role="alert" className="text-christmas-red">
                    {error}
                  </p>
                )}
                {stats && (
                  <>
                    <section>
                      <h3 className="mb-1 font-display text-lg font-bold">Familles et cadeaux</h3>
                      <p className="mb-2 text-xs text-christmas-night/65">
                        État actuel de la base du site.
                      </p>
                      <StatGrid
                        rows={[
                          { label: 'Comptes créés', value: stats.community.users },
                          { label: 'Familles actives', value: stats.community.families },
                          { label: 'Participations', value: stats.community.members },
                          { label: 'Énigmes écrites', value: stats.community.riddles },
                          { label: 'Tirages en cours', value: stats.community.draws },
                          { label: 'Réponses tentées', value: stats.community.attempts },
                          { label: 'Énigmes résolues', value: stats.community.solved },
                          { label: 'Cadeaux prêts', value: stats.community.gifts_ready },
                          { label: 'Notifications', value: stats.community.notifications },
                          { label: 'Familles archivées', value: stats.community.archives },
                        ]}
                      />
                    </section>
                    <section>
                      <h3 className="mb-1 font-display text-lg font-bold">
                        Exploration et mini-jeux
                      </h3>
                      <p className="mb-2 text-xs text-christmas-night/65">
                        Compteurs depuis l’ajout des statistiques.
                      </p>
                      <StatGrid
                        rows={[
                          { label: 'Pages consultées', value: stats.activity.page_view },
                          { label: 'Succès découverts', value: stats.activity.egg_found },
                          { label: 'Cadeaux cliqués', value: stats.activity.gift_click },
                          { label: 'Cadeaux ouverts', value: stats.activity.gift_open },
                          { label: 'Lancers Père Noël', value: stats.activity.santa_shot },
                          { label: 'Cheminées Père Noël', value: stats.activity.santa_hit },
                          { label: 'Lancers Père Fouettard', value: stats.activity.fouettard_shot },
                          {
                            label: 'Cheminées Père Fouettard',
                            value: stats.activity.fouettard_hit,
                          },
                          { label: 'Parties Pôle Nord', value: stats.activity.pole_game },
                          { label: 'Cadeaux attrapés', value: stats.activity.pole_gift },
                          { label: 'Mains de blackjack', value: stats.activity.casino_hand },
                          { label: 'Mains gagnées', value: stats.activity.casino_win },
                          { label: 'Égalités', value: stats.activity.casino_push },
                          { label: 'Mains perdues', value: stats.activity.casino_loss },
                          { label: 'Lapins abattus', value: stats.activity.bunny_kill },
                          { label: 'Cases de l’Avent', value: stats.activity.advent_open },
                        ]}
                      />
                    </section>
                    {stats.mine && (
                      <section>
                        <h3 className="mb-1 font-display text-lg font-bold">Mon parcours</h3>
                        <p className="mb-2 text-xs text-christmas-night/65">
                          Activité de mon compte dans les familles encore actives.
                        </p>
                        <StatGrid
                          rows={[
                            { label: 'Familles rejointes', value: stats.mine.families },
                            { label: 'Familles organisées', value: stats.mine.organized },
                            { label: 'Énigmes écrites', value: stats.mine.riddles },
                            { label: 'Réponses tentées', value: stats.mine.attempts },
                            { label: 'Énigmes résolues', value: stats.mine.solved },
                            { label: 'Cadeaux préparés', value: stats.mine.gifts_ready },
                            { label: 'Notifications reçues', value: stats.mine.notifications },
                          ]}
                        />
                      </section>
                    )}
                  </>
                )}
                <section>
                  <h3 className="mb-1 font-display text-lg font-bold">Mes records</h3>
                  <p className="mb-2 text-xs text-christmas-night/65">
                    Enregistrés sur cet appareil.
                  </p>
                  <StatGrid rows={personal} />
                </section>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
