import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Lightbulb, PartyPopper } from 'lucide-react'
import { PageLoader } from '@/components/AuthProvider'
import { useToast } from '@/components/Toaster'
import { Btn, Card, RIDDLE_ICONS } from '@/components/kit'
import { RiddleView } from '@/components/RiddleView'
import { api, ApiError, type Quest } from '@/lib/api'
import { cn } from '@/lib/utils'

export function QuestPage() {
  const { id } = useParams()
  const toast = useToast()
  const [q, setQ] = useState<Quest | null>(null)
  const [error, setError] = useState('')
  const [answer, setAnswer] = useState('')
  const [choice, setChoice] = useState<number | null>(null)
  const [digits, setDigits] = useState<string[]>([])
  const [wrong, setWrong] = useState(0)
  const [wait, setWait] = useState(0)
  const [busy, setBusy] = useState(false)
  const digitRefs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    api<Quest>('GET', `/api/families/${id}/quest`).then(
      (r) => {
        setQ(r)
        setWait(r.wait_seconds)
        setDigits(Array(r.public.digits ?? 0).fill(''))
      },
      (e) => setError(e.message),
    )
  }, [id])
  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  if (error)
    return (
      <Card className="mx-auto max-w-lg">
        <p className="font-display text-2xl font-bold">Pas encore d’énigme</p>
        <p className="mt-2 text-ink-soft">{error}</p>
        <Link to={`/familles/${id}`} className="mt-4 inline-block font-semibold text-christmas-red">
          Retour à la famille
        </Link>
      </Card>
    )
  if (!q) return <PageLoader />
  const Icon = RIDDLE_ICONS[q.type]

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const body =
        q.type === 'quiz_traineau'
          ? { choice }
          : { answer: q.type === 'coffre_a_jouets' ? digits.join('') : answer }
      const r = await api<Quest>('POST', `/api/families/${id}/quest/answer`, body)
      setQ(r)
      setWait(r.wait_seconds)
      if (r.correct) {
        window.dispatchEvent(new Event('santa:sleigh'))
      } else {
        setWrong((w) => w + 1)
        if (r.hint && !q.hint) toast('Un indice de secours vient d’apparaître.')
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) setWait(Number(err.data.wait_seconds) || 5)
      else toast((err as Error).message, { tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const ready =
    q.type === 'quiz_traineau'
      ? choice !== null
      : q.type === 'coffre_a_jouets'
        ? digits.every((d) => d)
        : answer.trim().length > 0

  return (
    <div className="mx-auto max-w-2xl animate-rise">
      <Link
        to={`/familles/${id}`}
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-moon hover:text-white"
      >
        <ArrowLeft className="size-4" strokeWidth={2.4} /> Retour à la famille
      </Link>
      <Card className={cn('relative overflow-hidden', q.solved && 'ring-4 ring-christmas-gold/60')}>
        <p className="flex items-center gap-2 text-sm font-semibold text-christmas-red">
          <Icon className="size-4" strokeWidth={2.6} /> {q.type_label}
        </p>
        <h1 className="mt-2 mb-7 retro-title-card text-4xl leading-tight font-black">
          « {q.title} »
        </h1>
        <RiddleView type={q.type} pub={q.public} />

        {q.solved ? (
          <div className="mt-8 grid animate-pop justify-items-start gap-3 glow-gold rounded-2xl p-6">
            <PartyPopper className="size-8" strokeWidth={2.2} />
            <p className="font-display text-3xl font-bold">Énigme résolue</p>
            <p className="max-w-prose">
              Ton père Noël vient d’être prévenu : il sait désormais à qui il offre. Qui est-il ?
              Réponse au pied du sapin.
            </p>
            <Link
              to={`/familles/${id}`}
              className="mt-2 inline-flex h-11 items-center rounded-none border-2 border-christmas-night bg-ink px-5 font-mono font-bold text-white uppercase shadow-[4px_4px_0_var(--color-christmas-red)]"
            >
              Retour à la famille
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-8 grid gap-4" key={wrong}>
            {q.type === 'quiz_traineau' ? (
              <div role="radiogroup" className="grid gap-2">
                {q.public.options!.map((o, i) => (
                  <label
                    key={i}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3.5 font-medium transition-[background-color,border-color] duration-200 has-focus-visible:ring-4 has-focus-visible:ring-christmas-gold/40',
                      choice === i
                        ? 'border-christmas-red bg-christmas-red/8'
                        : 'border-ink/12 bg-white/50 hover:border-ink/30',
                    )}
                  >
                    <input
                      type="radio"
                      name="choice"
                      className="sr-only"
                      checked={choice === i}
                      onChange={() => setChoice(i)}
                    />
                    <span
                      className={cn(
                        'grid size-5 shrink-0 place-items-center rounded-full border-2',
                        choice === i ? 'border-christmas-red' : 'border-ink/25',
                      )}
                    >
                      {choice === i && (
                        <span className="size-2.5 animate-pop rounded-full bg-christmas-red" />
                      )}
                    </span>
                    {o}
                  </label>
                ))}
              </div>
            ) : q.type === 'coffre_a_jouets' ? (
              <div className="flex gap-2.5" aria-label="Code du coffre">
                {digits.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => {
                      digitRefs.current[i] = el
                    }}
                    className="h-16 field w-14 text-center font-display text-3xl font-bold"
                    inputMode="numeric"
                    maxLength={1}
                    aria-label={`Chiffre ${i + 1}`}
                    value={d}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(-1)
                      const n = [...digits]
                      n[i] = val
                      setDigits(n)
                      if (val) digitRefs.current[i + 1]?.focus()
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Backspace' && !digits[i]) digitRefs.current[i - 1]?.focus()
                    }}
                  />
                ))}
              </div>
            ) : (
              <input
                className="h-13 field text-lg"
                autoFocus
                autoComplete="off"
                placeholder="Ta réponse"
                aria-label="Ta réponse"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
              />
            )}

            {wrong > 0 && (
              <p
                role="alert"
                className="animate-shake rounded-xl bg-christmas-red/8 px-3.5 py-2.5 text-sm font-semibold text-christmas-red"
              >
                Raté, le coffre reste gelé. Essaie encore.
              </p>
            )}
            {q.hint && (
              <p className="flex gap-2.5 rounded-xl bg-christmas-gold/18 px-3.5 py-3 text-sm">
                <Lightbulb
                  className="mt-0.5 size-4 shrink-0 text-[oklch(0.55_0.12_75)]"
                  strokeWidth={2.6}
                />
                <span>
                  <b>Indice de secours :</b> {q.hint}
                </span>
              </p>
            )}
            <div className="flex flex-wrap items-center gap-4">
              <Btn size="lg" loading={busy} disabled={!ready || wait > 0}>
                {wait > 0 ? `Les rennes soufflent… ${wait} s` : 'Proposer'}
              </Btn>
              <span className="text-sm text-ink-soft tabular-nums">
                {q.attempts} tentative{q.attempts > 1 ? 's' : ''}
                {q.has_hint &&
                  !q.hint &&
                  ` · un indice après ${Math.max(0, 3 - q.attempts)} erreur${3 - q.attempts > 1 ? 's' : ''} de plus`}
              </span>
            </div>
          </form>
        )}
      </Card>
    </div>
  )
}
