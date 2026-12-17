import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { SearchX } from 'lucide-react'
import { PageLoader } from '@/components/AuthProvider'
import { useToast } from '@/components/Toaster'
import { Btn, Card, Empty } from '@/components/kit'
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
          {error}{' '}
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
      toast(`Famille rejointe : ${invite.name}`)
      navigate(`/familles/${r.id}`)
    } catch (e) {
      toast((e as Error).message, { tone: 'error' })
      setBusy(false)
    }
  }

  return (
    <Card className="mx-auto max-w-lg animate-rise">
      <h1 className="retro-title-card text-3xl font-black">{invite.name}</h1>
      <p className="mt-1 text-sm text-ink-soft">
        {invite.event_label} · {frDate(invite.event_date)} · {invite.member_count} déjà inscrit
        {invite.member_count > 1 ? 's' : ''}
      </p>
      <div className="mt-3">
        {invite.status !== 'open' ? (
          <p className="border-2 border-christmas-red bg-christmas-red/8 p-2 text-sm font-medium text-christmas-red">
            Inscriptions fermées. L’administrateur peut annuler le tirage pour t’ajouter.
          </p>
        ) : invite.already_member ? (
          <Btn tone="ghost" size="lg" onClick={() => navigate(`/familles/${invite.id}`)}>
            Voir la famille
          </Btn>
        ) : (
          <Btn size="lg" loading={busy} onClick={join}>
            Rejoindre
          </Btn>
        )}
      </div>
    </Card>
  )
}
