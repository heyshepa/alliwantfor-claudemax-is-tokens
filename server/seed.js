// Données de démo : `npm run seed` (ajoute `-- --reset` pour repartir d'une base vide).
// Tous les comptes de démo ont le mot de passe : noel2026
import fs from 'node:fs'
import path from 'node:path'

if (process.argv.includes('--reset')) {
  const dir = process.env.DATA_DIR || path.join(import.meta.dirname, '..', 'data')
  for (const f of ['santa.db', 'santa.db-wal', 'santa.db-shm'])
    fs.rmSync(path.join(dir, f), { force: true })
}

const { db, tx } = await import('./db.js')
const { hashPassword } = await import('./auth.js')
const { TYPES } = await import('./riddles.js')
const { computeDraw } = await import('./draw.js')

if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n > 0) {
  console.log(
    'La base contient déjà des comptes. Relance avec `npm run seed -- --reset` pour tout effacer.',
  )
  process.exit(0)
}

const PASSWORD = hashPassword('noel2026')
const people = [
  ['Grand Lutin', 'lutin@demo.test', 1],
  ['Mamie Jo', 'mamie@demo.test', 0],
  ['Papy Gaston', 'papy@demo.test', 0],
  ['Léa', 'lea@demo.test', 0],
  ['Hugo', 'hugo@demo.test', 0],
  ['Cousin Bernard', 'bernard@demo.test', 0],
]
const inFuture = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10)

const riddles = [
  [
    'coin_du_feu',
    'Le mystère du sapin penché',
    {
      question:
        'Je suis tombé trois fois en 2019 et Papy m’a redressé avec une ficelle de rôti. Qui suis-je ?',
      answer: 'le sapin',
    },
    'Il a des aiguilles mais ne coud pas.',
  ],
  [
    'quiz_traineau',
    'Le quiz de la cuisine',
    {
      question: 'Quel gâteau Mamie rate-t-elle chaque année ?',
      opt1: 'La bûche',
      opt2: 'Le kouglof',
      opt3: 'Les bredele',
      opt4: 'La galette',
      correct: '1',
    },
    'Elle est roulée.',
  ],
  [
    'lettres_givrees',
    'Le mot gelé',
    { word: 'Mandarine', clue: 'On en trouve toujours au fond des chaussettes.' },
    'C’est orange.',
  ],
  [
    'parchemin_chiffre',
    'Le parchemin du grenier',
    {
      message: 'Sous le gui',
      shift: '9',
      clue: 'Décale de autant de rennes que le traîneau en compte.',
    },
    'Les rennes sont 9 avec le nez rouge.',
  ],
  [
    'rebus_flocons',
    'Le rébus du dessert',
    { rebus: '🪵 + 🎄', answer: 'buche', clue: 'Indispensable à la fin du repas.' },
    'Ça se mange.',
  ],
  [
    'coffre_a_jouets',
    'Le coffre du salon',
    {
      clue1: 'Le nombre de chats de Mamie.',
      clue2: 'Le nombre de petits-enfants.',
      clue3: 'Le jour du réveillon, moins 20.',
      code: '244',
    },
    'Mamie a 2 chats.',
  ],
]

tx(() => {
  const ids = people.map(([name, email, sa]) =>
    Number(
      db
        .prepare('INSERT INTO users(email, name, pass_hash, is_superadmin) VALUES (?, ?, ?, ?)')
        .run(email, name, PASSWORD, sa).lastInsertRowid,
    ),
  )
  const interestIds = db
    .prepare('SELECT id FROM interests')
    .all()
    .map((r) => r.id)

  function family(name, label, date, code, withDraw) {
    const fid = Number(
      db
        .prepare(
          'INSERT INTO families(name, event_label, event_date, budget, admin_id, invite_code) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(name, label, date, '30 €', ids[0], code).lastInsertRowid,
    )
    const mids = ids.map((uid, i) =>
      Number(
        db
          .prepare('INSERT INTO members(family_id, user_id, wish_note) VALUES (?, ?, ?)')
          .run(fid, uid, i % 2 ? 'Taille M. Pas de bougies parfumées, pitié.' : '').lastInsertRowid,
      ),
    )
    mids.forEach((mid, i) => {
      for (const k of [0, 3, 7].map((x) => interestIds[(i * 2 + x) % interestIds.length]))
        db.prepare('INSERT OR IGNORE INTO member_interests VALUES (?, ?)').run(mid, k)
      const [type, title, body, hint] = riddles[i]
      const b = TYPES[type].build(body)
      db.prepare(
        'INSERT INTO riddles(member_id, type, title, public_json, answer_norm, hint) VALUES (?, ?, ?, ?, ?, ?)',
      ).run(mid, type, title, JSON.stringify(b.public), b.answer, hint)
    })
    // Le cousin Bernard : presque personne ne veut lui offrir de cadeau
    for (const i of [1, 2, 3])
      db.prepare('INSERT INTO exclusions VALUES (?, ?)').run(mids[i], mids[5])
    // Léa et Hugo sont en couple : ils refusent de s'offrir mutuellement
    db.prepare('INSERT INTO exclusions VALUES (?, ?)').run(mids[3], mids[4])
    db.prepare('INSERT INTO exclusions VALUES (?, ?)').run(mids[4], mids[3])
    if (withDraw) {
      const forbidden = new Set(
        db
          .prepare(
            'SELECT member_id, excluded_member_id FROM exclusions e JOIN members m ON m.id = e.member_id WHERE m.family_id = ?',
          )
          .all(fid)
          .map((r) => `${r.member_id}>${r.excluded_member_id}`),
      )
      const draw = computeDraw(mids, forbidden)
      for (const [g, r] of draw)
        db.prepare(
          'INSERT INTO assignments(family_id, giver_member_id, receiver_member_id) VALUES (?, ?, ?)',
        ).run(fid, g, r)
      db.prepare(
        "UPDATE families SET status = 'drawn', drawn_at = datetime('now') WHERE id = ?",
      ).run(fid)
    }
    return fid
  }
  family('Les Givrés', 'Réveillon chez Mamie', inFuture(7), 'SAPIN-DEMO01', false)
  family('Les Givrés — bureau', 'Noël entre collègues', inFuture(3), 'RENNE-DEMO02', true)
})

console.log(
  '✅ Données de démo créées. Comptes : lutin@ mamie@ papy@ lea@ hugo@ bernard@demo.test — mot de passe : noel2026',
)
console.log('   « Les Givrés » est prête pour le tirage ; « Les Givrés — bureau » est déjà tirée.')
