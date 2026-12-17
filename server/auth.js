import crypto from 'node:crypto'
import { db } from './db.js'

const SESSION_DAYS = 30
const COOKIE = 'sss_session'

function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex')
  return `${salt}:${hash}`
}
function verifyPassword(pw, stored) {
  const [salt, hash] = String(stored).split(':')
  if (!salt || !hash) return false
  const test = crypto.scryptSync(pw, salt, 64)
  const ref = Buffer.from(hash, 'hex')
  return ref.length === test.length && crypto.timingSafeEqual(ref, test)
}

function parseCookies(req) {
  const out = {}
  ;(req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=')
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim())
  })
  return out
}

function createSession(res, userId) {
  const token = crypto.randomBytes(32).toString('hex')
  const expires = Date.now() + SESSION_DAYS * 864e5
  db.prepare('INSERT INTO sessions(token, user_id, expires_at) VALUES (?, ?, ?)').run(
    token,
    userId,
    expires,
  )
  res.setHeader(
    'Set-Cookie',
    `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`,
  )
}
function destroySession(req, res) {
  const t = parseCookies(req)[COOKIE]
  if (t) db.prepare('DELETE FROM sessions WHERE token = ?').run(t)
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`)
}

// middleware : charge req.user
function loadUser(req, _res, next) {
  const t = parseCookies(req)[COOKIE]
  req.user = null
  if (t) {
    const row = db
      .prepare(
        `SELECT u.id, u.email, u.name, u.is_superadmin, s.expires_at
      FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`,
      )
      .get(t)
    if (row && row.expires_at > Date.now()) req.user = row
  }
  next()
}
function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Connecte-toi pour continuer.' })
  next()
}
function requireSuperadmin(req, res, next) {
  if (!req.user || !req.user.is_superadmin)
    return res.status(403).json({ error: 'Réservé au Grand Lutin administrateur.' })
  next()
}

export {
  hashPassword,
  verifyPassword,
  createSession,
  destroySession,
  loadUser,
  requireAuth,
  requireSuperadmin,
}
