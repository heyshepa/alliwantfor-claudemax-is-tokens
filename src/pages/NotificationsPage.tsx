import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { BellOff, BellRing, CheckCheck } from 'lucide-react'
import { PageLoader, useAuth } from '@/components/AuthProvider'
import { useToast } from '@/components/Toaster'
import { Btn, Card, Empty } from '@/components/kit'
import { api, stripEmoji, type Notification } from '@/lib/api'
import { cn } from '@/lib/utils'

function ago(sqlUtc: string) {
  const t = new Date(sqlUtc.replace(' ', 'T') + 'Z').getTime()
  const m = Math.round((Date.now() - t) / 60000)
  if (m < 1) return 'à l’instant'
  if (m < 60) return `il y a ${m} min`
  const h = Math.round(m / 60)
  if (h < 24) return `il y a ${h} h`
  return `il y a ${Math.round(h / 24)} j`
}

export function NotificationsPage() {
  const { refresh, unread } = useAuth()
  const toast = useToast()
  const [rows, setRows] = useState<Notification[] | null>(null)
  const [perm, setPerm] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'denied',
  )
  useEffect(() => {
    api<Notification[]>('GET', '/api/notifications').then(setRows)
  }, [unread])
  if (!rows) return <PageLoader />

  const markRead = async () => {
    await api('POST', '/api/notifications/read')
    setRows(rows.map((r) => ({ ...r, is_read: true })))
    refresh()
    toast('Tout est marqué comme lu.')
  }

  return (
    <div className="mx-auto max-w-3xl animate-rise">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-5xl font-bold tracking-[-0.02em] text-white sm:text-6xl">
          Notifications
        </h1>
        <div className="flex gap-2">
          {perm === 'default' && (
            <Btn
              tone="gold"
              onClick={async () => {
                const p = await Notification.requestPermission()
                setPerm(p)
                if (p === 'granted') toast('Le navigateur te préviendra des nouveautés.')
              }}
            >
              <BellRing className="size-4" strokeWidth={2.4} /> Activer les alertes du navigateur
            </Btn>
          )}
          {rows.some((r) => !r.is_read) && (
            <Btn
              tone="quiet"
              className="text-moon hover:bg-white/8 hover:text-white"
              onClick={markRead}
            >
              <CheckCheck className="size-4" strokeWidth={2.4} /> Tout marquer comme lu
            </Btn>
          )}
        </div>
      </header>
      <Card className="p-2 sm:p-3">
        {rows.length ? (
          <ul>
            {rows.map((n) => (
              <li key={n.id}>
                <Link
                  to={n.link ?? '#'}
                  className={cn(
                    'flex items-start gap-3 rounded-2xl px-4 py-3.5 transition-colors hover:bg-ink/4',
                    !n.is_read && 'bg-christmas-gold/10',
                  )}
                >
                  <span
                    className={cn(
                      'mt-2 size-2 shrink-0 rounded-full',
                      n.is_read ? 'bg-transparent' : 'bg-christmas-red',
                    )}
                  />
                  <span className="flex-1">
                    <span className={cn('block', !n.is_read && 'font-semibold')}>
                      {stripEmoji(n.message)}
                    </span>
                    <span className="text-[13px] text-ink-soft">{ago(n.created_at)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-5">
            <Empty icon={BellOff} title="Rien de neuf sous le sapin">
              Tu seras prévenu ici quand le tirage aura lieu, quand ton énigme sera résolue ou quand
              ton cadeau sera prêt.
            </Empty>
          </div>
        )}
      </Card>
    </div>
  )
}
