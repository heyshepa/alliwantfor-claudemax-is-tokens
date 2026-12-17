import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { MailOpen, SearchX } from 'lucide-react'
import { PageLoader } from '@/components/AuthProvider'
import { useToast } from '@/components/Toaster'
import { Btn, Card, Empty, IconTile } from '@/components/kit'
import { api, frDate } from '@/lib/api'

type Invite = {
  id: number
  name: string
  event_label: string
  event_date: string
  status: string
  member_count: number
  already_member: boolean
}

export function JoinPage() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [invite, setInvite] = useState<Invite | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api<Invite>('GET', `/api/invite/${encodeURIComponent(code)}`).then(setInvite, (e) =>
      setError(e.message),
    )
  }, [code])

  if (error)
    return (
      <Card className="mx-auto max-w-lg">
        <Empty icon={SearchX} title="Invitation introuvable">
          {error} Vérifie le code auprès de l’organisateur.{' '}
          <Link to="/familles" className="font-semibold text-christmas-red">
            Retour à mes familles
          </Link>
        </Empty>
      </Card>
    )
  if (!invite) return <PageLoader />

  const join = async () => {
    setBusy(true)
    try {
      const r = await api<{ id: number }>('POST', `/api/invite/${encodeURIComponent(code)}/join`)
      toast(`Bienvenue dans « ${invite.name} ». Écris vite ton énigme.`)
      navigate(`/familles/${r.id}`)
    } catch (e) {
      toast((e as Error).message, { tone: 'error' })
      setBusy(false)
    }
  }

  return (
    <Card className="mx-auto max-w-lg animate-rise">
      <IconTile icon={MailOpen} tone="gold" />
      <p className="mt-5 text-sm font-medium text-ink-soft">Tu es invité·e à</p>
      <h1 className="font-display text-4xl font-bold tracking-tight">{invite.name}</h1>
      <p className="mt-2 text-ink-soft">
        {invite.event_label} · {frDate(invite.event_date)} · {invite.member_count} déjà inscrit
        {invite.member_count > 1 ? 's' : ''}
      </p>
      <div className="mt-7">
        {invite.status !== 'open' ? (
          <p className="rounded-xl bg-christmas-red/8 p-3.5 text-sm font-medium text-christmas-red">
            Le tirage a déjà eu lieu, les inscriptions sont fermées. Demande à l’administrateur
            d’annuler le tirage pour t’ajouter.
          </p>
        ) : invite.already_member ? (
          <Btn tone="ghost" size="lg" onClick={() => navigate(`/familles/${invite.id}`)}>
            Tu fais déjà partie de cette famille
          </Btn>
        ) : (
          <Btn size="lg" loading={busy} onClick={join}>
            Rejoindre la famille
          </Btn>
        )}
      </div>
    </Card>
  )
}
