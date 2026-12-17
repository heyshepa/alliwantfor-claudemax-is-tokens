import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  BellRing,
  CalendarPlus,
  Check,
  CircleAlert,
  CircleCheck,
  Copy,
  Crown,
  Dices,
  Gift,
  HeartHandshake,
  PenLine,
  Settings2,
  Undo2,
  X,
} from 'lucide-react'
import { PageLoader, useAuth } from '@/components/AuthProvider'
import { useToast } from '@/components/Toaster'
import { Envelope } from '@/components/Envelope'
import { SantaSlot } from '@/components/SantaSlot'
import { Avatar, Btn, Card, Chip, ConfirmBtn, ErrorText, Label } from '@/components/kit'
import { api, ApiError, countdownLabel, frDate, type FamilyDetail, type Interest } from '@/lib/api'
import { cn } from '@/lib/utils'

export function FamilyPage() {
  const { id } = useParams()
  const [d, setD] = useState<FamilyDetail | null>(null)
  const [error, setError] = useState('')
  const [forbidden, setForbidden] = useState(false)
  const load = useCallback(
    () =>
      api<FamilyDetail>('GET', `/api/families/${id}`).then(setD, (e) => {
        setForbidden(e instanceof ApiError && e.status === 403)
        setError(e.message)
      }),
    [id],
  )
  useEffect(() => {
    load()
  }, [load])

  if (error)
    return (
      <Card className="mx-auto max-w-lg">
        <p className="font-display text-2xl font-bold">
          {forbidden ? 'Pas ta famille' : 'Famille introuvable'}
        </p>
        <p className="mt-2 text-ink-soft">
          {forbidden
            ? 'Ce compte ne fait pas partie de cette famille. Pour la rejoindre, utilise le code ou le lien d’invitation envoyé par son admin.'
            : error}
        </p>
        <Link to="/familles" className="mt-4 inline-block font-semibold text-christmas-red">
          Retour à mes familles
        </Link>
      </Card>
    )
  if (!d) return <PageLoader />
  const open = d.family.status === 'open'

  return (
    <div className="animate-rise space-y-3">
      <FamilyHeader d={d} />
      {d.me && open && <Preparation d={d} reload={load} />}
      {d.me && !open && <Reveal d={d} reload={load} />}
      {d.is_admin && <AdminPanel d={d} reload={load} />}
      <Members d={d} reload={load} />
    </div>
  )
}

function FamilyHeader({ d }: { d: FamilyDetail }) {
  const navigate = useNavigate()
  const toast = useToast()
  const f = d.family
  return (
    <header className="flex flex-wrap items-end justify-between gap-2">
      <div>
        <p className="mb-1 text-xs font-medium text-moon">
          {f.event_label} · {frDate(f.event_date)}
          {f.budget && ` · budget ${f.budget}`}
        </p>
        <h1 className="retro-title text-[clamp(2rem,6vw,3.5rem)] leading-none font-black">
          {f.name}
        </h1>
      </div>
      <div className="flex flex-col items-start gap-1 sm:items-end">
        <span className="font-mono text-3xl font-bold text-christmas-gold tabular-nums">
          {countdownLabel(f.event_date)}
        </span>
        <div className="flex gap-2">
          <a
            href={`/api/families/${f.id}/calendar.ics`}
            download
            className="inline-flex h-9 items-center gap-2 rounded-none border-2 border-christmas-gold bg-white/8 px-3.5 font-mono text-sm font-bold text-white uppercase hover:bg-white/14"
          >
            <CalendarPlus className="size-4" strokeWidth={2.4} /> Agenda
          </a>
          {!d.is_admin && f.status === 'open' && d.me && (
            <ConfirmBtn
              tone="quiet"
              size="md"
              className="h-9 text-moon hover:bg-white/8 hover:text-white"
              confirmLabel="Confirmer le départ"
              onConfirm={async () => {
                await api('POST', `/api/families/${f.id}/leave`)
                toast(`Tu as quitté « ${f.name} ».`)
                navigate('/familles')
              }}
            >
              Quitter
            </ConfirmBtn>
          )}
        </div>
      </div>
    </header>
  )
}

// ---------------- Avant le tirage ----------------
function Preparation({ d, reload }: { d: FamilyDetail; reload: () => void }) {
  const me = d.me!
  const toast = useToast()
  const [interests, setInterests] = useState<Interest[]>([])
  const [mine, setMine] = useState(new Set(me.interests))
  const [excl, setExcl] = useState(new Set(me.exclusions))
  const [wish, setWish] = useState(me.wish_note)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    api<Interest[]>('GET', '/api/interests').then(setInterests)
  }, [])
  const toggle = (set: Set<number>, setter: (s: Set<number>) => void, idv: number, on: boolean) => {
    const n = new Set(set)
    if (on) n.add(idv)
    else n.delete(idv)
    setter(n)
  }
  const save = async () => {
    setBusy(true)
    setError('')
    try {
      await api('PUT', `/api/families/${d.family.id}/profile`, {
        interests: [...mine],
        exclusions: [...excl],
        wish_note: wish,
      })
      toast('Préférences enregistrées.')
      reload()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const others = d.members.filter((m) => !m.is_me)
  return (
    <div className="grid gap-3 lg:grid-cols-[1.45fr_1fr]">
      <Card>
        <h2 className="mb-2 font-display text-2xl font-bold">Mes préférences</h2>
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Idées de cadeaux</legend>
          <div className="flex flex-wrap gap-2">
            {interests.map((i) => (
              <Chip
                key={i.id}
                checked={mine.has(i.id)}
                onChange={(v) => toggle(mine, setMine, i.id, v)}
              >
                {mine.has(i.id) && <Check className="size-3.5" strokeWidth={3} />}
                {i.label}
              </Chip>
            ))}
          </div>
        </fieldset>
        <Label label="Un mot pour mon père Noël" hint="(tailles, idées…)" className="mt-3">
          <textarea
            className="min-h-24 field resize-y"
            maxLength={500}
            placeholder="Taille M, j’ai déjà tous les Astérix, allergique à la lavande."
            value={wish}
            onChange={(e) => setWish(e.target.value)}
          />
        </Label>
        {others.length > 0 && (
          <fieldset className="mt-3">
            <legend className="mb-1 text-sm font-semibold">Personne que je déteste (secret)</legend>
            <div className="flex flex-wrap gap-2">
              {others.map((m) => (
                <Chip
                  key={m.id}
                  tone="red"
                  checked={excl.has(m.id)}
                  onChange={(v) => toggle(excl, setExcl, m.id, v)}
                >
                  {excl.has(m.id) && <X className="size-3.5" strokeWidth={3} />}
                  {m.name}
                </Chip>
              ))}
            </div>
          </fieldset>
        )}
        <div className="mt-3 grid gap-2">
          <ErrorText>{error}</ErrorText>
          <Btn size="lg" loading={busy} onClick={save} className="justify-self-start">
            Enregistrer
          </Btn>
        </div>
      </Card>

      <section className="flex flex-col gap-2 card-night p-3 sm:p-4">
        {me.riddle ? (
          <h2 className="font-display text-xl font-bold">Mon énigme : « {me.riddle.title} »</h2>
        ) : (
          <h2 className="font-display text-xl font-bold">Mon énigme</h2>
        )}
        <Link
          to={`/familles/${d.family.id}/mon-enigme`}
          className={cn(
            'mt-auto inline-flex h-11 items-center justify-center gap-2 self-start rounded-none border-2 border-christmas-gold px-5 font-mono font-bold uppercase shadow-[4px_4px_0_var(--color-christmas-red)]',
            me.riddle ? 'bg-white/10 text-white hover:bg-white/16' : 'glow-red',
          )}
        >
          <PenLine className="size-4" strokeWidth={2.4} />
          {me.riddle ? 'Modifier mon énigme' : 'Écrire mon énigme'}
        </Link>
      </section>
    </div>
  )
}

// ---------------- Après le tirage ----------------
function Reveal({ d, reload }: { d: FamilyDetail; reload: () => void }) {
  const toast = useToast()
  const inc = d.me!.incoming
  const mis = d.me!.mission
  const [busy, setBusy] = useState(false)
  const setReady = async (ready: boolean) => {
    setBusy(true)
    try {
      await api('POST', `/api/families/${d.family.id}/gift-ready`, { ready })
      toast(ready ? 'Cadeau prêt.' : 'Cadeau non prêt.', {
        action: ready ? { label: 'Annuler', run: () => setReady(false) } : undefined,
      })
      reload()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <section className="flex flex-col gap-2 card-night p-3 sm:p-4">
        <h2 className="font-display text-2xl font-bold">Énigme reçue</h2>
        {inc ? (
          inc.solved ? (
            <>
              <p className="text-moon">Résolue. Ton père Noël connaît ton nom.</p>
              {inc.gift_ready && (
                <p className="inline-flex items-center gap-2 self-start glow-gold px-2 py-1 text-sm font-semibold">
                  <Gift className="size-4" strokeWidth={2.4} /> Cadeau prêt
                </p>
              )}
            </>
          ) : (
            <>
              <p className="text-moon">« {inc.title} »</p>
              {inc.attempts > 0 && (
                <p className="text-sm text-moon/80">
                  {inc.attempts} tentative{inc.attempts > 1 ? 's' : ''}.
                </p>
              )}
              <Link
                to={`/familles/${d.family.id}/enigme`}
                className="mt-auto inline-flex h-9 items-center self-start glow-red px-3 font-mono font-bold uppercase"
              >
                Résoudre l’énigme
              </Link>
              <SantaSlot />
            </>
          )
        ) : (
          <p className="text-moon">Aucune énigme pour toi.</p>
        )}
      </section>

      <Card className="flex flex-col gap-2">
        <h2 className="font-display text-2xl font-bold">Mon cadeau</h2>
        {mis ? (
          <>
            <Envelope
              open={mis.solved}
              className={
                mis.solved
                  ? 'mt-[calc(var(--env-w)*0.48)] mb-1 [--env-w:260px]'
                  : 'mt-2 mb-1 [--env-w:260px]'
              }
            >
              {mis.receiver && (
                <>
                  <span className="text-[13px] font-medium text-ink-soft">
                    Tu offres un cadeau à
                  </span>
                  <span className="font-display text-[clamp(1.5rem,4vw,2.25rem)] leading-tight font-bold text-christmas-red">
                    {mis.receiver.name}
                  </span>
                </>
              )}
            </Envelope>
            {mis.solved && mis.receiver ? (
              <div className="grid animate-rise gap-2 [animation-delay:900ms]">
                {mis.receiver.interests.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {mis.receiver.interests.map((i) => (
                      <span
                        key={i.id}
                        className="border border-christmas-green bg-christmas-green/12 px-2 py-1 text-sm font-medium text-christmas-green"
                      >
                        {i.label}
                      </span>
                    ))}
                  </div>
                )}
                {mis.receiver.wish_note && (
                  <blockquote
                    data-no-hell
                    className="border-l-4 border-christmas-gold bg-christmas-gold/12 px-2 py-1 whitespace-pre-line text-ink"
                  >
                    {mis.receiver.wish_note}
                  </blockquote>
                )}
                {mis.gift_ready ? (
                  <Btn
                    tone="ghost"
                    loading={busy}
                    onClick={() => setReady(false)}
                    className="justify-self-start"
                  >
                    <Undo2 className="size-4" strokeWidth={2.4} /> Pas prêt
                  </Btn>
                ) : (
                  <Btn
                    tone="gold"
                    size="lg"
                    loading={busy}
                    onClick={() => setReady(true)}
                    className="justify-self-start"
                  >
                    <Gift className="size-4" strokeWidth={2.4} /> Cadeau prêt
                  </Btn>
                )}
              </div>
            ) : (
              <p className="text-ink-soft">
                Destinataire caché. Énigme « {d.me?.riddle?.title} » : {mis.attempts} essai
                {mis.attempts > 1 ? 's' : ''}.
              </p>
            )}
          </>
        ) : (
          <p className="text-ink-soft">Pas de mission pour toi.</p>
        )}
      </Card>
    </div>
  )
}

// ---------------- Administration ----------------
function AdminPanel({ d, reload }: { d: FamilyDetail; reload: () => void }) {
  const toast = useToast()
  const navigate = useNavigate()
  const f = d.family
  const a = d.admin!
  const open = f.status === 'open'
  const inviteUrl = `${window.location.origin}/rejoindre/${a.invite_code}`
  const post = async (url: string, okMsg: (r: Record<string, number>) => string) => {
    try {
      const r = await api<Record<string, number>>('POST', url)
      toast(okMsg(r))
      reload()
    } catch (e) {
      toast((e as Error).message, { tone: 'error' })
    }
  }

  return (
    <section className="card-night p-3 sm:p-4">
      <h2 className="mb-3 flex items-center gap-2 font-mono text-xl font-black uppercase">
        <Crown className="size-5 text-christmas-gold" strokeWidth={2.4} /> Administration
      </h2>
      {open ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="grid content-start gap-2">
            <div>
              <p className="mb-1 text-sm font-semibold">Invitation</p>
              <div className="flex gap-2">
                <input
                  className="field flex-1 border-white/15 bg-white/8 text-white"
                  readOnly
                  value={inviteUrl}
                  onFocus={(e) => e.target.select()}
                  aria-label="Lien d'invitation"
                />
                <Btn
                  tone="gold"
                  onClick={() => {
                    navigator.clipboard.writeText(inviteUrl)
                    toast('Lien d’invitation copié.')
                  }}
                >
                  <Copy className="size-4" strokeWidth={2.4} /> Copier
                </Btn>
              </div>
              <p className="mt-1 text-sm text-moon">
                Code :{' '}
                <b className="font-mono tracking-wider text-christmas-gold">{a.invite_code}</b>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ConfirmBtn
                size="lg"
                disabled={!a.can_draw}
                confirmLabel="Confirmer : tout le monde sera prévenu"
                onConfirm={async () => {
                  try {
                    await api('POST', `/api/families/${f.id}/draw`)
                    toast('Tirage effectué.')
                    window.dispatchEvent(new Event('santa:sleigh'))
                    reload()
                  } catch (e) {
                    toast((e as Error).message, { tone: 'error' })
                  }
                }}
              >
                <Dices className="size-5" strokeWidth={2.4} /> Lancer le tirage
              </ConfirmBtn>
              {(a.diagnostic?.missing_riddles.length ?? 0) > 0 && (
                <Btn
                  tone="quiet"
                  size="lg"
                  className="text-moon hover:bg-white/8 hover:text-white"
                  onClick={() =>
                    post(
                      `/api/families/${f.id}/remind`,
                      (r) =>
                        `${r.reminded} retardataire${r.reminded > 1 ? 's' : ''} relancé${r.reminded > 1 ? 's' : ''}.`,
                    )
                  }
                >
                  <BellRing className="size-4" strokeWidth={2.4} /> Relancer
                </Btn>
              )}
            </div>
          </div>
          <div>
            <p className="mb-1 text-sm font-semibold">Avant le tirage</p>
            <ul className="grid gap-1 text-sm">
              {!a.diagnostic?.enough_members && (
                <Diag level="warn">Il faut au moins 3 membres pour garder le secret.</Diag>
              )}
              {!!a.diagnostic?.missing_riddles.length && (
                <Diag level="warn">
                  Énigme manquante : {a.diagnostic.missing_riddles.join(', ')}
                </Diag>
              )}
              {a.diagnostic?.alerts.map((al, i) => (
                <Diag key={i} level={al.level}>
                  {al.text}
                  {al.member_id && (
                    <button
                      className="mt-1 flex items-center gap-1.5 font-semibold text-christmas-gold underline-offset-4 hover:underline"
                      onClick={() =>
                        post(
                          `/api/families/${f.id}/kindness/${al.member_id}`,
                          (r) =>
                            `Appel à la bienveillance envoyé à ${r.sent} personne${r.sent > 1 ? 's' : ''}.`,
                        )
                      }
                    >
                      <HeartHandshake className="size-4" strokeWidth={2.4} /> Demander de revoir les
                      refus
                    </button>
                  )}
                </Diag>
              ))}
              {!a.diagnostic?.feasible && (
                <Diag level="bad">Aucun tirage ne peut respecter tous les refus actuels.</Diag>
              )}
              {a.can_draw && <Diag level="ok">Prêt pour le tirage.</Diag>}
            </ul>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr] lg:items-end">
          <div>
            <p className="mb-1 text-sm font-semibold">Avancement</p>
            <div
              className="h-3 overflow-hidden bg-white/10"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={a.progress!.total}
              aria-valuenow={a.progress!.solved}
            >
              <div
                className="h-full bg-christmas-gold transition-[width] duration-700 ease-(--ease-out-quint)"
                style={{
                  width: `${Math.round((100 * a.progress!.solved) / Math.max(1, a.progress!.total))}%`,
                }}
              />
            </div>
            <p className="mt-1 text-sm text-moon">
              <b className="text-white tabular-nums">
                {a.progress!.solved} / {a.progress!.total}
              </b>{' '}
              énigmes résolues ·{' '}
              <b className="text-white tabular-nums">{a.progress!.gifts_ready}</b> cadeau
              {a.progress!.gifts_ready > 1 ? 'x' : ''} prêt
              {a.progress!.gifts_ready > 1 ? 's' : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 lg:justify-end">
            {a.progress!.solved < a.progress!.total && (
              <Btn
                tone="gold"
                onClick={() =>
                  post(
                    `/api/families/${f.id}/remind`,
                    (r) =>
                      `${r.reminded} membre${r.reminded > 1 ? 's' : ''} relancé${r.reminded > 1 ? 's' : ''}.`,
                  )
                }
              >
                <BellRing className="size-4" strokeWidth={2.4} /> Relancer
              </Btn>
            )}
            <ConfirmBtn
              tone="quiet"
              className="text-moon hover:bg-white/8 hover:text-white"
              confirmLabel="Confirmer l’annulation"
              onConfirm={() =>
                post(
                  `/api/families/${f.id}/reset-draw`,
                  () => 'Tirage annulé. Les inscriptions sont rouvertes.',
                )
              }
            >
              <Undo2 className="size-4" strokeWidth={2.4} /> Annuler le tirage
            </ConfirmBtn>
          </div>
        </div>
      )}

      <details className="group mt-3 border-t border-white/10 pt-2">
        <summary className="inline-flex items-center gap-2 text-sm font-semibold text-moon hover:text-white">
          <Settings2
            className="size-4 transition-transform duration-300 ease-(--ease-out-quint) group-open:rotate-90"
            strokeWidth={2.4}
          />{' '}
          Réglages
        </summary>
        <Settings d={d} reload={reload} onDeleted={() => navigate('/familles')} />
      </details>
    </section>
  )
}

function Diag({ level, children }: { level: 'ok' | 'warn' | 'bad'; children: React.ReactNode }) {
  const Icon = level === 'ok' ? CircleCheck : CircleAlert
  return (
    <li
      className={cn(
        'flex gap-2 border border-current px-2 py-1',
        level === 'ok' && 'bg-christmas-green/20 text-[oklch(0.88_0.08_155)]',
        level === 'warn' && 'bg-christmas-gold/12 text-[oklch(0.9_0.1_88)]',
        level === 'bad' && 'bg-christmas-red/22 text-[oklch(0.88_0.08_27)]',
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" strokeWidth={2.6} />
      <span className="grid">{children}</span>
    </li>
  )
}

function Settings({
  d,
  reload,
  onDeleted,
}: {
  d: FamilyDetail
  reload: () => void
  onDeleted: () => void
}) {
  const toast = useToast()
  const f = d.family
  const [form, setForm] = useState({
    name: f.name,
    event_label: f.event_label,
    event_date: f.event_date,
    budget: f.budget ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value })
  const dark = 'field border-white/15 bg-white/8 text-white [color-scheme:dark]'
  return (
    <form
      className="mt-2 grid gap-2 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setError('')
        try {
          await api('PUT', `/api/families/${f.id}`, form)
          toast('Réglages enregistrés.')
          reload()
        } catch (err) {
          setError((err as Error).message)
        } finally {
          setBusy(false)
        }
      }}
    >
      <Label label="Nom">
        <input className={dark} required maxLength={60} value={form.name} onChange={set('name')} />
      </Label>
      <Label label="Événement">
        <input
          className={dark}
          maxLength={60}
          value={form.event_label}
          onChange={set('event_label')}
        />
      </Label>
      <Label label="Date">
        <input
          className={dark}
          type="date"
          required
          value={form.event_date}
          onChange={set('event_date')}
        />
      </Label>
      <Label label="Budget">
        <input className={dark} maxLength={30} value={form.budget} onChange={set('budget')} />
      </Label>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        <ErrorText>{error}</ErrorText>
        <Btn tone="gold" loading={busy}>
          Enregistrer
        </Btn>
        <ConfirmBtn
          tone="quiet"
          className="ml-auto text-[oklch(0.8_0.12_27)] hover:bg-christmas-red/20 hover:text-white"
          confirmLabel="Supprimer définitivement ?"
          onConfirm={async () => {
            await api('DELETE', `/api/families/${f.id}`)
            toast(`« ${f.name} » a été supprimée.`)
            onDeleted()
          }}
        >
          Supprimer la famille
        </ConfirmBtn>
      </div>
    </form>
  )
}

// ---------------- Membres ----------------
function Members({ d, reload }: { d: FamilyDetail; reload: () => void }) {
  const toast = useToast()
  const { user } = useAuth()
  const open = d.family.status === 'open'
  return (
    <Card>
      <h2 className="mb-2 font-mono text-xl font-black uppercase">
        Membres <span className="text-ink-soft tabular-nums">({d.members.length})</span>
      </h2>
      <ul className="grid gap-x-4 sm:grid-cols-2">
        {d.members.map((m) => (
          <li key={m.id} className="flex items-center gap-2 border-b border-ink/20 py-1">
            <Avatar name={m.name} seed={m.user_id} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">
                {m.name} {m.is_me && <span className="font-normal text-ink-soft">(toi)</span>}
                {m.is_admin && (
                  <Crown
                    className="ml-1.5 inline size-4 text-christmas-gold"
                    strokeWidth={2.6}
                    aria-label="administrateur"
                  />
                )}
              </p>
              {open && (
                <p
                  className={cn(
                    'text-[13px]',
                    m.has_riddle ? 'text-christmas-green' : 'text-ink-soft',
                  )}
                >
                  {m.has_riddle ? 'Énigme prête' : 'Énigme à écrire'}
                </p>
              )}
            </div>
            {d.is_admin && open && !m.is_me && m.user_id !== user?.id && (
              <ConfirmBtn
                tone="quiet"
                size="sm"
                confirmLabel="Retirer ?"
                aria-label={`Retirer ${m.name}`}
                onConfirm={async () => {
                  await api('DELETE', `/api/families/${d.family.id}/members/${m.id}`)
                  toast(`${m.name} a été retiré·e de la famille.`)
                  reload()
                }}
              >
                <X className="size-4" strokeWidth={2.4} />
              </ConfirmBtn>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}
