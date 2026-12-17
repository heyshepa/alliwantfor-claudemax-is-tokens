import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, Eye, Lightbulb } from 'lucide-react'
import { PageLoader } from '@/components/AuthProvider'
import { useToast } from '@/components/Toaster'
import { Btn, Card, ErrorText, Label, RIDDLE_ICONS } from '@/components/kit'
import { RiddleView, caesar } from '@/components/RiddleView'
import {
  api,
  type FamilyDetail,
  type RiddlePublic,
  type RiddleTemplate,
  type RiddleType,
  type RiddleTypeInfo,
} from '@/lib/api'
import { cn } from '@/lib/utils'

type Form = Record<string, string>

export function RiddleEditorPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [types, setTypes] = useState<RiddleTypeInfo[]>([])
  const [fam, setFam] = useState<FamilyDetail | null>(null)
  const [type, setType] = useState<RiddleType>('coin_du_feu')
  const [form, setForm] = useState<Form>({ title: '', hint: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api<RiddleTypeInfo[]>('GET', '/api/riddle-types').then(setTypes)
    api<FamilyDetail>('GET', `/api/families/${id}`).then((d) => {
      setFam(d)
      const r = d.me?.riddle
      if (r) {
        // On reprend tout sauf la solution, qui n'est jamais renvoyée par le serveur
        setType(r.type)
        const p = r.public
        setForm({
          title: r.title,
          hint: r.hint,
          question: p.question ?? '',
          clue: p.clue ?? '',
          rebus: p.rebus ?? '',
          ...Object.fromEntries((p.clues ?? []).map((c, i) => [`clue${i + 1}`, c])),
          ...(r.type === 'quiz_traineau'
            ? Object.fromEntries((p.options ?? []).map((o, i) => [`opt${i + 1}`, o]))
            : {}),
        })
      }
    })
  }, [id])

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))
  const applyTemplate = (t: RiddleTemplate) => {
    setForm((f) => ({
      ...f,
      title: f.title || t.name,
      ...(t.question ? { question: t.question } : {}),
      ...(t.clue ? { clue: t.clue } : {}),
      ...(t.rebus ? { rebus: t.rebus } : {}),
      ...(t.clues
        ? Object.fromEntries([1, 2, 3, 4, 5].map((i) => [`clue${i}`, t.clues![i - 1] ?? '']))
        : {}),
    }))
    toast(`Modèle « ${t.name} » appliqué.`)
  }

  const preview = useMemo<RiddlePublic>(() => {
    switch (type) {
      case 'lettres_givrees': {
        const w = (form.word ?? '').replace(/[\s-]/g, '').toUpperCase()
        return {
          letters: w.split('').sort().join(' ') || 'M O T',
          length: w.length,
          clue: form.clue,
        }
      }
      case 'parchemin_chiffre':
        return {
          cipher:
            caesar(
              (form.message ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase(),
              Number(form.shift) || 0,
            ) || '…',
          clue: form.clue,
        }
      case 'coffre_a_jouets':
        return { clues: [1, 2, 3, 4, 5].map((i) => form[`clue${i}`]).filter(Boolean) }
      default:
        return {
          question: form.question || 'Ta question apparaîtra ici.',
          rebus: form.rebus,
          clue: form.clue,
        }
    }
  }, [type, form])

  if (!fam || !types.length) return <PageLoader />
  if (fam.family.status !== 'open')
    return (
      <Card className="mx-auto max-w-lg">
        <p className="font-mono text-xl font-black uppercase">Tirage effectué</p>
        <p className="mt-1 text-ink-soft">Énigme verrouillée.</p>
        <Link to={`/familles/${id}`} className="mt-4 inline-block font-semibold text-christmas-red">
          Retour à la famille
        </Link>
      </Card>
    )

  const info = types.find((t) => t.key === type)!
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('PUT', `/api/families/${id}/my-riddle`, { ...form, type })
      toast('Énigme enregistrée.')
      navigate(`/familles/${id}`)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="animate-rise">
      <Link
        to={`/familles/${id}`}
        className="mb-2 inline-flex items-center gap-1.5 text-sm font-semibold text-moon hover:text-white"
      >
        <ArrowLeft className="size-4" strokeWidth={2.4} /> {fam.family.name}
      </Link>
      <h1 className="retro-title text-3xl leading-none font-black sm:text-4xl">Mon énigme</h1>

      <div
        role="radiogroup"
        aria-label="Forme d'énigme"
        className="my-3 grid grid-cols-2 gap-1 lg:grid-cols-3"
      >
        {types.map((t) => {
          const Icon = RIDDLE_ICONS[t.key]
          const active = t.key === type
          return (
            <button
              key={t.key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setType(t.key)}
              className={cn(
                'flex items-center gap-2 border-2 border-christmas-gold p-2 text-left outline-none hover:bg-white/10 focus-visible:outline-4 focus-visible:outline-christmas-gold',
                active ? 'retro-card' : 'bg-white/6 text-christmas-snow hover:bg-white/10',
              )}
            >
              <Icon
                className={cn(
                  'size-5 shrink-0',
                  active ? 'text-christmas-red' : 'text-christmas-gold',
                )}
                strokeWidth={2.4}
              />
              <span className="font-mono text-sm leading-tight font-black uppercase">
                {t.label}
              </span>
            </button>
          )
        })}
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.2fr_1fr]">
        <Card>
          <form onSubmit={submit} className="grid gap-2">
            {info.templates.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 flex items-center gap-1.5 text-sm font-semibold text-ink-soft">
                  <Lightbulb className="size-4 text-christmas-gold" strokeWidth={2.6} /> Modèles
                </span>
                {info.templates.map((t) => (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => applyTemplate(t)}
                    className="border border-ink/50 bg-white/60 px-2 py-1 font-mono text-xs font-bold uppercase hover:border-christmas-gold"
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            )}
            <Label label="Titre">
              <input
                className="field"
                required
                maxLength={80}
                placeholder="Le mystère du sapin penché"
                value={form.title}
                onChange={set('title')}
              />
            </Label>
            <TypeFields type={type} form={form} set={set} setForm={setForm} />
            <Label label="Indice de secours" hint="(montré après 3 erreurs)">
              <input
                className="field"
                maxLength={300}
                value={form.hint ?? ''}
                onChange={set('hint')}
              />
            </Label>
            {fam.me?.riddle && (
              <p className="border border-christmas-gold bg-christmas-gold/15 px-2 py-1 text-sm">
                Pour modifier : ressaisis la solution.
              </p>
            )}
            <ErrorText>{error}</ErrorText>
            <Btn size="lg" loading={busy} className="justify-self-start">
              Enregistrer
            </Btn>
          </form>
        </Card>
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <p className="mb-1 flex items-center gap-2 font-mono text-sm font-black text-moon uppercase">
            <Eye className="size-4" strokeWidth={2.4} /> Aperçu
          </p>
          <Card>
            <p className="mb-1 text-[13px] font-medium text-ink-soft">{info.label}</p>
            <p className="mb-2 font-display text-xl font-bold">« {form.title || 'Sans titre'} »</p>
            <RiddleView type={type} pub={preview} />
            {type === 'quiz_traineau' && (
              <ul className="mt-2 grid gap-1">
                {[1, 2, 3, 4]
                  .map((i) => form[`opt${i}`])
                  .filter(Boolean)
                  .map((o, i) => (
                    <li key={i} className="border border-ink/30 px-2 py-1">
                      {o}
                    </li>
                  ))}
              </ul>
            )}
          </Card>
        </aside>
      </div>
    </div>
  )
}

function TypeFields({
  type,
  form,
  set,
  setForm,
}: {
  type: RiddleType
  form: Form
  set: (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void
  setForm: React.Dispatch<React.SetStateAction<Form>>
}) {
  const v = (k: string) => form[k] ?? ''
  switch (type) {
    case 'coin_du_feu':
      return (
        <>
          <Label label="La devinette">
            <textarea
              className="min-h-28 field resize-y"
              required
              maxLength={1200}
              value={v('question')}
              onChange={set('question')}
            />
          </Label>
          <Answer value={v('answer')} onChange={set('answer')} />
        </>
      )
    case 'quiz_traineau':
      return (
        <>
          <Label label="La question">
            <input
              className="field"
              required
              maxLength={600}
              value={v('question')}
              onChange={set('question')}
            />
          </Label>
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-semibold">
              Propositions{' '}
              <span className="font-normal text-ink-soft">
                (choisis la bonne avec le rond, l’ordre sera mélangé)
              </span>
            </legend>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <label className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-full border-2 border-ink/25 transition-colors has-checked:border-christmas-green has-checked:bg-christmas-green has-focus-visible:ring-4 has-focus-visible:ring-christmas-gold/40">
                  <input
                    type="radio"
                    name="correct"
                    className="peer sr-only"
                    checked={form.correct === String(i)}
                    onChange={() => setForm((f) => ({ ...f, correct: String(i) }))}
                    aria-label={`Proposition ${i} correcte`}
                  />
                  <span className="size-2 scale-0 rounded-full bg-white transition-transform duration-200 ease-(--ease-back-out) peer-checked:scale-100" />
                </label>
                <input
                  className="field"
                  maxLength={120}
                  required={i < 4}
                  placeholder={`Proposition ${i}${i === 4 ? ' (facultative)' : ''}`}
                  value={v(`opt${i}`)}
                  onChange={set(`opt${i}`)}
                />
              </div>
            ))}
          </fieldset>
        </>
      )
    case 'lettres_givrees':
      return (
        <>
          <Label label="Le mot à retrouver" hint="(4 à 30 lettres)">
            <input
              className="field"
              required
              maxLength={30}
              autoComplete="off"
              value={v('word')}
              onChange={set('word')}
            />
          </Label>
          <Label label="Un indice pour orienter">
            <input className="field" maxLength={300} value={v('clue')} onChange={set('clue')} />
          </Label>
        </>
      )
    case 'parchemin_chiffre':
      return (
        <>
          <Label label="Le message en clair">
            <input
              className="field"
              required
              maxLength={200}
              autoComplete="off"
              value={v('message')}
              onChange={set('message')}
            />
          </Label>
          <Label label="Décalage" hint="(1 à 25 lettres)">
            <input
              className="field w-28"
              type="number"
              required
              min={1}
              max={25}
              value={v('shift')}
              onChange={set('shift')}
            />
          </Label>
          <Label label="L’indice sur le décalage">
            <input
              className="field"
              required
              maxLength={300}
              value={v('clue')}
              onChange={set('clue')}
            />
          </Label>
        </>
      )
    case 'rebus_flocons':
      return (
        <>
          <Label label="Le rébus" hint="(emojis, syllabes, +)">
            <input
              className="field text-xl"
              required
              maxLength={200}
              value={v('rebus')}
              onChange={set('rebus')}
            />
          </Label>
          <Answer value={v('answer')} onChange={set('answer')} />
          <Label label="Un indice de contexte">
            <input className="field" maxLength={300} value={v('clue')} onChange={set('clue')} />
          </Label>
        </>
      )
    case 'coffre_a_jouets':
      return (
        <>
          {[1, 2, 3, 4, 5].map((i) => (
            <Label key={i} label={`Indice ${i}`} hint={i > 3 ? '(facultatif)' : undefined}>
              <input
                className="field"
                required={i <= 3}
                maxLength={250}
                value={v(`clue${i}`)}
                onChange={set(`clue${i}`)}
              />
            </Label>
          ))}
          <Label label="Le code" hint="(un chiffre par indice, dans l’ordre)">
            <input
              className="field w-40 font-mono tracking-[0.4em]"
              required
              inputMode="numeric"
              maxLength={5}
              autoComplete="off"
              value={v('code')}
              onChange={set('code')}
            />
          </Label>
        </>
      )
  }
}

function Answer({
  value,
  onChange,
}: {
  value: string
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}) {
  return (
    <Label label="La réponse attendue" hint="(majuscules, accents et espaces ignorés)">
      <input
        className="field"
        required
        maxLength={120}
        autoComplete="off"
        value={value}
        onChange={onChange}
      />
    </Label>
  )
}
