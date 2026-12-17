import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { FastForward, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { PageLoader, useAuth } from '@/components/AuthProvider'
import { useToast } from '@/components/Toaster'
import { Avatar, Btn, Card, ConfirmBtn } from '@/components/kit'
import { api, frDate, todayIso, type AdminData } from '@/lib/api'

// L'Atelier du Grand Lutin : administration de toutes les familles, d'année en année.
export function AdminPage() {
  const { user } = useAuth()
  const toast = useToast()
  const [d, setD] = useState<AdminData | null>(null)
  const load = useCallback(() => api<AdminData>('GET', '/api/admin').then(setD), [])
  useEffect(() => {
    if (user?.is_superadmin) load()
  }, [load, user])
  if (!user?.is_superadmin) return <Navigate to="/familles" replace />
  if (!d) return <PageLoader />

  const act = async (method: string, url: string, msg: string, body?: unknown) => {
    try {
      await api(method, url, body)
      toast(msg)
      load()
    } catch (e) {
      toast((e as Error).message, { tone: 'error' })
    }
  }
  const stats = [
    ['Utilisateurs', d.stats.users],
    ['Familles actives', d.stats.families],
    ['Participations', d.stats.members],
    ['Énigmes résolues', `${d.stats.solved} / ${d.stats.assignments}`],
  ] as const
  const th = 'px-4 py-3 text-left text-[13px] font-semibold text-ink-soft'
  const td = 'px-4 py-3.5 align-middle'

  return (
    <div className="animate-rise space-y-6">
      <h1 className="font-display text-5xl font-bold tracking-[-0.02em] text-white sm:text-6xl">
        L’Atelier du Grand Lutin
      </h1>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([k, v]) => (
          <div key={k} className="card-night p-5">
            <dt className="text-sm text-moon">{k}</dt>
            <dd className="mt-1 font-display text-4xl font-bold text-white tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>

      <Card className="p-0 sm:p-0">
        <h2 className="px-6 pt-6 font-display text-2xl font-bold">Familles</h2>
        <div className="overflow-x-auto p-2">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-ink/8">
                <th className={th}>Famille</th>
                <th className={th}>Admin</th>
                <th className={th}>Date</th>
                <th className={th}>Membres</th>
                <th className={th}>Statut</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody>
              {d.families.map((f) => (
                <tr key={f.id} className="border-b border-ink/6 last:border-0">
                  <td className={td}>
                    <p className="font-semibold">{f.name}</p>
                    <p className="text-[13px] text-ink-soft">{f.event_label}</p>
                  </td>
                  <td className={td}>{f.admin_name}</td>
                  <td className={td}>
                    <input
                      type="date"
                      className="h-9 field w-40 py-0"
                      defaultValue={f.event_date}
                      aria-label={`Date de ${f.name}`}
                      onBlur={(e) =>
                        e.target.value !== f.event_date &&
                        act(
                          'PUT',
                          `/api/admin/families/${f.id}`,
                          `Date de « ${f.name} » déplacée au ${frDate(e.target.value)}.`,
                          { event_date: e.target.value },
                        )
                      }
                    />
                  </td>
                  <td className={`${td} tabular-nums`}>{f.member_count}</td>
                  <td className={td}>
                    {f.status === 'drawn' ? (
                      <span className="rounded-full bg-christmas-green/12 px-2.5 py-1 text-[13px] font-semibold text-christmas-green tabular-nums">
                        Tirée · {f.solved}/{f.member_count}
                      </span>
                    ) : (
                      <span className="rounded-full bg-ink/6 px-2.5 py-1 text-[13px] font-semibold text-ink-soft">
                        Ouverte
                      </span>
                    )}
                  </td>
                  <td className={`${td} text-right whitespace-nowrap`}>
                    <ConfirmBtn
                      tone="ghost"
                      size="sm"
                      confirmLabel="Archiver et détruire ?"
                      onConfirm={() =>
                        act(
                          'POST',
                          `/api/admin/families/${f.id}/finish`,
                          `« ${f.name} » est terminée : archivée puis détruite.`,
                        )
                      }
                    >
                      <FastForward className="size-3.5" strokeWidth={2.6} /> Terminer
                    </ConfirmBtn>{' '}
                    <ConfirmBtn
                      tone="quiet"
                      size="sm"
                      confirmLabel="Supprimer ?"
                      aria-label={`Supprimer ${f.name}`}
                      onConfirm={() =>
                        act('DELETE', `/api/admin/families/${f.id}`, `« ${f.name} » supprimée.`)
                      }
                    >
                      <Trash2 className="size-3.5" strokeWidth={2.6} />
                    </ConfirmBtn>
                  </td>
                </tr>
              ))}
              {!d.families.length && (
                <tr>
                  <td colSpan={6} className={`${td} text-ink-soft`}>
                    Aucune famille active.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card-night p-6">
          <h2 className="font-display text-2xl font-bold">Archives, d’année en année</h2>
          <p className="mt-1 mb-4 text-sm text-moon">
            Les familles fondent le lendemain de leur fête. On garde le nom et les participants,
            aucun secret.
          </p>
          <ul className="grid gap-2">
            {d.archives.map((a) => (
              <ArchiveRow
                key={a.id}
                a={a}
                onRelaunch={(date) =>
                  act(
                    'POST',
                    `/api/archives/${a.id}/relaunch`,
                    `« ${a.name} » relancée pour le ${frDate(date)}.`,
                    { event_date: date },
                  )
                }
                onDelete={() => act('DELETE', `/api/admin/archives/${a.id}`, 'Archive supprimée.')}
              />
            ))}
            {!d.archives.length && (
              <li className="text-sm text-moon">Aucune archive pour l’instant.</li>
            )}
          </ul>
        </section>

        <Interests d={d} act={act} />
      </div>

      <Card>
        <h2 className="mb-4 font-display text-2xl font-bold">Utilisateurs</h2>
        <ul className="grid gap-x-8 sm:grid-cols-2">
          {d.users.map((u) => (
            <li key={u.id} className="flex items-center gap-3 border-b border-ink/8 py-3">
              <Avatar name={u.name} seed={u.id} className="size-9 text-sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">
                  {u.name}{' '}
                  {u.is_superadmin && (
                    <span className="ml-1 rounded-full bg-christmas-gold/30 px-2 py-0.5 text-[11px] font-bold">
                      Grand Lutin
                    </span>
                  )}
                </p>
                <p className="truncate text-[13px] text-ink-soft">{u.email}</p>
              </div>
              {u.id !== user.id && (
                <>
                  <Btn
                    tone="quiet"
                    size="sm"
                    onClick={() =>
                      act(
                        'POST',
                        `/api/admin/users/${u.id}/toggle-admin`,
                        u.is_superadmin
                          ? `${u.name} n’est plus Grand Lutin.`
                          : `${u.name} devient Grand Lutin.`,
                      )
                    }
                  >
                    {u.is_superadmin ? 'Rétrograder' : 'Promouvoir'}
                  </Btn>
                  <ConfirmBtn
                    tone="quiet"
                    size="sm"
                    confirmLabel="Supprimer ?"
                    aria-label={`Supprimer ${u.name}`}
                    onConfirm={() =>
                      act('DELETE', `/api/admin/users/${u.id}`, `Compte de ${u.name} supprimé.`)
                    }
                  >
                    <X className="size-4" strokeWidth={2.4} />
                  </ConfirmBtn>
                </>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

function ArchiveRow({
  a,
  onRelaunch,
  onDelete,
}: {
  a: AdminData['archives'][number]
  onRelaunch: (d: string) => void
  onDelete: () => void
}) {
  const [date, setDate] = useState('')
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-2xl bg-white/6 p-3">
      <span className="min-w-40 flex-1">
        <b>{a.name}</b>
        <br />
        <span className="text-[13px] text-moon">
          {frDate(a.event_date)} · {a.member_count} membres
        </span>
      </span>
      <input
        type="date"
        className="h-9 field w-40 border-white/15 bg-white/8 py-0 text-white [color-scheme:dark]"
        min={todayIso()}
        value={date}
        onChange={(e) => setDate(e.target.value)}
        aria-label="Nouvelle date"
      />
      <Btn tone="gold" size="sm" disabled={!date} onClick={() => onRelaunch(date)}>
        <RotateCcw className="size-3.5" strokeWidth={2.6} /> Relancer
      </Btn>
      <button
        onClick={onDelete}
        className="rounded-lg p-1.5 text-moon hover:bg-white/10 hover:text-white"
        aria-label={`Supprimer l'archive ${a.name}`}
      >
        <X className="size-4" strokeWidth={2.4} />
      </button>
    </li>
  )
}

function Interests({
  d,
  act,
}: {
  d: AdminData
  act: (m: string, u: string, msg: string, b?: unknown) => Promise<void>
}) {
  const [label, setLabel] = useState('')
  return (
    <Card className="p-6 sm:p-6">
      <h2 className="font-display text-2xl font-bold">Centres d’intérêt</h2>
      <p className="mt-1 mb-4 text-sm text-ink-soft">
        Ce que les membres peuvent cocher pour guider leur père Noël.
      </p>
      <div className="flex flex-wrap gap-2">
        {d.interests.map((i) => (
          <span
            key={i.id}
            className="inline-flex items-center gap-1 rounded-full border border-ink/12 bg-white/60 py-1 pr-1 pl-3 text-sm font-medium"
          >
            {i.label}
            <button
              className="rounded-full p-1 text-ink-soft hover:bg-christmas-red/10 hover:text-christmas-red"
              aria-label={`Supprimer ${i.label}`}
              onClick={() =>
                act('DELETE', `/api/admin/interests/${i.id}`, `« ${i.label} » retiré.`)
              }
            >
              <X className="size-3.5" strokeWidth={2.6} />
            </button>
          </span>
        ))}
      </div>
      <form
        className="mt-4 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault()
          await act('POST', '/api/admin/interests', `« ${label} » ajouté.`, { label })
          setLabel('')
        }}
      >
        <input
          className="field"
          required
          maxLength={40}
          placeholder="Nouveau domaine, ex. Astronomie"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <Btn>
          <Plus className="size-4" strokeWidth={2.6} /> Ajouter
        </Btn>
      </form>
    </Card>
  )
}
