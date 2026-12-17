// API Super Secret Santa. Toute la logique sensible vit ici :
// le résultat du tirage et les solutions d'énigmes ne sont jamais envoyés au navigateur
// tant que l'énigme n'est pas résolue. Voir la section API du README.md pour la liste des routes.
import path from 'node:path'
import fs from 'node:fs'
import crypto from 'node:crypto'
import express from 'express'
import { db, tx } from './db.js'
import {
  hashPassword,
  verifyPassword,
  createSession,
  destroySession,
  loadUser,
  requireAuth,
  requireSuperadmin,
} from './auth.js'
import { computeDraw, diagnose, detested } from './draw.js'
import { TYPES, TEMPLATES, check, cooldownFor, DECOYS, DECOY_SECONDS } from './riddles.js'
import { notify, notifyMany } from './notify.js'

const PORT = Number(process.env.PORT || 3001)
const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '50kb' }))
app.use(loadUser)

// Anti-CSRF : toute écriture doit être un JSON (un formulaire d'un autre site ne peut pas en envoyer
// sans pré-vol CORS, que l'on n'autorise pas).
app.use('/api', (req, res, next) => {
  if (req.method !== 'GET' && !req.is('application/json'))
    return res.status(415).json({ error: 'Envoie du JSON (Content-Type: application/json).' })
  next()
})

// Les routes async renvoient leurs erreurs ici
const h = (fn) => (req, res, next) => {
  try {
    const r = fn(req, res, next)
    if (r && r.catch) r.catch(next)
  } catch (e) {
    next(e)
  }
}
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg })
const today = () => new Date().toISOString().slice(0, 10)
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))
const str = (s, max) =>
  String(s ?? '')
    .trim()
    .slice(0, max)

function inviteCode() {
  const words = ['SAPIN', 'RENNE', 'LUTIN', 'GIVRE', 'BUCHE', 'ETOILE', 'GUI', 'NEIGE']
  return `${words[crypto.randomInt(words.length)]}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
}

// ---------- Chargement famille + droits ----------
function loadFamily(req, res, next) {
  const fam = db.prepare('SELECT * FROM families WHERE id = ?').get(Number(req.params.id))
  if (!fam) return bad(res, 'Famille introuvable (peut-être déjà fondue après la fête).', 404)
  const me = db
    .prepare('SELECT * FROM members WHERE family_id = ? AND user_id = ?')
    .get(fam.id, req.user.id)
  if (!me && !req.user.is_superadmin)
    return bad(res, 'Tu ne fais pas partie de cette famille.', 403)
  req.fam = fam
  req.me = me
  req.isAdmin = fam.admin_id === req.user.id
  next()
}
function requireFamilyAdmin(req, res, next) {
  if (!req.isAdmin) return bad(res, "Seul l'administrateur de la famille peut faire ça.", 403)
  next()
}
function requireMember(req, res, next) {
  if (!req.me) return bad(res, 'Tu ne fais pas partie de cette famille.', 403)
  next()
}
function requireOpen(req, res, next) {
  if (req.fam.status !== 'open')
    return bad(res, 'Le tirage a déjà eu lieu : plus de modification possible.', 409)
  next()
}

const membersOf = (familyId) =>
  db
    .prepare(
      `SELECT m.id, m.user_id, u.name, m.wish_note,
        EXISTS(SELECT 1 FROM riddles r WHERE r.member_id = m.id) AS has_riddle,
        (SELECT COUNT(*) FROM member_interests mi WHERE mi.member_id = m.id) AS interest_count
       FROM members m JOIN users u ON u.id = m.user_id WHERE m.family_id = ? ORDER BY m.joined_at`,
    )
    .all(familyId)

function forbiddenSet(familyId) {
  const rows = db
    .prepare(
      `SELECT e.member_id, e.excluded_member_id FROM exclusions e
       JOIN members m ON m.id = e.member_id WHERE m.family_id = ?`,
    )
    .all(familyId)
  return new Set(rows.map((r) => `${r.member_id}>${r.excluded_member_id}`))
}

const interestsOf = (memberId) =>
  db
    .prepare(
      `SELECT i.id, i.label, i.emoji FROM member_interests mi JOIN interests i ON i.id = mi.interest_id
       WHERE mi.member_id = ? ORDER BY i.label`,
    )
    .all(memberId)

// ---------- Destruction automatique après l'événement ----------
function archiveAndDelete(fam) {
  const ids = db
    .prepare('SELECT user_id FROM members WHERE family_id = ?')
    .all(fam.id)
    .map((r) => r.user_id)
  tx(() => {
    db.prepare(
      `INSERT INTO archives(name, event_label, event_date, admin_id, member_user_ids, member_count)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(fam.name, fam.event_label, fam.event_date, fam.admin_id, JSON.stringify(ids), ids.length)
    db.prepare('DELETE FROM families WHERE id = ?').run(fam.id)
  })
  return ids
}
function purgeExpired() {
  const expired = db.prepare('SELECT * FROM families WHERE event_date < ?').all(today())
  for (const fam of expired) {
    const ids = archiveAndDelete(fam)
    notifyMany(
      ids,
      `🎄 La fête « ${fam.name} » est passée : la famille a fondu comme neige au soleil. Rendez-vous l'an prochain !`,
      '/familles',
    )
  }
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now())
  if (expired.length)
    console.log(`🧹 ${expired.length} famille(s) passée(s) archivée(s) et détruite(s)`)
}
purgeExpired()
setInterval(purgeExpired, 10 * 60 * 1000).unref()

// ================= AUTH =================
// Chaussette cachée : « Nicolas » est déjà pris, par le vrai (saint Nicolas, le 6 décembre).
const isNicolas = (name) =>
  /^(saint |st )?nicolas\b/.test(
    name
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/[-.\s]+/g, ' '),
  )

app.post(
  '/api/auth/register',
  h((req, res) => {
    const name = str(req.body.name, 40)
    const email = str(req.body.email, 120).toLowerCase()
    const password = String(req.body.password || '')
    if (!name) return bad(res, 'Indique ton prénom.')
    if (isNicolas(name))
      return bad(
        res,
        'Ce prénom est déjà pris : il n’y a qu’un seul Nicolas, et il passe le 6 décembre. Toi, tu n’es qu’un faux père Noël.',
        409,
      )
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return bad(res, 'E-mail invalide.')
    if (password.length < 6) return bad(res, 'Mot de passe : 6 caractères minimum.')
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email))
      return bad(res, 'Un compte existe déjà avec cet e-mail.', 409)
    // Le tout premier compte devient le Grand Lutin (super-admin)
    const first = db.prepare('SELECT COUNT(*) AS n FROM users').get().n === 0
    const r = db
      .prepare('INSERT INTO users(email, name, pass_hash, is_superadmin) VALUES (?, ?, ?, ?)')
      .run(email, name, hashPassword(password), first ? 1 : 0)
    createSession(res, Number(r.lastInsertRowid))
    addStat('account_registered', 1, Number(r.lastInsertRowid))
    res
      .status(201)
      .json({ user: { id: Number(r.lastInsertRowid), name, email, is_superadmin: first } })
  }),
)

app.post(
  '/api/auth/login',
  h((req, res) => {
    const email = str(req.body.email, 120).toLowerCase()
    const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email)
    if (!u || !verifyPassword(String(req.body.password || ''), u.pass_hash))
      return bad(res, 'E-mail ou mot de passe incorrect.', 401)
    createSession(res, u.id)
    addStat('account_login', 1, u.id)
    res.json({ user: { id: u.id, name: u.name, email: u.email, is_superadmin: !!u.is_superadmin } })
  }),
)

app.post('/api/auth/logout', (req, res) => {
  destroySession(req, res)
  res.json({ ok: true })
})

app.get('/api/me', (req, res) => {
  if (!req.user) return res.json({ user: null })
  const unread = db
    .prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(req.user.id).n
  const { id, name, email, is_superadmin } = req.user
  res.json({ user: { id, name, email, is_superadmin: !!is_superadmin }, unread })
})

// ================= RÉFÉRENTIELS =================
app.get('/api/interests', (_req, res) => {
  res.json(db.prepare('SELECT id, label, emoji FROM interests ORDER BY label').all())
})

app.get('/api/riddle-types', (_req, res) => {
  res.json(
    Object.entries(TYPES).map(([key, t]) => ({
      key,
      label: t.label,
      icon: t.icon,
      pitch: t.pitch,
      templates: TEMPLATES[key] || [],
    })),
  )
})

// Statistiques publiques : uniquement des totaux, jamais de noms ni de secrets du tirage.
const CLIENT_STAT_EVENTS = new Set([
  'page_view',
  'button_click',
  'link_click',
  'form_submit',
  'field_change',
  'choice_change',
  'time_home',
  'time_account',
  'time_families',
  'time_games',
  'time_extras',
  'egg_found',
  'gift_click',
  'gift_open',
  'envelope_open',
  'slot_spin',
  'hell_toggle',
  'star_click',
  'armory_open',
  'weapon_pick',
  'trinket_catch',
  'sleigh_summon',
  'advent_opened',
  'bunny_summon',
  'bunny_fire',
  'credits_music',
  'credits_sound',
  'credits_pause',
  'credits_fullscreen',
  'santa_shot',
  'santa_hit',
  'fouettard_shot',
  'fouettard_hit',
  'pole_game',
  'pole_gift',
  'casino_hand',
  'casino_chip',
  'casino_hit',
  'casino_stand',
  'casino_double',
  'casino_win',
  'casino_push',
  'casino_loss',
  'bunny_kill',
  'advent_open',
])
const SERVER_STAT_EVENTS = new Set([
  'account_registered',
  'account_login',
  'family_created',
  'family_joined',
  'family_edited',
  'family_deleted',
  'member_removed',
  'family_left',
  'family_relaunched',
  'profile_saved',
  'riddle_saved',
  'draw_launched',
  'draw_reset',
  'answer_submitted',
  'gift_status_saved',
  'calendar_downloaded',
  'kindness_sent',
  'reminder_sent',
  'notifications_read',
  'admin_action',
])
const STAT_EVENTS = new Set([...CLIENT_STAT_EVENTS, ...SERVER_STAT_EVENTS])
const addStat = (key, count = 1, userId = null) => {
  db.prepare(
    'INSERT INTO site_activity(key, count) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET count = count + excluded.count',
  ).run(key, count)
  if (userId)
    db.prepare(
      'INSERT INTO site_user_activity(user_id, key, count) VALUES (?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET count = count + excluded.count',
    ).run(userId, key, count)
}
// Une action métier n'est comptée que si l'API l'a effectivement acceptée.
const ACTION_ROUTES = [
  ['POST', /^\/api\/families$/, 'family_created'],
  ['POST', /^\/api\/invite\/[^/]+\/join$/, 'family_joined'],
  ['PUT', /^\/api\/families\/\d+$/, 'family_edited'],
  ['DELETE', /^\/api\/families\/\d+$/, 'family_deleted'],
  ['DELETE', /^\/api\/families\/\d+\/members\/\d+$/, 'member_removed'],
  ['POST', /^\/api\/families\/\d+\/leave$/, 'family_left'],
  ['POST', /^\/api\/archives\/\d+\/relaunch$/, 'family_relaunched'],
  ['PUT', /^\/api\/families\/\d+\/profile$/, 'profile_saved'],
  ['PUT', /^\/api\/families\/\d+\/my-riddle$/, 'riddle_saved'],
  ['POST', /^\/api\/families\/\d+\/draw$/, 'draw_launched'],
  ['POST', /^\/api\/families\/\d+\/reset-draw$/, 'draw_reset'],
  ['POST', /^\/api\/families\/\d+\/quest\/answer$/, 'answer_submitted'],
  ['POST', /^\/api\/families\/\d+\/gift-ready$/, 'gift_status_saved'],
  ['GET', /^\/api\/families\/\d+\/calendar\.ics$/, 'calendar_downloaded'],
  ['POST', /^\/api\/families\/\d+\/kindness\/\d+$/, 'kindness_sent'],
  ['POST', /^\/api\/families\/\d+\/remind$/, 'reminder_sent'],
  ['POST', /^\/api\/notifications\/read$/, 'notifications_read'],
]
app.use((req, res, next) => {
  res.on('finish', () => {
    if (res.statusCode < 200 || res.statusCode >= 300) return
    const action = ACTION_ROUTES.find(
      ([method, path]) => method === req.method && path.test(req.path),
    )
    const key =
      action?.[2] ||
      (req.path.startsWith('/api/admin/') && req.method !== 'GET' ? 'admin_action' : null)
    if (key === 'family_joined' && !res.locals.didJoin) return
    if (key) addStat(key, 1, req.user?.id)
  })
  next()
})
app.get('/api/stats', (req, res) => {
  const one = (sql) => db.prepare(sql).get().n || 0
  const mine = (sql) => db.prepare(sql).get(req.user.id).n || 0
  const activity = Object.fromEntries([...STAT_EVENTS].map((key) => [key, 0]))
  for (const row of db.prepare('SELECT key, count FROM site_activity').all())
    if (STAT_EVENTS.has(row.key)) activity[row.key] = row.count
  const myActivity = Object.fromEntries([...STAT_EVENTS].map((key) => [key, 0]))
  if (req.user)
    for (const row of db
      .prepare('SELECT key, count FROM site_user_activity WHERE user_id = ?')
      .all(req.user.id))
      if (STAT_EVENTS.has(row.key)) myActivity[row.key] = row.count
  res.json({
    community: {
      users: one('SELECT COUNT(*) AS n FROM users'),
      families: one('SELECT COUNT(*) AS n FROM families'),
      members: one('SELECT COUNT(*) AS n FROM members'),
      riddles: one('SELECT COUNT(*) AS n FROM riddles'),
      draws: one("SELECT COUNT(*) AS n FROM families WHERE status = 'drawn'"),
      attempts:
        one('SELECT COALESCE(SUM(attempts), 0) AS n FROM assignments') +
        one('SELECT COALESCE(SUM(attempts), 0) AS n FROM decoys'),
      solved: one('SELECT COUNT(*) AS n FROM assignments WHERE solved_at IS NOT NULL'),
      gifts_ready: one('SELECT COUNT(*) AS n FROM assignments WHERE gift_ready = 1'),
      notifications: one('SELECT COUNT(*) AS n FROM notifications'),
      archives: one('SELECT COUNT(*) AS n FROM archives'),
    },
    activity,
    mine: req.user
      ? {
          activity: myActivity,
          families: mine('SELECT COUNT(*) AS n FROM members WHERE user_id = ?'),
          organized: mine('SELECT COUNT(*) AS n FROM families WHERE admin_id = ?'),
          riddles: mine(
            'SELECT COUNT(*) AS n FROM riddles r JOIN members m ON m.id = r.member_id WHERE m.user_id = ?',
          ),
          attempts:
            mine(
              'SELECT COALESCE(SUM(a.attempts), 0) AS n FROM assignments a JOIN members m ON m.id = a.receiver_member_id WHERE m.user_id = ?',
            ) +
            mine(
              'SELECT COALESCE(SUM(d.attempts), 0) AS n FROM decoys d JOIN members m ON m.id = d.member_id WHERE m.user_id = ?',
            ),
          solved: mine(
            'SELECT COUNT(*) AS n FROM assignments a JOIN members m ON m.id = a.receiver_member_id WHERE m.user_id = ? AND a.solved_at IS NOT NULL',
          ),
          gifts_ready: mine(
            'SELECT COUNT(*) AS n FROM assignments a JOIN members m ON m.id = a.giver_member_id WHERE m.user_id = ? AND a.gift_ready = 1',
          ),
          notifications: mine('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ?'),
        }
      : null,
  })
})
app.post('/api/stats/event', (req, res) => {
  const key = req.body?.key
  if (!CLIENT_STAT_EVENTS.has(key)) return bad(res, 'Statistique inconnue.')
  const time = key.startsWith('time_')
  const amount = time ? Number(req.body?.amount) : 1
  if (!Number.isInteger(amount) || amount < 1 || amount > (time ? 30 : 1))
    return bad(res, 'Valeur de statistique invalide.')
  addStat(key, amount, req.user?.id)
  res.json({ ok: true })
})

// ================= FAMILLES =================
app.get('/api/families', requireAuth, (req, res) => {
  const families = db
    .prepare(
      `SELECT f.id, f.name, f.event_label, f.event_date, f.budget, f.status, f.admin_id,
        (SELECT COUNT(*) FROM members WHERE family_id = f.id) AS member_count
       FROM families f JOIN members m ON m.family_id = f.id
       WHERE m.user_id = ? ORDER BY f.event_date`,
    )
    .all(req.user.id)
    .map((f) => ({ ...f, is_admin: f.admin_id === req.user.id }))
  const archives = db
    .prepare(
      'SELECT id, name, event_label, event_date, member_count FROM archives WHERE admin_id = ? ORDER BY event_date DESC',
    )
    .all(req.user.id)
  res.json({ families, archives })
})

app.post(
  '/api/families',
  requireAuth,
  h((req, res) => {
    const name = str(req.body.name, 60)
    const event_label = str(req.body.event_label, 60) || 'Réveillon de Noël'
    const event_date = String(req.body.event_date || '')
    if (!name) return bad(res, 'Donne un nom à ta famille.')
    if (!isDate(event_date) || event_date < today())
      return bad(res, "La date de l'événement doit être aujourd'hui ou plus tard.")
    const id = tx(() => {
      const r = db
        .prepare(
          'INSERT INTO families(name, event_label, event_date, budget, admin_id, invite_code) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          name,
          event_label,
          event_date,
          str(req.body.budget, 30) || null,
          req.user.id,
          inviteCode(),
        )
      const fid = Number(r.lastInsertRowid)
      db.prepare('INSERT INTO members(family_id, user_id) VALUES (?, ?)').run(fid, req.user.id)
      return fid
    })
    res.status(201).json({ id })
  }),
)

// Aperçu d'une invitation (avant de rejoindre)
app.get('/api/invite/:code', requireAuth, (req, res) => {
  const fam = db
    .prepare(
      `SELECT f.id, f.name, f.event_label, f.event_date, f.status, f.invite_code,
        (SELECT COUNT(*) FROM members WHERE family_id = f.id) AS member_count
       FROM families f WHERE f.invite_code = ?`,
    )
    .get(String(req.params.code).toUpperCase().trim())
  if (!fam) return bad(res, "Code d'invitation inconnu.", 404)
  const already = !!db
    .prepare('SELECT 1 FROM members WHERE family_id = ? AND user_id = ?')
    .get(fam.id, req.user.id)
  res.json({ ...fam, already_member: already })
})

app.post(
  '/api/invite/:code/join',
  requireAuth,
  h((req, res) => {
    const fam = db
      .prepare('SELECT * FROM families WHERE invite_code = ?')
      .get(String(req.params.code).toUpperCase().trim())
    if (!fam) return bad(res, "Code d'invitation inconnu.", 404)
    if (fam.status !== 'open')
      return bad(res, 'Le tirage a déjà eu lieu : les inscriptions sont fermées.', 409)
    const exists = db
      .prepare('SELECT 1 FROM members WHERE family_id = ? AND user_id = ?')
      .get(fam.id, req.user.id)
    if (!exists) {
      db.prepare('INSERT INTO members(family_id, user_id) VALUES (?, ?)').run(fam.id, req.user.id)
      res.locals.didJoin = true
      notify(fam.admin_id, `👋 ${req.user.name} a rejoint « ${fam.name} ».`, `/familles/${fam.id}`)
    }
    res.json({ id: fam.id })
  }),
)

// Tout ce que l'utilisateur a le droit de voir sur une famille
app.get('/api/families/:id', requireAuth, loadFamily, (req, res) => {
  const { fam, me, isAdmin } = req
  const members = membersOf(fam.id)
  const out = {
    family: {
      id: fam.id,
      name: fam.name,
      event_label: fam.event_label,
      event_date: fam.event_date,
      budget: fam.budget,
      status: fam.status,
      admin_id: fam.admin_id,
      drawn_at: fam.drawn_at,
    },
    is_admin: isAdmin,
    members: members.map((m) => ({
      id: m.id,
      user_id: m.user_id,
      name: m.name,
      has_riddle: !!m.has_riddle,
      is_admin: m.user_id === fam.admin_id,
      is_me: me ? m.id === me.id : false,
    })),
    me: null,
  }
  if (me) {
    const riddle = db
      .prepare('SELECT type, title, hint, public_json, updated_at FROM riddles WHERE member_id = ?')
      .get(me.id)
    out.me = {
      member_id: me.id,
      wish_note: me.wish_note,
      interests: interestsOf(me.id).map((i) => i.id),
      // Mes refus : visibles par moi seul
      exclusions: db
        .prepare('SELECT excluded_member_id FROM exclusions WHERE member_id = ?')
        .all(me.id)
        .map((r) => r.excluded_member_id),
      // Mon énigme : jamais la solution, même pour son auteur
      riddle: riddle
        ? {
            type: riddle.type,
            title: riddle.title,
            hint: riddle.hint,
            public: JSON.parse(riddle.public_json),
            updated_at: riddle.updated_at,
          }
        : null,
    }
    const decoy = fam.status === 'drawn' ? decoyOf(me.id) : null
    if (decoy) {
      // Écarté du tirage : on lui montre exactement ce que voit un membre normal
      out.me.incoming = {
        title: DECOYS[decoy.riddle_idx].title,
        type: 'coin_du_feu',
        solved: false,
        attempts: decoy.attempts,
        gift_ready: false,
      }
      out.me.mission = { solved: false, attempts: 0, gift_ready: false, receiver: null }
    } else if (fam.status === 'drawn') {
      // L'énigme que je dois résoudre (sans dire qui l'a écrite)
      const inc = db
        .prepare(
          `SELECT a.solved_at, a.attempts, a.gift_ready, r.title, r.type FROM assignments a
                  JOIN riddles r ON r.member_id = a.giver_member_id WHERE a.receiver_member_id = ?`,
        )
        .get(me.id)
      out.me.incoming = inc
        ? {
            title: inc.title,
            type: inc.type,
            solved: !!inc.solved_at,
            attempts: inc.attempts,
            gift_ready: inc.solved_at ? !!inc.gift_ready : false,
          }
        : null
      // Ma mission de père Noël : le destinataire n'est révélé que si mon énigme est résolue
      const mis = db.prepare('SELECT * FROM assignments WHERE giver_member_id = ?').get(me.id)
      if (mis) {
        out.me.mission = {
          solved: !!mis.solved_at,
          attempts: mis.attempts,
          gift_ready: !!mis.gift_ready,
          receiver: null,
        }
        if (mis.solved_at) {
          const rec = db
            .prepare(
              'SELECT m.id, u.name, m.wish_note FROM members m JOIN users u ON u.id = m.user_id WHERE m.id = ?',
            )
            .get(mis.receiver_member_id)
          out.me.mission.receiver = {
            name: rec.name,
            wish_note: rec.wish_note,
            interests: interestsOf(rec.id),
          }
        }
      } else out.me.mission = null
    }
  }
  if (isAdmin) {
    out.admin = { invite_code: fam.invite_code }
    if (fam.status === 'open') {
      // Diagnostic anonyme : on dit qui risque de rester sans père Noël, jamais qui a refusé qui
      const fb = forbiddenSet(fam.id)
      const out_ = detested(
        members.map((m) => m.id),
        fb,
      )
      const ids = members.map((m) => m.id).filter((id) => !out_.has(id))
      const d = diagnose(ids, fb)
      const alerts = []
      for (const m of members.filter((x) => !out_.has(x.id))) {
        const santas = d.possibleSantas.get(m.id)
        const recv = d.possibleReceivers.get(m.id)
        if (ids.length >= 2 && santas === 0)
          alerts.push({
            level: 'bad',
            member_id: m.id,
            text: `Personne ne peut offrir de cadeau à ${m.name}.`,
          })
        else if (ids.length >= 3 && santas === 1)
          alerts.push({
            level: 'warn',
            member_id: m.id,
            text: `Un seul père Noël possible pour ${m.name}.`,
          })
        if (ids.length >= 2 && recv === 0)
          alerts.push({
            level: 'bad',
            member_id: null,
            text: `${m.name} a refusé d'offrir à tout le monde.`,
          })
      }
      out.admin.diagnostic = {
        feasible: d.feasible,
        enough_members: ids.length >= 3,
        missing_riddles: members.filter((m) => !m.has_riddle).map((m) => m.name),
        alerts,
      }
      out.admin.can_draw = d.feasible && ids.length >= 3 && members.every((m) => m.has_riddle)
    } else {
      const p = db
        .prepare(
          'SELECT COUNT(*) AS total, COUNT(solved_at) AS solved, SUM(gift_ready) AS ready FROM assignments WHERE family_id = ?',
        )
        .get(fam.id)
      const fakes = db.prepare('SELECT COUNT(*) AS n FROM decoys WHERE family_id = ?').get(fam.id).n
      out.admin.progress = { total: p.total + fakes, solved: p.solved, gifts_ready: p.ready || 0 }
    }
  }
  res.json(out)
})

// Mon profil dans la famille : envies, mot pour le père Noël, refus
app.put(
  '/api/families/:id/profile',
  requireAuth,
  loadFamily,
  requireMember,
  requireOpen,
  h((req, res) => {
    const { me, fam } = req
    const memberIds = new Set(membersOf(fam.id).map((m) => m.id))
    const validInterests = new Set(
      db
        .prepare('SELECT id FROM interests')
        .all()
        .map((r) => r.id),
    )
    const interests = [...new Set((req.body.interests || []).map(Number))].filter((i) =>
      validInterests.has(i),
    )
    const exclusions = [...new Set((req.body.exclusions || []).map(Number))].filter(
      (i) => i !== me.id && memberIds.has(i),
    )
    if (memberIds.size > 1 && exclusions.length >= memberIds.size - 1)
      return bad(
        res,
        "Tu ne peux pas refuser d'offrir à tout le monde : il faut bien un heureux élu !",
      )
    tx(() => {
      db.prepare('UPDATE members SET wish_note = ? WHERE id = ?').run(
        str(req.body.wish_note, 500),
        me.id,
      )
      db.prepare('DELETE FROM member_interests WHERE member_id = ?').run(me.id)
      for (const i of interests)
        db.prepare('INSERT INTO member_interests(member_id, interest_id) VALUES (?, ?)').run(
          me.id,
          i,
        )
      db.prepare('DELETE FROM exclusions WHERE member_id = ?').run(me.id)
      for (const x of exclusions)
        db.prepare('INSERT INTO exclusions(member_id, excluded_member_id) VALUES (?, ?)').run(
          me.id,
          x,
        )
    })
    res.json({ ok: true })
  }),
)

// Rédiger / modifier mon énigme
app.put(
  '/api/families/:id/my-riddle',
  requireAuth,
  loadFamily,
  requireMember,
  requireOpen,
  h((req, res) => {
    const type = String(req.body.type || '')
    if (!TYPES[type]) return bad(res, "Type d'énigme inconnu.")
    const title = str(req.body.title, 80)
    if (!title) return bad(res, 'Donne un titre à ton énigme.')
    let built
    try {
      built = TYPES[type].build(req.body)
    } catch (e) {
      if (e.userMessage) return bad(res, e.userMessage)
      throw e
    }
    db.prepare(
      `INSERT INTO riddles(member_id, type, title, public_json, answer_norm, hint, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(member_id) DO UPDATE SET type = excluded.type, title = excluded.title,
       public_json = excluded.public_json, answer_norm = excluded.answer_norm, hint = excluded.hint, updated_at = excluded.updated_at`,
    ).run(
      req.me.id,
      type,
      title,
      JSON.stringify(built.public),
      built.answer,
      str(req.body.hint, 300),
    )
    res.json({ ok: true, public: built.public })
  }),
)

// L'énigme de mon père Noël, à résoudre
function questState(asg, riddle) {
  const wait = Math.max(
    0,
    Math.ceil((asg.last_attempt_at || 0) / 1000 + cooldownFor(asg.attempts) - Date.now() / 1000),
  )
  const t = TYPES[riddle.type]
  return {
    type: riddle.type,
    type_label: t.label,
    icon: t.icon,
    title: riddle.title,
    public: JSON.parse(riddle.public_json),
    attempts: asg.attempts,
    wait_seconds: asg.solved_at ? 0 : wait,
    hint: asg.attempts >= 3 && riddle.hint ? riddle.hint : null,
    has_hint: !!riddle.hint,
    solved: !!asg.solved_at,
  }
}
const incomingOf = (memberId) =>
  db.prepare('SELECT * FROM assignments WHERE receiver_member_id = ?').get(memberId)

const decoyOf = (memberId) => db.prepare('SELECT * FROM decoys WHERE member_id = ?').get(memberId)
/** Fausse énigme : même forme qu'une vraie, plus un compte à rebours de 2 h dès la première ouverture. */
function decoyState(d) {
  const wait = Math.max(
    0,
    Math.ceil((d.last_attempt_at || 0) / 1000 + cooldownFor(d.attempts) - Date.now() / 1000),
  )
  const t = TYPES.coin_du_feu
  return {
    type: 'coin_du_feu',
    type_label: t.label,
    icon: t.icon,
    title: DECOYS[d.riddle_idx].title,
    public: { question: DECOYS[d.riddle_idx].question },
    attempts: d.attempts,
    wait_seconds: wait,
    hint: null,
    has_hint: false,
    solved: false,
    deadline: (d.revealed_at || Date.now()) + DECOY_SECONDS * 1000,
  }
}

app.get('/api/families/:id/quest', requireAuth, loadFamily, requireMember, (req, res) => {
  const decoy = req.fam.status === 'drawn' && decoyOf(req.me.id)
  if (decoy) {
    if (!decoy.revealed_at) {
      decoy.revealed_at = Date.now()
      db.prepare('UPDATE decoys SET revealed_at = ? WHERE member_id = ?').run(
        decoy.revealed_at,
        decoy.member_id,
      )
    }
    return res.json(decoyState(decoy))
  }
  const asg = incomingOf(req.me.id)
  if (!asg) return bad(res, "Le tirage n'a pas encore eu lieu.", 404)
  const riddle = db.prepare('SELECT * FROM riddles WHERE member_id = ?').get(asg.giver_member_id)
  res.json(questState(asg, riddle))
})

app.post(
  '/api/families/:id/quest/answer',
  requireAuth,
  loadFamily,
  requireMember,
  h((req, res) => {
    const decoy = req.fam.status === 'drawn' && decoyOf(req.me.id)
    if (decoy) {
      // aucune réponse n'est juste ; on fait attendre comme pour une vraie énigme
      const wait = decoyState(decoy).wait_seconds
      if (wait > 0)
        return res.status(429).json({
          error: `Les rennes reprennent leur souffle… réessaie dans ${wait} s.`,
          wait_seconds: wait,
        })
      db.prepare(
        'UPDATE decoys SET attempts = attempts + 1, last_attempt_at = ? WHERE member_id = ?',
      ).run(Date.now(), decoy.member_id)
      return res.json({ correct: false, ...decoyState(decoyOf(decoy.member_id)) })
    }
    const asg = incomingOf(req.me.id)
    if (!asg) return bad(res, "Le tirage n'a pas encore eu lieu.", 404)
    const riddle = db.prepare('SELECT * FROM riddles WHERE member_id = ?').get(asg.giver_member_id)
    if (asg.solved_at) return res.json({ correct: true, ...questState(asg, riddle) })
    const wait = questState(asg, riddle).wait_seconds
    if (wait > 0)
      return res.status(429).json({
        error: `Les rennes reprennent leur souffle… réessaie dans ${wait} s.`,
        wait_seconds: wait,
      })
    const correct = check(riddle, req.body)
    if (correct) {
      db.prepare(
        "UPDATE assignments SET solved_at = datetime('now'), attempts = attempts + 1 WHERE giver_member_id = ?",
      ).run(asg.giver_member_id)
      const giver = db.prepare('SELECT user_id FROM members WHERE id = ?').get(asg.giver_member_id)
      notify(
        giver.user_id,
        `🎉 Ton énigme « ${riddle.title} » a été résolue dans « ${req.fam.name} » ! Découvre à qui tu offres ton cadeau.`,
        `/familles/${req.fam.id}`,
      )
    } else {
      db.prepare(
        'UPDATE assignments SET attempts = attempts + 1, last_attempt_at = ? WHERE giver_member_id = ?',
      ).run(Date.now(), asg.giver_member_id)
    }
    const fresh = db
      .prepare('SELECT * FROM assignments WHERE giver_member_id = ?')
      .get(asg.giver_member_id)
    res.json({ correct, ...questState(fresh, riddle) })
  }),
)

// Le père Noël indique que son cadeau est prêt (le destinataire est prévenu, anonymement)
app.post(
  '/api/families/:id/gift-ready',
  requireAuth,
  loadFamily,
  requireMember,
  h((req, res) => {
    const mis = db.prepare('SELECT * FROM assignments WHERE giver_member_id = ?').get(req.me.id)
    if (!mis || !mis.solved_at)
      return bad(res, "Ton destinataire n'a pas encore résolu ton énigme.", 409)
    const ready = req.body.ready ? 1 : 0
    db.prepare('UPDATE assignments SET gift_ready = ? WHERE giver_member_id = ?').run(
      ready,
      req.me.id,
    )
    if (ready && !mis.gift_ready) {
      const rec = db.prepare('SELECT user_id FROM members WHERE id = ?').get(mis.receiver_member_id)
      notify(
        rec.user_id,
        `🎁 Ton père Noël mystère a préparé ton cadeau pour « ${req.fam.name} » !`,
        `/familles/${req.fam.id}`,
      )
    }
    res.json({ ok: true, gift_ready: !!ready })
  }),
)

app.post(
  '/api/families/:id/leave',
  requireAuth,
  loadFamily,
  requireMember,
  requireOpen,
  h((req, res) => {
    if (req.isAdmin)
      return bad(res, "L'administrateur ne peut pas quitter sa famille (il peut la supprimer).")
    db.prepare('DELETE FROM members WHERE id = ?').run(req.me.id)
    res.json({ ok: true })
  }),
)

app.get('/api/families/:id/calendar.ics', requireAuth, loadFamily, (req, res) => {
  const d = req.fam.event_date.replace(/-/g, '')
  const next = new Date(req.fam.event_date + 'T00:00:00Z')
  next.setUTCDate(next.getUTCDate() + 1)
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Escape Santa Corp//Super Secret Santa//FR',
    'BEGIN:VEVENT',
    `UID:family-${req.fam.id}@super-secret-santa`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${d}`,
    `DTEND;VALUE=DATE:${next.toISOString().slice(0, 10).replace(/-/g, '')}`,
    `SUMMARY:🎅 ${req.fam.event_label} — ${req.fam.name}`.replace(/[,;]/g, ' '),
    'DESCRIPTION:N’oublie pas le cadeau de ton Secret Santa !',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="secret-santa-${req.fam.id}.ics"`)
  res.send(ics)
})

// ---------- Administration de la famille ----------
app.put(
  '/api/families/:id',
  requireAuth,
  loadFamily,
  requireFamilyAdmin,
  h((req, res) => {
    const name = str(req.body.name, 60) || req.fam.name
    const event_label = str(req.body.event_label, 60) || req.fam.event_label
    const event_date = req.body.event_date ?? req.fam.event_date
    if (!isDate(event_date)) return bad(res, 'Date invalide.')
    const budget = req.body.budget !== undefined ? str(req.body.budget, 30) || null : req.fam.budget
    db.prepare(
      'UPDATE families SET name = ?, event_label = ?, event_date = ?, budget = ? WHERE id = ?',
    ).run(name, event_label, event_date, budget, req.fam.id)
    res.json({ ok: true })
  }),
)

app.delete('/api/families/:id', requireAuth, loadFamily, requireFamilyAdmin, (req, res) => {
  db.prepare('DELETE FROM families WHERE id = ?').run(req.fam.id)
  res.json({ ok: true })
})

app.delete(
  '/api/families/:id/members/:memberId',
  requireAuth,
  loadFamily,
  requireFamilyAdmin,
  requireOpen,
  (req, res) => {
    const m = db
      .prepare('SELECT * FROM members WHERE id = ? AND family_id = ?')
      .get(Number(req.params.memberId), req.fam.id)
    if (!m) return bad(res, 'Membre introuvable.', 404)
    if (m.user_id === req.fam.admin_id) return bad(res, "L'administrateur ne peut pas se retirer.")
    db.prepare('DELETE FROM members WHERE id = ?').run(m.id)
    notify(m.user_id, `Tu as été retiré(e) de la famille « ${req.fam.name} ».`, '/familles')
    res.json({ ok: true })
  },
)

app.post(
  '/api/families/:id/draw',
  requireAuth,
  loadFamily,
  requireFamilyAdmin,
  requireOpen,
  h((req, res) => {
    const members = membersOf(req.fam.id)
    if (members.length < 3) return bad(res, 'Il faut au moins 3 membres pour garder le secret.')
    const missing = members.filter((m) => !m.has_riddle)
    if (missing.length)
      return bad(res, `Énigme manquante pour : ${missing.map((m) => m.name).join(', ')}.`)
    const fb = forbiddenSet(req.fam.id)
    // détesté par plus de la moitié des autres : écarté du tirage, fausse énigme à la place
    const out_ = detested(
      members.map((m) => m.id),
      fb,
    )
    const players = members.filter((m) => !out_.has(m.id)).map((m) => m.id)
    if (players.length < 2) return bad(res, 'Pas assez de membres pour un tirage.', 409)
    const result = computeDraw(players, fb)
    if (!result)
      return bad(
        res,
        'Impossible de respecter tous les refus. Consulte le diagnostic du traîneau.',
        409,
      )
    tx(() => {
      db.prepare('DELETE FROM assignments WHERE family_id = ?').run(req.fam.id)
      const ins = db.prepare(
        'INSERT INTO assignments(family_id, giver_member_id, receiver_member_id) VALUES (?, ?, ?)',
      )
      for (const [g, r] of result) ins.run(req.fam.id, g, r)
      db.prepare('DELETE FROM decoys WHERE family_id = ?').run(req.fam.id)
      const fake = db.prepare(
        'INSERT INTO decoys(family_id, member_id, riddle_idx) VALUES (?, ?, ?)',
      )
      for (const id of out_) fake.run(req.fam.id, id, crypto.randomInt(DECOYS.length))
      db.prepare(
        "UPDATE families SET status = 'drawn', drawn_at = datetime('now') WHERE id = ?",
      ).run(req.fam.id)
    })
    // L'admin ne reçoit RIEN du résultat
    notifyMany(
      members.map((m) => m.user_id),
      `🎲 Le tirage de « ${req.fam.name} » a eu lieu ! L'énigme de ton père Noël t'attend.`,
      `/familles/${req.fam.id}`,
    )
    res.json({ ok: true })
  }),
)

app.post(
  '/api/families/:id/reset-draw',
  requireAuth,
  loadFamily,
  requireFamilyAdmin,
  h((req, res) => {
    tx(() => {
      db.prepare('DELETE FROM assignments WHERE family_id = ?').run(req.fam.id)
      db.prepare('DELETE FROM decoys WHERE family_id = ?').run(req.fam.id)
      db.prepare("UPDATE families SET status = 'open', drawn_at = NULL WHERE id = ?").run(
        req.fam.id,
      )
    })
    notifyMany(
      membersOf(req.fam.id).map((m) => m.user_id),
      `↩️ Le tirage de « ${req.fam.name} » a été annulé. Un nouveau tirage aura lieu bientôt.`,
      `/familles/${req.fam.id}`,
    )
    res.json({ ok: true })
  }),
)

// Relancer ceux qui n'ont pas fini (énigme non écrite, ou énigme pas encore résolue)
app.post('/api/families/:id/remind', requireAuth, loadFamily, requireFamilyAdmin, (req, res) => {
  let targets
  if (req.fam.status === 'open') {
    targets = membersOf(req.fam.id)
      .filter((m) => !m.has_riddle)
      .map((m) => m.user_id)
    notifyMany(
      targets,
      `✏️ Psst ! Ton énigme de père Noël pour « ${req.fam.name} » n'est pas encore écrite. Le tirage t'attend !`,
      `/familles/${req.fam.id}`,
    )
  } else {
    targets = db
      .prepare(
        'SELECT m.user_id FROM assignments a JOIN members m ON m.id = a.receiver_member_id WHERE a.family_id = ? AND a.solved_at IS NULL',
      )
      .all(req.fam.id)
      .map((r) => r.user_id)
      .concat(
        db
          .prepare(
            'SELECT m.user_id FROM decoys d JOIN members m ON m.id = d.member_id WHERE d.family_id = ?',
          )
          .all(req.fam.id)
          .map((r) => r.user_id),
      )
    notifyMany(
      targets,
      `🧩 Ton père Noël attend toujours que tu résolves son énigme dans « ${req.fam.name} » !`,
      `/familles/${req.fam.id}`,
    )
  }
  res.json({ ok: true, reminded: targets.length })
})

// « Et mon cousin que personne n'aime ? » : l'admin envoie un appel à la bienveillance
// à ceux qui ont refusé d'offrir à ce membre, sans jamais savoir qui ils sont.
app.post(
  '/api/families/:id/kindness/:memberId',
  requireAuth,
  loadFamily,
  requireFamilyAdmin,
  requireOpen,
  (req, res) => {
    const target = db
      .prepare(
        'SELECT m.id, u.name FROM members m JOIN users u ON u.id = m.user_id WHERE m.id = ? AND m.family_id = ?',
      )
      .get(Number(req.params.memberId), req.fam.id)
    if (!target) return bad(res, 'Membre introuvable.', 404)
    const excluders = db
      .prepare(
        'SELECT m.user_id FROM exclusions e JOIN members m ON m.id = e.member_id WHERE e.excluded_member_id = ?',
      )
      .all(target.id)
      .map((r) => r.user_id)
    notifyMany(
      excluders,
      `💌 Esprit de Noël : ${target.name} risque de rester sans cadeau dans « ${req.fam.name} ». Pourrais-tu revoir tes refus ?`,
      `/familles/${req.fam.id}`,
    )
    res.json({ ok: true, sent: excluders.length })
  },
)

// ================= ARCHIVES (d'année en année) =================
app.post(
  '/api/archives/:id/relaunch',
  requireAuth,
  h((req, res) => {
    const a = db.prepare('SELECT * FROM archives WHERE id = ?').get(Number(req.params.id))
    if (!a) return bad(res, 'Archive introuvable.', 404)
    if (a.admin_id !== req.user.id && !req.user.is_superadmin)
      return bad(res, 'Seul son ancien administrateur peut relancer cette famille.', 403)
    const event_date = String(req.body.event_date || '')
    if (!isDate(event_date) || event_date < today()) return bad(res, 'Choisis une date à venir.')
    const adminId = a.admin_id ?? req.user.id
    const userIds = JSON.parse(a.member_user_ids).filter((id) =>
      db.prepare('SELECT 1 FROM users WHERE id = ?').get(id),
    )
    const id = tx(() => {
      const r = db
        .prepare(
          'INSERT INTO families(name, event_label, event_date, admin_id, invite_code) VALUES (?, ?, ?, ?, ?)',
        )
        .run(a.name, a.event_label, event_date, adminId, inviteCode())
      const fid = Number(r.lastInsertRowid)
      for (const uid of new Set([adminId, ...userIds]))
        db.prepare('INSERT INTO members(family_id, user_id) VALUES (?, ?)').run(fid, uid)
      db.prepare('DELETE FROM archives WHERE id = ?').run(a.id)
      return fid
    })
    notifyMany(
      userIds.filter((u) => u !== adminId),
      `🎄 « ${a.name} » remet ça cette année ! Écris ta nouvelle énigme.`,
      `/familles/${id}`,
    )
    res.status(201).json({ id })
  }),
)

// ================= NOTIFICATIONS =================
app.get('/api/notifications', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      'SELECT id, message, link, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50',
    )
    .all(req.user.id)
  res.json(rows.map((n) => ({ ...n, is_read: !!n.is_read })))
})
app.post('/api/notifications/read', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id)
  res.json({ ok: true })
})

// ================= ATELIER DU GRAND LUTIN (super-admin) =================
app.get('/api/admin', requireAuth, requireSuperadmin, (_req, res) => {
  const one = (sql) => db.prepare(sql).get().n
  res.json({
    stats: {
      users: one('SELECT COUNT(*) AS n FROM users'),
      families: one('SELECT COUNT(*) AS n FROM families'),
      members: one('SELECT COUNT(*) AS n FROM members'),
      assignments: one('SELECT COUNT(*) AS n FROM assignments'),
      solved: one('SELECT COUNT(solved_at) AS n FROM assignments'),
    },
    families: db
      .prepare(
        `SELECT f.id, f.name, f.event_label, f.event_date, f.status, u.name AS admin_name,
        (SELECT COUNT(*) FROM members WHERE family_id = f.id) AS member_count,
        (SELECT COUNT(solved_at) FROM assignments WHERE family_id = f.id) AS solved
       FROM families f JOIN users u ON u.id = f.admin_id ORDER BY f.event_date`,
      )
      .all(),
    archives: db
      .prepare(
        'SELECT id, name, event_label, event_date, member_count, archived_at FROM archives ORDER BY archived_at DESC',
      )
      .all(),
    interests: db.prepare('SELECT id, label, emoji FROM interests ORDER BY label').all(),
    users: db
      .prepare('SELECT id, name, email, is_superadmin, created_at FROM users ORDER BY id')
      .all()
      .map((u) => ({ ...u, is_superadmin: !!u.is_superadmin })),
  })
})
app.put('/api/admin/families/:id', requireAuth, requireSuperadmin, (req, res) => {
  if (!isDate(req.body.event_date)) return bad(res, 'Date invalide.')
  db.prepare('UPDATE families SET event_date = ? WHERE id = ?').run(
    req.body.event_date,
    Number(req.params.id),
  )
  res.json({ ok: true })
})
// Simule la fin de l'événement : archive + destruction (pratique pour la démo)
app.post('/api/admin/families/:id/finish', requireAuth, requireSuperadmin, (req, res) => {
  const fam = db.prepare('SELECT * FROM families WHERE id = ?').get(Number(req.params.id))
  if (!fam) return bad(res, 'Famille introuvable.', 404)
  archiveAndDelete(fam)
  res.json({ ok: true })
})
app.delete('/api/admin/families/:id', requireAuth, requireSuperadmin, (req, res) => {
  db.prepare('DELETE FROM families WHERE id = ?').run(Number(req.params.id))
  res.json({ ok: true })
})
app.delete('/api/admin/archives/:id', requireAuth, requireSuperadmin, (req, res) => {
  db.prepare('DELETE FROM archives WHERE id = ?').run(Number(req.params.id))
  res.json({ ok: true })
})
app.post('/api/admin/interests', requireAuth, requireSuperadmin, (req, res) => {
  const label = str(req.body.label, 40)
  if (!label) return bad(res, 'Libellé requis.')
  if (db.prepare('SELECT 1 FROM interests WHERE label = ?').get(label))
    return bad(res, 'Ce domaine existe déjà.', 409)
  const r = db
    .prepare('INSERT INTO interests(label, emoji) VALUES (?, ?)')
    .run(label, str(req.body.emoji, 8) || '🎁')
  res.status(201).json({ id: Number(r.lastInsertRowid) })
})
app.delete('/api/admin/interests/:id', requireAuth, requireSuperadmin, (req, res) => {
  db.prepare('DELETE FROM interests WHERE id = ?').run(Number(req.params.id))
  res.json({ ok: true })
})
app.post('/api/admin/users/:id/toggle-admin', requireAuth, requireSuperadmin, (req, res) => {
  const id = Number(req.params.id)
  if (id === req.user.id) return bad(res, 'Tu ne peux pas changer ton propre rôle.')
  db.prepare('UPDATE users SET is_superadmin = 1 - is_superadmin WHERE id = ?').run(id)
  res.json({ ok: true })
})
app.delete('/api/admin/users/:id', requireAuth, requireSuperadmin, (req, res) => {
  const id = Number(req.params.id)
  if (id === req.user.id) return bad(res, 'Tu ne peux pas supprimer ton propre compte ici.')
  db.prepare('DELETE FROM users WHERE id = ?').run(id)
  res.json({ ok: true })
})

app.use('/api', (_req, res) => bad(res, 'Route API inconnue.', 404))

// ================= PRODUCTION : sert aussi le front construit (dist/) =================
const DIST = path.join(import.meta.dirname, '..', 'dist')
if (fs.existsSync(DIST)) {
  app.use(express.static(DIST))
  app.get('*', (_req, res) => res.sendFile(path.join(DIST, 'index.html')))
}

app.use((err, _req, res, _next) => {
  console.error(err)
  res.status(500).json({ error: 'Un lutin a trébuché. Réessaie dans un instant.' })
})

app.listen(PORT, () => console.log(`🎅 API Super Secret Santa sur http://localhost:${PORT}`))
