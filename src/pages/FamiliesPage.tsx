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
      <h1 className="mb-3 retro-title text-4xl font-black sm:text-5xl">Mes familles</h1>

      {data.families.length ? (
        <ul className="mb-5 grid gap-3 sm:grid-cols-2">
          {data.families.map((f) => (
            <li key={f.id}>
              <FamilyTile f={f} />
            </li>
          ))}
        </ul>
      ) : (
        <Card className="mb-5">
          <Empty icon={TreePine} title="Aucune famille">
            Crée une famille ou utilise un code d’invitation.
          </Empty>
        </Card>
      )}

      <div className="grid gap-3 md:grid-cols-[1.25fr_1fr]">
        <CreateFamily />
        <div className="grid content-start gap-3">
          <JoinByCode />
          {data.archives.length > 0 && <Archives archives={data.archives} onDone={load} />}
        </div>
      </div>
    </div>
  )
}

function FamilyTile({ f }: { f: FamilySummary }) {
  const cd = countdownLabel(f.event_date)
  return (
    <Link
      to={`/familles/${f.id}`}
      className="group flex h-full flex-col gap-2 retro-card p-3 outline-none hover:translate-x-1 hover:translate-y-1 hover:shadow-[3px_3px_0_var(--color-christmas-gold)] focus-visible:outline-4 focus-visible:outline-christmas-gold"
    >
      <div className="flex items-center gap-2 text-[13px] font-semibold">
        <span
          className={cn(
            'rounded-none px-2 py-0.5',
            f.status === 'drawn'
              ? 'bg-christmas-green/12 text-christmas-green'
              : 'bg-christmas-red/10 text-christmas-red',
          )}
        >
          {f.status === 'drawn' ? 'Tirage fait' : 'Inscriptions ouvertes'}
        </span>
        {f.is_admin && (
          <span className="inline-flex items-center gap-1 rounded-none bg-christmas-gold/25 px-2 py-0.5 text-ink">
            <Crown className="size-3.5" strokeWidth={2.6} /> Admin
          </span>
        )}
      </div>
      <div className="flex-1">
        <h2 className="font-display text-2xl font-bold">{f.name}</h2>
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
      toast('Famille créée.')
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
      <form onSubmit={submit} className="mt-2 grid gap-2">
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
        <div className="grid gap-2 sm:grid-cols-2">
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
        <Btn size="lg" loading={busy}>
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
    <section className="card-night p-3">
      <h2 className="font-display text-2xl font-bold tracking-tight">Rejoindre avec un code</h2>
      <form
        className="mt-2 flex gap-2"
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
      toast('Famille relancée.')
      onDone()
      navigate(`/familles/${r.id}`)
    } catch (err) {
      toast((err as Error).message, { tone: 'error' })
    } finally {
      setBusy(null)
    }
  }
  return (
    <section className="card-night p-3">
      <h2 className="flex items-center gap-2 font-display text-2xl font-bold tracking-tight">
        <History className="size-5 text-christmas-gold" strokeWidth={2.4} /> Vos fêtes passées
      </h2>
      <ul className="mt-2 grid gap-2">
        {archives.map((a) => (
          <li key={a.id} className="rounded-none border border-christmas-gold/50 bg-white/6 p-2">
            <p className="font-semibold">{a.name}</p>
            <p className="text-sm text-moon">
              {frDate(a.event_date)} · {a.member_count} membres
            </p>
            <div className="mt-1 flex gap-2">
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
