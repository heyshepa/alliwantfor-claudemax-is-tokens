# API Super Secret Santa

Petite API Node (Express + SQLite intégré à Node, `node:sqlite`) qui garde les secrets côté
serveur : **le résultat du tirage et les solutions d'énigmes ne sont jamais envoyés au
navigateur** (contrainte anti-triche du sujet). Le front React ne fait qu'appeler `/api/...`.

## Lancer

```bash
npm install
npm run seed        # données de démo (une seule fois ; `npm run seed -- --reset` pour tout effacer)
npm run dev:api     # API sur http://localhost:3001 (redémarre à chaque modification)
npm run dev         # front Vite sur http://localhost:5173, /api est relayé vers l'API
```

Avec Docker, `docker compose up` lance les deux. Node 22.13 ou plus.

Comptes de démo (mot de passe `noel2026`) : `lutin@demo.test` (super-admin et admin des deux
familles), `mamie@`, `papy@`, `lea@`, `hugo@`, `bernard@demo.test`. La famille « Les Givrés » est
prête pour le tirage, « Les Givrés — bureau » est déjà tirée. Le tout premier compte créé devient
super-admin.

La base est dans `data/santa.db` (ignorée par Git). Les e-mails sont écrits dans
`data/outbox.log` ; pour de vrais e-mails, définir `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
`SMTP_PASS`, `SMTP_FROM` et `BASE_URL`.

## Appeler l'API depuis le front

```ts
async function api<T>(method: string, url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  })
  const data = await r.json()
  if (!r.ok) throw new Error(data.error) // messages d'erreur en français, affichables tels quels
  return data
}
```

- La session est un cookie `HttpOnly` posé par le serveur : rien à stocker dans `localStorage`.
- Toute requête autre que GET **doit** envoyer du JSON (même `{}`), sinon 415 (protection CSRF).
- Erreurs : `{ "error": "message" }` avec 400, 401 (pas connecté), 403, 404, 409 ou 429.

## Routes

### Compte

| Méthode | Route                | Corps / réponse                                                  |
| ------- | -------------------- | ---------------------------------------------------------------- |
| POST    | `/api/auth/register` | `{ name, email, password }` → `{ user }`                         |
| POST    | `/api/auth/login`    | `{ email, password }` → `{ user }`                               |
| POST    | `/api/auth/logout`   | → `{ ok }`                                                       |
| GET     | `/api/me`            | → `{ user: { id, name, email, is_superadmin } \| null, unread }` |

### Référentiels

| Méthode | Route               | Réponse                                                                      |
| ------- | ------------------- | ---------------------------------------------------------------------------- |
| GET     | `/api/interests`    | `[{ id, label, emoji }]` (jardinage, lecture, voyage…)                       |
| GET     | `/api/riddle-types` | `[{ key, label, icon, pitch, templates }]` : les 6 formes d'énigmes + trames |

### Familles

| Méthode | Route                            | Corps → réponse                                                         |
| ------- | -------------------------------- | ----------------------------------------------------------------------- |
| GET     | `/api/families`                  | → `{ families: [...], archives: [...] }` (archives = fêtes passées)     |
| POST    | `/api/families`                  | `{ name, event_label?, event_date: 'AAAA-MM-JJ', budget? }` → `{ id }`  |
| GET     | `/api/invite/:code`              | aperçu avant de rejoindre → `{ id, name, event_date, already_member… }` |
| POST    | `/api/invite/:code/join`         | → `{ id }`                                                              |
| GET     | `/api/families/:id`              | tout ce que l'utilisateur a le droit de voir (voir ci-dessous)          |
| PUT     | `/api/families/:id/profile`      | `{ interests: number[], wish_note, exclusions: memberId[] }`            |
| PUT     | `/api/families/:id/my-riddle`    | `{ type, title, hint?, ...champs du type }` (voir plus bas)             |
| GET     | `/api/families/:id/quest`        | l'énigme de mon père Noël (après tirage)                                |
| POST    | `/api/families/:id/quest/answer` | `{ answer }` ou `{ choice: index }` pour le quiz → `{ correct, ... }`   |
| POST    | `/api/families/:id/gift-ready`   | `{ ready: boolean }` (le destinataire est prévenu, anonymement)         |
| POST    | `/api/families/:id/leave`        | quitter (avant tirage)                                                  |
| GET     | `/api/families/:id/calendar.ics` | fichier agenda de l'événement (lien `<a href download>`)                |

`GET /api/families/:id` renvoie :

```jsonc
{
  "family": { "id", "name", "event_label", "event_date", "budget", "status": "open|drawn" },
  "is_admin": true,
  "members": [{ "id", "name", "has_riddle", "is_admin", "is_me" }],
  "me": {
    "member_id", "wish_note", "interests": [1, 4], "exclusions": [12],   // mes refus : visibles par moi seul
    "riddle": { "type", "title", "hint", "public" } | null,              // jamais la solution
    // après le tirage seulement :
    "incoming": { "title", "type", "solved", "attempts", "gift_ready" }, // énigme de mon père Noël
    "mission": { "solved", "attempts", "gift_ready",
                 "receiver": null | { "name", "wish_note", "interests" } } // null tant que pas résolue
  },
  "admin": {                                    // seulement pour l'admin de la famille
    "invite_code": "SAPIN-3FA9C1",
    "diagnostic": { "feasible", "enough_members", "missing_riddles": [], "alerts": [{ "level", "member_id", "text" }] },
    "can_draw": true,                           // avant tirage
    "progress": { "total", "solved", "gifts_ready" } // après tirage
  }
}
```

`GET /quest` renvoie `{ type, type_label, icon, title, public, attempts, wait_seconds, hint, has_hint, solved }`.
`hint` arrive après 3 erreurs ; `wait_seconds` est le délai anti-force-brute (429 si on répond trop tôt).

### Les 6 formes d'énigmes (`type` et champs à envoyer à `PUT /my-riddle`)

| `type`              | Nom                       | Champs envoyés                                               | `public` reçu par le joueur         |
| ------------------- | ------------------------- | ------------------------------------------------------------ | ----------------------------------- |
| `coin_du_feu`       | La Veillée au coin du feu | `question`, `answer`                                         | `{ question }`                      |
| `quiz_traineau`     | Le Quiz du Traîneau       | `question`, `opt1`…`opt4` (opt4 facultatif), `correct` (1-4) | `{ question, options }` (mélangées) |
| `lettres_givrees`   | Les Lettres givrées       | `word`, `clue?`                                              | `{ letters, clue, length }`         |
| `parchemin_chiffre` | Le Parchemin chiffré      | `message`, `shift` (1-25), `clue`                            | `{ cipher, clue }`                  |
| `rebus_flocons`     | Le Rébus en flocons       | `rebus`, `answer`, `clue?`                                   | `{ rebus, clue }`                   |
| `coffre_a_jouets`   | Le Coffre à jouets        | `clue1`…`clue5` (3 minimum), `code` (un chiffre/indice)      | `{ clues, digits }`                 |

Réponses comparées sans majuscules, accents, espaces ni ponctuation.

### Administration d'une famille (admin de la famille)

| Méthode | Route                                  | Rôle                                                                                                       |
| ------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| PUT     | `/api/families/:id`                    | `{ name?, event_label?, event_date?, budget? }`                                                            |
| DELETE  | `/api/families/:id`                    | supprimer la famille                                                                                       |
| DELETE  | `/api/families/:id/members/:memberId`  | retirer un membre (avant tirage)                                                                           |
| POST    | `/api/families/:id/draw`               | lancer le tirage (≥ 3 membres, toutes les énigmes écrites, refus respectés)                                |
| POST    | `/api/families/:id/reset-draw`         | annuler le tirage                                                                                          |
| POST    | `/api/families/:id/remind`             | relancer les retardataires (notification + e-mail) → `{ reminded }`                                        |
| POST    | `/api/families/:id/kindness/:memberId` | « appel à la bienveillance » aux personnes qui refusent ce membre, sans que l'admin sache qui → `{ sent }` |
| POST    | `/api/archives/:id/relaunch`           | `{ event_date }` : relancer une fête passée avec les mêmes membres → `{ id }`                              |

### Notifications

| Méthode | Route                     | Réponse                                        |
| ------- | ------------------------- | ---------------------------------------------- |
| GET     | `/api/notifications`      | `[{ id, message, link, is_read, created_at }]` |
| POST    | `/api/notifications/read` | tout marquer comme lu                          |

Pour une cloche : interroger `GET /api/me` (champ `unread`) toutes les 30 s ; on peut afficher
une notification navigateur (`new Notification(...)`) quand le compteur augmente.

### Atelier du Grand Lutin (super-admin)

`GET /api/admin` → `{ stats, families, archives, interests, users }`, puis :
`PUT /api/admin/families/:id` (`{ event_date }`), `POST /api/admin/families/:id/finish` (simule la
fin de l'événement : archive puis destruction, pratique en démo), `DELETE /api/admin/families/:id`,
`DELETE /api/admin/archives/:id`, `POST /api/admin/interests` (`{ label, emoji }`),
`DELETE /api/admin/interests/:id`, `POST /api/admin/users/:id/toggle-admin`,
`DELETE /api/admin/users/:id`.

## Règles métier

- Personne ne s'offre à soi-même, chacun est le père Noël d'une seule personne et reçoit d'un seul
  père Noël, et les refus déclarés sont **toujours** respectés (`server/draw.js`). Si c'est
  impossible, le tirage est refusé et le diagnostic dit pourquoi.
- Le lendemain de l'événement, la famille est détruite automatiquement (vérifié toutes les
  10 minutes). On garde seulement son nom et la liste des participants dans `archives`, pour la
  relancer l'année suivante.

## Déployer (serveur de la formation)

```bash
npm ci && npm run build   # construit le front dans dist/
PORT=80 npm start         # l'API sert aussi le front construit
```
