// Client de l'API (server/). Les secrets restent côté serveur : le front n'affiche que ce qu'il reçoit.

export class ApiError extends Error {
  status: number
  data: Record<string, unknown>
  constructor(message: string, status: number, data: Record<string, unknown>) {
    super(message)
    this.status = status
    this.data = data
  }
}

export async function api<T>(method: string, url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  })
  let data: Record<string, unknown> = {}
  try {
    data = await r.json()
  } catch {
    throw new ApiError(
      "Le serveur ne répond pas. L'API est-elle lancée (npm run dev:api) ?",
      r.status,
      {},
    )
  }
  if (!r.ok) throw new ApiError(String(data.error ?? 'Erreur inattendue.'), r.status, data)
  return data as T
}

// Les messages du serveur commencent souvent par un emoji : on l'enlève à l'affichage.
export const stripEmoji = (s: string) =>
  s.replace(/^[\p{Extended_Pictographic}\p{Emoji_Component}️‍\s]+/u, '')

export type User = { id: number; name: string; email: string; is_superadmin: boolean }
export type Interest = { id: number; label: string; emoji: string }

export type FamilySummary = {
  id: number
  name: string
  event_label: string
  event_date: string
  budget: string | null
  status: 'open' | 'drawn'
  member_count: number
  is_admin: boolean
}
export type Archive = {
  id: number
  name: string
  event_label: string
  event_date: string
  member_count: number
}

export type RiddleType =
  | 'coin_du_feu'
  | 'quiz_traineau'
  | 'lettres_givrees'
  | 'parchemin_chiffre'
  | 'rebus_flocons'
  | 'coffre_a_jouets'

export type RiddlePublic = {
  question?: string
  options?: string[]
  letters?: string
  clue?: string
  length?: number
  cipher?: string
  rebus?: string
  clues?: string[]
  digits?: number
}

export type RiddleTemplate = {
  name: string
  question?: string
  clue?: string
  rebus?: string
  clues?: string[]
}
export type RiddleTypeInfo = {
  key: RiddleType
  label: string
  icon: string
  pitch: string
  templates: RiddleTemplate[]
}

export type Alert = { level: 'bad' | 'warn'; member_id: number | null; text: string }

export type FamilyDetail = {
  family: {
    id: number
    name: string
    event_label: string
    event_date: string
    budget: string | null
    status: 'open' | 'drawn'
    admin_id: number
  }
  is_admin: boolean
  members: {
    id: number
    user_id: number
    name: string
    has_riddle: boolean
    is_admin: boolean
    is_me: boolean
  }[]
  me: null | {
    member_id: number
    wish_note: string
    interests: number[]
    exclusions: number[]
    riddle: null | { type: RiddleType; title: string; hint: string; public: RiddlePublic }
    incoming?: null | {
      title: string
      type: RiddleType
      solved: boolean
      attempts: number
      gift_ready: boolean
    }
    mission?: null | {
      solved: boolean
      attempts: number
      gift_ready: boolean
      receiver: null | { name: string; wish_note: string; interests: Interest[] }
    }
  }
  admin?: {
    invite_code: string
    diagnostic?: {
      feasible: boolean
      enough_members: boolean
      missing_riddles: string[]
      alerts: Alert[]
    }
    can_draw?: boolean
    progress?: { total: number; solved: number; gifts_ready: number }
  }
}

export type Quest = {
  type: RiddleType
  type_label: string
  title: string
  public: RiddlePublic
  attempts: number
  wait_seconds: number
  hint: string | null
  has_hint: boolean
  solved: boolean
  correct?: boolean
  /** fin du compte à rebours (ms depuis 1970), sur certaines énigmes seulement */
  deadline?: number
}

export type Notification = {
  id: number
  message: string
  link: string | null
  is_read: boolean
  created_at: string
}

export type AdminData = {
  stats: { users: number; families: number; members: number; assignments: number; solved: number }
  families: {
    id: number
    name: string
    event_label: string
    event_date: string
    status: 'open' | 'drawn'
    admin_name: string
    member_count: number
    solved: number
  }[]
  archives: (Archive & { archived_at: string })[]
  interests: Interest[]
  users: (User & { created_at: string })[]
}

const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
]
export function frDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}
export function daysUntil(iso: string) {
  const t = new Date(iso + 'T00:00:00')
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return Math.round((t.getTime() - now.getTime()) / 864e5)
}
export function countdownLabel(iso: string) {
  const n = daysUntil(iso)
  if (n > 1) return `J-${n}`
  if (n === 1) return 'Demain'
  if (n === 0) return "C'est aujourd'hui"
  return 'Passé'
}
export const todayIso = () => new Date().toISOString().slice(0, 10)
