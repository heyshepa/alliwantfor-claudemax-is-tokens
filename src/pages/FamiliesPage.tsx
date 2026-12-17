import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowRight, Crown, History, TreePine } from 'lucide-react'
import { PageLoader } from '@/components/AuthProvider'
import { useToast } from '@/components/Toaster'
import { Btn, Card, Empty, ErrorText, Label } from '@/components/kit'
import { api, countdownLabel, frDate, todayIso, type Archive, type FamilySummary } from '@/lib/api'
import { cn } from '@/lib/utils'

export function FamiliesPage() {
  const [data, setData] = useState<{ families: FamilySummary[]; archives: Archive[] } | null>(null)
  const load = () =>
    api<{ families: FamilySummary[]; archives: Archive[] }>('GET', '/api/families').then(setData)
  useEffect(() => {
    load()
  }, [])
  if (!data) return <PageLoader />

  return (
    <div className="animate-rise">
      <h1 className="mb-8 font-display text-5xl font-bold tracking-[-0.02em] text-white sm:text-6xl">
        Mes familles
      </h1>

      {data.families.length ? (
        <ul className="mb-14 grid gap-4 sm:grid-cols-2">
          {data.families.map((f, i) => (
            <li
              key={f.id}
              className={cn(i === 0 && data.families.length % 2 === 1 && 'sm:col-span-2')}
            >
              <FamilyTile f={f} big={i === 0 && data.families.length % 2 === 1} />
            </li>
          ))}
        </ul>
      ) : (
        <Card className="mb-14">
          <Empty icon={TreePine} title="Aucune famille pour l’instant">
            Crée la tienne juste en dessous, ou demande le code d’invitation à la personne qui
            organise.
          </Empty>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-[1.25fr_1fr]">
        <CreateFamily />
        <div className="grid content-start gap-6">
          <JoinByCode />
          {data.archives.length > 0 && <Archives archives={data.archives} onDone={load} />}
        </div>
      </div>
    </div>
  )
}

function FamilyTile({ f, big }: { f: FamilySummary; big: boolean }) {
  const cd = countdownLabel(f.event_date)
  return (
    <Link
      to={`/familles/${f.id}`}
      className="group flex h-full flex-col gap-4 card-snow p-6 transition-transform duration-300 ease-(--ease-out-quint) outline-none hover:-translate-y-1 focus-visible:ring-4 focus-visible:ring-christmas-gold/50"
    >
      <div className="flex items-center gap-2 text-[13px] font-semibold">
        <span
          className={cn(
            'rounded-full px-2.5 py-1',
            f.status === 'drawn'
              ? 'bg-christmas-green/12 text-christmas-green'
              : 'bg-christmas-red/10 text-christmas-red',
          )}
        >
          {f.status === 'drawn' ? 'Tirage fait' : 'Inscriptions ouvertes'}
        </span>
        {f.is_admin && (
          <span className="inline-flex items-center gap-1 rounded-full bg-christmas-gold/25 px-2.5 py-1 text-ink">
            <Crown className="size-3.5" strokeWidth={2.6} /> Admin
          </span>
        )}
      </div>
      <div className="flex-1">
        <h2 className={cn('font-display font-bold tracking-tight', big ? 'text-4xl' : 'text-2xl')}>
          {f.name}
        </h2>
        <p className="mt-1 text-ink-soft">
          {f.event_label} · {frDate(f.event_date)}
        </p>
      </div>
      <div className="flex items-end justify-between">
        <span className="text-sm text-ink-soft">
          {f.member_count} membre{f.member_count > 1 ? 's' : ''}
        </span>
        <span className="flex items-center gap-2">
          <span className="font-display text-2xl font-bold text-christmas-red tabular-nums">
            {cd}
          </span>
          <ArrowRight
            className="size-5 text-ink-soft transition-transform duration-300 ease-(--ease-out-quint) group-hover:translate-x-1"
            strokeWidth={2.4}
          />
        </span>
      </div>
    </Link>
  )
}

function CreateFamily() {
  const navigate = useNavigate()
  const toast = useToast()
  const [form, setForm] = useState({
    name: '',
    event_label: 'Réveillon de Noël',
    event_date: '',
    budget: '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const r = await api<{ id: number }>('POST', '/api/families', form)
      toast(`« ${form.name} » est créée. Partage le lien d’invitation.`)
      navigate(`/familles/${r.id}`)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value })
  return (
    <Card>
      <h2 className="font-display text-2xl font-bold tracking-tight">Créer une famille</h2>
      <p className="mt-1 mb-6 text-ink-soft">Tu en deviens l’administrateur.</p>
      <form onSubmit={submit} className="grid gap-4">
        <Label label="Nom de la famille">
          <input
            className="field"
            required
            maxLength={60}
            placeholder="Les Moretti-Schmitt"
            value={form.name}
            onChange={set('name')}
          />
        </Label>
        <Label label="Événement">
          <input
            className="field"
            maxLength={60}
            value={form.event_label}
            onChange={set('event_label')}
          />
        </Label>
        <div className="grid gap-4 sm:grid-cols-2">
          <Label label="Date">
            <input
              className="field"
              type="date"
              required
              min={todayIso()}
              value={form.event_date}
              onChange={set('event_date')}
            />
          </Label>
          <Label label="Budget conseillé" hint="(facultatif)">
            <input
              className="field"
              maxLength={30}
              placeholder="30 €"
              value={form.budget}
              onChange={set('budget')}
            />
          </Label>
        </div>
        <ErrorText>{error}</ErrorText>
        <Btn size="lg" loading={busy} className="mt-1">
          Créer la famille
        </Btn>
      </form>
    </Card>
  )
}

function JoinByCode() {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  return (
    <section className="card-night p-6">
      <h2 className="font-display text-2xl font-bold tracking-tight">Rejoindre avec un code</h2>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          navigate(`/rejoindre/${encodeURIComponent(code.trim().toUpperCase())}`)
        }}
      >
        <input
          className="field flex-1 border-white/15 bg-white/8 text-white uppercase placeholder:text-moon/50 focus:bg-white/12"
          required
          placeholder="SAPIN-3FA9C1"
          aria-label="Code d'invitation"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <Btn tone="gold">Rejoindre</Btn>
      </form>
    </section>
  )
}

function Archives({ archives, onDone }: { archives: Archive[]; onDone: () => void }) {
  const navigate = useNavigate()
  const toast = useToast()
  const [dates, setDates] = useState<Record<number, string>>({})
  const [busy, setBusy] = useState<number | null>(null)
  const relaunch = async (a: Archive) => {
    setBusy(a.id)
    try {
      const r = await api<{ id: number }>('POST', `/api/archives/${a.id}/relaunch`, {
        event_date: dates[a.id],
      })
      toast(`« ${a.name} » repart pour un tour : ${a.member_count} membres réinscrits.`)
      onDone()
      navigate(`/familles/${r.id}`)
    } catch (err) {
      toast((err as Error).message, { tone: 'error' })
    } finally {
      setBusy(null)
    }
  }
  return (
    <section className="card-night p-6">
      <h2 className="flex items-center gap-2 font-display text-2xl font-bold tracking-tight">
        <History className="size-5 text-christmas-gold" strokeWidth={2.4} /> Vos fêtes passées
      </h2>
      <p className="mt-1 text-sm text-moon">
        La famille a fondu après la fête, mais on se souvient de qui était là.
      </p>
      <ul className="mt-4 grid gap-3">
        {archives.map((a) => (
          <li key={a.id} className="rounded-2xl bg-white/6 p-3.5">
            <p className="font-semibold">{a.name}</p>
            <p className="text-sm text-moon">
              {frDate(a.event_date)} · {a.member_count} membres
            </p>
            <div className="mt-3 flex gap-2">
              <input
                type="date"
                className="h-10 field flex-1 border-white/15 bg-white/8 py-0 text-white [color-scheme:dark]"
                min={todayIso()}
                aria-label="Nouvelle date"
                value={dates[a.id] ?? ''}
                onChange={(e) => setDates({ ...dates, [a.id]: e.target.value })}
              />
              <Btn
                tone="gold"
                disabled={!dates[a.id]}
                loading={busy === a.id}
                onClick={() => relaunch(a)}
              >
                Relancer
              </Btn>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
