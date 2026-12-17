// Base SQLite (module natif node:sqlite, aucune dépendance native à compiler)
import path from 'node:path'
import fs from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

const DATA_DIR = process.env.DATA_DIR || path.join(import.meta.dirname, '..', 'data')
fs.mkdirSync(DATA_DIR, { recursive: true })

const db = new DatabaseSync(process.env.DB_FILE || path.join(DATA_DIR, 'santa.db'))
db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;')

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  pass_hash TEXT NOT NULL,
  is_superadmin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS families (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  event_label TEXT NOT NULL DEFAULT 'Réveillon',
  event_date TEXT NOT NULL,            -- AAAA-MM-JJ
  budget TEXT,
  admin_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invite_code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'open', -- open | drawn
  drawn_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  family_id INTEGER NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  wish_note TEXT NOT NULL DEFAULT '',
  joined_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(family_id, user_id)
);
CREATE TABLE IF NOT EXISTS interests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL UNIQUE,
  emoji TEXT NOT NULL DEFAULT '🎁'
);
CREATE TABLE IF NOT EXISTS member_interests (
  member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  interest_id INTEGER NOT NULL REFERENCES interests(id) ON DELETE CASCADE,
  PRIMARY KEY(member_id, interest_id)
);
-- member_id refuse d'offrir un cadeau à excluded_member_id
CREATE TABLE IF NOT EXISTS exclusions (
  member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  excluded_member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  PRIMARY KEY(member_id, excluded_member_id)
);
-- L'énigme rédigée par un futur père Noël (author = member_id)
CREATE TABLE IF NOT EXISTS riddles (
  member_id INTEGER PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  public_json TEXT NOT NULL,   -- uniquement ce qui peut être montré au joueur
  answer_norm TEXT NOT NULL,   -- solution normalisée : NE QUITTE JAMAIS LE SERVEUR
  hint TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- Résultat du tirage : NE QUITTE JAMAIS LE SERVEUR tant que solved_at est NULL
CREATE TABLE IF NOT EXISTS assignments (
  family_id INTEGER NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  giver_member_id INTEGER NOT NULL UNIQUE REFERENCES members(id) ON DELETE CASCADE,
  receiver_member_id INTEGER NOT NULL UNIQUE REFERENCES members(id) ON DELETE CASCADE,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_attempt_at INTEGER,
  solved_at TEXT,
  gift_ready INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  link TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- Compteurs anonymes des mini-jeux et découvertes, sans données personnelles.
CREATE TABLE IF NOT EXISTS site_activity (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS site_user_activity (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(user_id, key)
);
-- Membre détesté par plus de la moitié de la famille : écarté du tirage, il reçoit une fausse
-- énigme sans solution. NE QUITTE JAMAIS LE SERVEUR (le navigateur ne voit qu'une énigme normale).
CREATE TABLE IF NOT EXISTS decoys (
  family_id INTEGER NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  member_id INTEGER NOT NULL UNIQUE REFERENCES members(id) ON DELETE CASCADE,
  riddle_idx INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_attempt_at INTEGER,
  revealed_at INTEGER           -- première ouverture de l'énigme : départ du compte à rebours
);
-- Souvenir d'une famille détruite, pour la relancer l'année suivante (aucune donnée secrète)
CREATE TABLE IF NOT EXISTS archives (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  event_label TEXT NOT NULL,
  event_date TEXT NOT NULL,
  admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  member_user_ids TEXT NOT NULL,
  member_count INTEGER NOT NULL,
  archived_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`)

const DEFAULT_INTERESTS = [
  ['Jardinage', '🌱'],
  ['Lecture', '📚'],
  ['Voyage', '🧳'],
  ['Cuisine', '🍳'],
  ['Musique', '🎵'],
  ['Jeux de société', '🎲'],
  ['Jeux vidéo', '🎮'],
  ['Sport', '⚽'],
  ['Bricolage', '🔨'],
  ['Mode', '🧣'],
  ['Bien-être', '🛁'],
  ['High-tech', '💡'],
  ['Art & DIY', '🎨'],
  ['Cinéma & séries', '🎬'],
  ['Gourmandises', '🍫'],
  ['Escape game', '🗝️'],
]
const countInterests = db.prepare('SELECT COUNT(*) AS n FROM interests').get().n
if (countInterests === 0) {
  const ins = db.prepare('INSERT INTO interests(label, emoji) VALUES (?, ?)')
  for (const [l, e] of DEFAULT_INTERESTS) ins.run(l, e)
}

function tx(fn) {
  db.exec('BEGIN')
  try {
    const r = fn()
    db.exec('COMMIT')
    return r
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

export { db, tx, DATA_DIR }
