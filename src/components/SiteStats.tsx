import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChartNoAxesCombined, RotateCw, X } from 'lucide-react'
import { api } from '@/lib/api'
import { useEggs, EGGS } from '@/lib/eggs'
import { type SiteStats } from '@/lib/stats'

const fmt = (n: number) => n.toLocaleString('fr-FR')
const duration = (seconds: number) => {
  if (seconds < 60) return `${fmt(seconds)} s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${fmt(minutes)} min`
  return `${fmt(Math.floor(minutes / 60))} h ${String(minutes % 60).padStart(2, '0')}`
}
const timeKeys = ['time_home', 'time_account', 'time_families', 'time_games', 'time_extras']
const totalTime = (activity: Record<string, number>) =>
  timeKeys.reduce((total, key) => total + activity[key], 0)

function StatGrid({ rows }: { rows: { label: string; value: number; time?: boolean }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {rows.map(({ label, value, time }) => (
        <div key={label} className="border border-christmas-night/15 bg-white p-2 text-center">
          <dt className="text-xs font-medium text-christmas-night/75">{label}</dt>
          <dd className="font-display text-2xl font-black text-christmas-red tabular-nums">
            {time ? duration(value) : fmt(value)}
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
            · {fmt(stats.activity.page_view)} visites · {duration(totalTime(stats.activity))}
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
                      <h3 className="mb-1 font-display text-lg font-bold">
                        Navigation et temps passé
                      </h3>
                      <p className="mb-2 text-xs text-christmas-night/65">
                        Temps cumulé lorsque l’onglet est visible, depuis l’ajout de la mesure.
                      </p>
                      <StatGrid
                        rows={[
                          { label: 'Pages consultées', value: stats.activity.page_view },
                          { label: 'Boutons activés', value: stats.activity.button_click },
                          { label: 'Liens suivis', value: stats.activity.link_click },
                          { label: 'Formulaires envoyés', value: stats.activity.form_submit },
                          { label: 'Champs modifiés', value: stats.activity.field_change },
                          { label: 'Choix sélectionnés', value: stats.activity.choice_change },
                          { label: 'Temps total', value: totalTime(stats.activity), time: true },
                          { label: 'Accueil', value: stats.activity.time_home, time: true },
                          {
                            label: 'Connexion / inscription',
                            value: stats.activity.time_account,
                            time: true,
                          },
                          {
                            label: 'Familles et énigmes',
                            value: stats.activity.time_families,
                            time: true,
                          },
                          { label: 'Jeux', value: stats.activity.time_games, time: true },
                          {
                            label: 'Secrets et autres pages',
                            value: stats.activity.time_extras,
                            time: true,
                          },
                        ]}
                      />
                    </section>
                    <section>
                      <h3 className="mb-1 font-display text-lg font-bold">Comptes et familles</h3>
                      <p className="mb-2 text-xs text-christmas-night/65">
                        Situation actuelle en base, puis actions effectuées depuis le suivi.
                      </p>
                      <StatGrid
                        rows={[
                          { label: 'Comptes existants', value: stats.community.users },
                          { label: 'Familles actives', value: stats.community.families },
                          { label: 'Participations', value: stats.community.members },
                          { label: 'Familles archivées', value: stats.community.archives },
                          { label: 'Inscriptions', value: stats.activity.account_registered },
                          { label: 'Connexions', value: stats.activity.account_login },
                          { label: 'Familles créées', value: stats.activity.family_created },
                          { label: 'Invitations acceptées', value: stats.activity.family_joined },
                          { label: 'Familles modifiées', value: stats.activity.family_edited },
                          { label: 'Familles relancées', value: stats.activity.family_relaunched },
                          { label: 'Familles supprimées', value: stats.activity.family_deleted },
                          { label: 'Familles quittées', value: stats.activity.family_left },
                          { label: 'Membres retirés', value: stats.activity.member_removed },
                          { label: 'Profils enregistrés', value: stats.activity.profile_saved },
                          {
                            label: 'Calendriers téléchargés',
                            value: stats.activity.calendar_downloaded,
                          },
                          { label: 'Actions de l’atelier', value: stats.activity.admin_action },
                        ]}
                      />
                    </section>
                    <section>
                      <h3 className="mb-1 font-display text-lg font-bold">Énigmes et cadeaux</h3>
                      <p className="mb-2 text-xs text-christmas-night/65">
                        Totaux actuels et actions validées par le serveur.
                      </p>
                      <StatGrid
                        rows={[
                          { label: 'Énigmes présentes', value: stats.community.riddles },
                          { label: 'Tirages en cours', value: stats.community.draws },
                          { label: 'Réponses tentées en base', value: stats.community.attempts },
                          { label: 'Énigmes résolues', value: stats.community.solved },
                          { label: 'Cadeaux prêts', value: stats.community.gifts_ready },
                          { label: 'Énigmes enregistrées', value: stats.activity.riddle_saved },
                          { label: 'Tirages lancés', value: stats.activity.draw_launched },
                          { label: 'Tirages annulés', value: stats.activity.draw_reset },
                          { label: 'Réponses envoyées', value: stats.activity.answer_submitted },
                          {
                            label: 'Statuts de cadeau enregistrés',
                            value: stats.activity.gift_status_saved,
                          },
                          { label: 'Notifications en base', value: stats.community.notifications },
                          { label: 'Rappels envoyés', value: stats.activity.reminder_sent },
                          {
                            label: 'Appels à la bienveillance',
                            value: stats.activity.kindness_sent,
                          },
                          {
                            label: 'Notifications marquées lues',
                            value: stats.activity.notifications_read,
                          },
                        ]}
                      />
                    </section>
                    <section>
                      <h3 className="mb-1 font-display text-lg font-bold">Jeux</h3>
                      <p className="mb-2 text-xs text-christmas-night/65">
                        Compteurs depuis l’ajout des statistiques.
                      </p>
                      <StatGrid
                        rows={[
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
                          { label: 'Jetons misés', value: stats.activity.casino_chip },
                          { label: 'Cartes demandées', value: stats.activity.casino_hit },
                          { label: 'Mains gardées', value: stats.activity.casino_stand },
                          { label: 'Mises doublées', value: stats.activity.casino_double },
                          { label: 'Mains gagnées', value: stats.activity.casino_win },
                          { label: 'Égalités', value: stats.activity.casino_push },
                          { label: 'Mains perdues', value: stats.activity.casino_loss },
                          { label: 'Lapins abattus', value: stats.activity.bunny_kill },
                          { label: 'Lapins invoqués', value: stats.activity.bunny_summon },
                          { label: 'Salves déclenchées', value: stats.activity.bunny_fire },
                          { label: 'Armureries ouvertes', value: stats.activity.armory_open },
                          { label: 'Armes choisies', value: stats.activity.weapon_pick },
                        ]}
                      />
                    </section>
                    <section>
                      <h3 className="mb-1 font-display text-lg font-bold">
                        Secrets et interactions
                      </h3>
                      <p className="mb-2 text-xs text-christmas-night/65">
                        Clics et découvertes enregistrés depuis le suivi.
                      </p>
                      <StatGrid
                        rows={[
                          { label: 'Succès découverts', value: stats.activity.egg_found },
                          { label: 'Cadeaux cliqués', value: stats.activity.gift_click },
                          { label: 'Cadeaux ouverts', value: stats.activity.gift_open },
                          { label: 'Enveloppes ouvertes', value: stats.activity.envelope_open },
                          { label: 'Machine à sous lancée', value: stats.activity.slot_spin },
                          {
                            label: 'Modes enfer activés / quittés',
                            value: stats.activity.hell_toggle,
                          },
                          { label: 'Clics sur l’étoile', value: stats.activity.star_click },
                          { label: 'Objets attrapés', value: stats.activity.trinket_catch },
                          { label: 'Traîneaux invoqués', value: stats.activity.sleigh_summon },
                          {
                            label: 'Calendriers de l’Avent ouverts',
                            value: stats.activity.advent_opened,
                          },
                          { label: 'Cases de l’Avent', value: stats.activity.advent_open },
                        ]}
                      />
                    </section>
                    <section>
                      <h3 className="mb-1 font-display text-lg font-bold">Crédits et ambiance</h3>
                      <p className="mb-2 text-xs text-christmas-night/65">
                        Commandes du générique de fin.
                      </p>
                      <StatGrid
                        rows={[
                          { label: 'Musiques relancées', value: stats.activity.credits_music },
                          { label: 'Son activé / coupé', value: stats.activity.credits_sound },
                          { label: 'Pauses / reprises', value: stats.activity.credits_pause },
                          {
                            label: 'Plein écran activé / quitté',
                            value: stats.activity.credits_fullscreen,
                          },
                        ]}
                      />
                    </section>
                    {stats.mine && (
                      <section>
                        <h3 className="mb-1 font-display text-lg font-bold">Mon parcours</h3>
                        <p className="mb-2 text-xs text-christmas-night/65">
                          Données encore présentes en base pour mon compte.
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
                            { label: 'Pages consultées', value: stats.mine.activity.page_view },
                            { label: 'Boutons activés', value: stats.mine.activity.button_click },
                            { label: 'Liens suivis', value: stats.mine.activity.link_click },
                            {
                              label: 'Temps sur le site',
                              value: totalTime(stats.mine.activity),
                              time: true,
                            },
                            {
                              label: 'Réponses envoyées',
                              value: stats.mine.activity.answer_submitted,
                            },
                            { label: 'Jeux Pôle Nord', value: stats.mine.activity.pole_game },
                            { label: 'Mains de blackjack', value: stats.mine.activity.casino_hand },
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
