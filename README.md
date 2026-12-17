# alliwantfor-claudemax-is-tokens

Hackathon de Noël uha40.

## Démarrer

```bash
git clone https://github.com/heyshepa/alliwantfor-claudemax-is-tokens.git
cd alliwantfor-claudemax-is-tokens
docker compose up
```

Ouvrir http://localhost:5173. Docker lance le front (Vite, port 5173) et l'API (port 3001, relayée
par Vite sous `/api`). Chaque fichier enregistré met la page à jour, et l'API redémarre toute seule.

Le premier lancement installe les dépendances (environ 1 minute). `Ctrl+C` pour arrêter.

**Sans Docker** (Windows, macOS, ou `id -u` différent de 1000) : Node 22.13 ou plus, puis

```bash
npm install
npm run seed        # données de démo, une seule fois
npm run dev:api     # API sur http://localhost:3001, dans un premier terminal
npm run dev         # front sur http://localhost:5173, dans un second terminal
```

### Données de démo

`npm run seed` crée des comptes avec le mot de passe `noel2026` : `lutin@demo.test` (super-admin
et admin des deux familles), `mamie@`, `papy@`, `lea@`, `hugo@`, `bernard@demo.test`. La famille
« Les Givrés » est prête pour le tirage, « Les Givrés — bureau » est déjà tirée. Sans seed, le tout
premier compte créé devient super-admin. `npm run seed -- --reset` efface la base. Avec Docker :
`docker compose exec web npm run seed`.

La base est dans `data/santa.db` (ignorée par Git). Sans SMTP, les e-mails sont écrits dans
`data/outbox.log`.

## Easter eggs (« chaussettes cachées »)

À Noël, on ne cache pas des œufs : on cache des chaussettes. Le compteur en bas de chaque page
(« 0/21 succès », avec un rang et une rareté pour chacun) liste ceux qui sont trouvés et donne un indice pour les autres. Il est gardé
dans le navigateur (`localStorage`, clé `sss:oeufs`) : le vider le remet à zéro.

Les mots à taper se tapent **n'importe où sur la page, hors d'un champ de saisie**, sans appuyer
sur Entrée. Ils sont détectés dans `src/components/EasterEggs.tsx` et `src/components/Bunny.tsx`.

### Comptés dans le compteur

| Easter egg                    | Comment le déclencher                                                                                         | Ce qui se passe                                                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Le code des rennes            | Flèches ↑ ↑ ↓ ↓ ← → ← → puis `B` `A`                                                                          | Tempête de neige et passage du traîneau                                                                                                   |
| Le traîneau                   | Taper `hohoho`                                                                                                | Le traîneau tiré par Nyan Cat traverse l'écran, avec la musique                                                                           |
| Le cadeau fugitif             | Cliquer sur le petit cadeau qui apparaît dans l'en-tête (il s'enfuit une fois sur deux)                       | Une fois attrapé, il ouvre le jeu du lancer                                                                                               |
| Père Noël tireur d'élite      | Dans le jeu du lancer (cadeau de l'en-tête), envoyer le père Noël 5 fois de suite dans la cheminée            | —                                                                                                                                         |
| Père Fouettard tireur d'élite | Même jeu, en mode enfer : marquer 5 points avec le père Fouettard                                             | —                                                                                                                                         |
| Le Pôle Nord secret           | Cliquer 7 fois en moins de 3 s sur l'étoile du logo                                                           | Page `/pole-nord` : attraper un maximum de cadeaux en 30 s                                                                                |
| Le radar du traîneau          | Sur l'accueil, cliquer sur la lune (au-dessus du toit)                                                        | Page `/radar` : la tournée du traîneau chez les formateurs, avec le détour autour de Florent                                              |
| Le générique                  | Lien « Crédits » dans le pied de page                                                                         | Page `/credits` : générique ASCII animé en plein écran, avec musique                                                                      |
| Le calendrier de l'Avent      | Taper `avent`                                                                                                 | 24 cases, une par jour, chacune avec un père Noël de l'équipe                                                                             |
| Le voleur de page             | Aller sur une adresse qui n'existe pas, puis cliquer sur le bon suspect                                       | Tapis d'identification des 6 pères Noël                                                                                                   |
| Le père Noël espion           | Donner une mauvaise réponse à une énigme                                                                      | Un père Noël surgit du bord de l'écran ; dès la 3e erreur, c'est sa version diabolique                                                    |
| La machine à deviner          | Page d'une famille tirée, énigme pas encore résolue : « Tenter de deviner »                                   | Les visages défilent puis s'arrêtent sur « ??? » (aucune donnée du tirage)                                                                |
| Super Secret Satan            | Dans le logo, glisser le `n` de « Santa » à la fin pour écrire « Satan » (souris, doigt, ou Tab puis flèches) | Transition de flammes et de sang, tout le site et ses textes passent en mode enfer                                                        |
| Le casino des Enfers          | En mode enfer, cliquer sur le petit diable en bas à gauche                                                    | Page `/casino` : blackjack                                                                                                                |
| Le lapin de Pâques            | Attraper le lapin qui se promène en bas de l'écran (taper `lapin` le fait venir)                              | On peut le lancer                                                                                                                         |
| La chasse infernale           | Lancer le lapin fort contre un bord de l'écran                                                                | Il éclate, le site passe en enfer et disparaît, les lapins arrivent en masse avec l'armurerie                                             |
| Une arme secrète              | Pendant la chasse, taper le nom d'un jeu : `doom`, `halflife`, `portal`, `callofduty`, `worms` ou `uha 4.0`   | Débloque BFG 9000, pistolet anti-gravité, lanceur de portails, pistolet à rayons, Sainte Grenade et mouton, Lance-Respect et Lance-Pierre |
| Le roi des monstres           | Pendant la chasse, taper `godzilla` puis tirer avec le « Kaïju des neiges »                                   | Un kaïju noir arrive à pied et crache un laser qui suit la souris                                                                         |
| Le chien nettoyeur            | Après la chasse (« Revenir sur le site » ou `stoppaques`), choisir « Lancer un os »                           | Un chiot lèche le sang de l'écran                                                                                                         |
| Le code anti-lapins           | Taper `stoppaques`                                                                                            | Plus aucun lapin, puis la raclette pour nettoyer l'écran                                                                                  |
| Le faux saint Nicolas         | S'inscrire avec le prénom « Nicolas »                                                                         | Inscription refusée : « il n'y a qu'un seul Nicolas »                                                                                     |

### Non comptés

- **Le père Noël du jour** : dans le pied de page, un visage et un statut qui changent chaque jour (démon en mode enfer).
- **La descente par la cheminée** : en faisant défiler l'accueil, le père Noël descend dans la cheminée et se brûle.
- **La guirlande des crédits** : les 6 pères Noël s'allument un par un sous le générique.
- **Invocation du père Noël** : arme de l'armurerie pendant la chasse, un père Noël diabolique tombe du ciel.
- **Le message de la console** : ouvrir la console du navigateur (F12).
- **Le détesté de la famille** : si plus de la moitié des autres membres l'ont mis dans « Personne que je déteste », il est écarté du tirage et reçoit une fausse énigme sans solution, avec un compte à rebours de 2 h (voir les règles métier).

### Pour la démo

- Tout remettre à zéro : vider le `localStorage` du site (outils du navigateur, onglet Application).
- Sortir de la chasse : bouton « Revenir sur le site » en haut à gauche, ou taper `stoppaques`.
- Revenir à Noël depuis le mode enfer : remettre le `n` à sa place dans le logo.
- Couper tous les sons : bouton haut-parleur de l'armurerie (pendant la chasse) ou des crédits.

## Commandes

| Commande          | Rôle                                                   |
| ----------------- | ------------------------------------------------------ |
| `npm run dev`     | Front Vite sur http://localhost:5173                   |
| `npm run dev:api` | API sur http://localhost:3001                          |
| `npm run seed`    | Remplit une base vide avec les données de démo         |
| `npm run build`   | Vérifie les types et construit le site (comme la CI)   |
| `npm start`       | Lance l'API, qui sert aussi le front construit         |
| `npm run lint`    | Signale les erreurs probables (n'empêche pas le build) |
| `npm run format`  | Formate tout le code avec Prettier                     |

Avec Docker, préfixer par `docker compose exec web` (ex. `docker compose exec web npm run build`).

## Travailler à plusieurs

1. `git switch main && git pull`
2. `git switch -c feat/mon-sujet`
3. Coder, commiter, `git push -u origin feat/mon-sujet`
4. Ouvrir une PR avec un titre du type `feat: page panier`
5. Attendre que le check `build` passe, puis « Squash and merge »

Conventions de code : voir [AGENTS.md](AGENTS.md). Pourquoi le projet est configuré ainsi : voir [SETUP.md](SETUP.md).

## Éditeur

VS Code : installer les extensions recommandées (notification à l'ouverture du projet).
Le code est formaté automatiquement à l'enregistrement.

## Déploiement (Railway)

Un seul service Node sert l'API et le front construit. Chaque fusion sur `main` redéploie.

- Build Command : `npm run build`
- Start Command : `npm run seed && npm start` (le seed ne fait rien si la base contient déjà des
  comptes)
- Volume monté sur `/data`, pour garder `santa.db` entre deux déploiements
- Variables : `DATA_DIR=/data` et `BASE_URL=https://<domaine Railway>` (liens des e-mails).
  `PORT` est fourni par Railway. Pour de vrais e-mails : `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
  `SMTP_PASS`, `SMTP_FROM`.

## API

API Node (Express + SQLite intégré à Node, `node:sqlite`) dans `server/`. Elle garde les secrets
côté serveur : **le résultat du tirage et les solutions d'énigmes ne sont jamais envoyés au
navigateur** (contrainte anti-triche du sujet). Le front ne fait qu'appeler `/api/...`.

### Appeler l'API depuis le front

Utiliser `api()` et les types de `src/lib/api.ts`.

- La session est un cookie `HttpOnly` posé par le serveur : rien à stocker dans `localStorage`.
- Toute requête autre que GET **doit** envoyer du JSON (même `{}`), sinon 415 (protection CSRF).
- Erreurs : `{ "error": "message" }` avec 400, 401 (pas connecté), 403, 404, 409 ou 429. Les
  messages sont en français, affichables tels quels.

### Routes

#### Compte

| Méthode | Route                | Corps / réponse                                                  |
| ------- | -------------------- | ---------------------------------------------------------------- |
| POST    | `/api/auth/register` | `{ name, email, password }` → `{ user }`                         |
| POST    | `/api/auth/login`    | `{ email, password }` → `{ user }`                               |
| POST    | `/api/auth/logout`   | → `{ ok }`                                                       |
| GET     | `/api/me`            | → `{ user: { id, name, email, is_superadmin } \| null, unread }` |

#### Référentiels

| Méthode | Route               | Réponse                                                                      |
| ------- | ------------------- | ---------------------------------------------------------------------------- |
| GET     | `/api/interests`    | `[{ id, label, emoji }]` (jardinage, lecture, voyage…)                       |
| GET     | `/api/riddle-types` | `[{ key, label, icon, pitch, templates }]` : les 6 formes d'énigmes + trames |

#### Familles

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

#### Les 6 formes d'énigmes (`type` et champs à envoyer à `PUT /my-riddle`)

| `type`              | Nom                       | Champs envoyés                                               | `public` reçu par le joueur         |
| ------------------- | ------------------------- | ------------------------------------------------------------ | ----------------------------------- |
| `coin_du_feu`       | La Veillée au coin du feu | `question`, `answer`                                         | `{ question }`                      |
| `quiz_traineau`     | Le Quiz du Traîneau       | `question`, `opt1`…`opt4` (opt4 facultatif), `correct` (1-4) | `{ question, options }` (mélangées) |
| `lettres_givrees`   | Les Lettres givrées       | `word`, `clue?`                                              | `{ letters, clue, length }`         |
| `parchemin_chiffre` | Le Parchemin chiffré      | `message`, `shift` (1-25), `clue`                            | `{ cipher, clue }`                  |
| `rebus_flocons`     | Le Rébus en flocons       | `rebus`, `answer`, `clue?`                                   | `{ rebus, clue }`                   |
| `coffre_a_jouets`   | Le Coffre à jouets        | `clue1`…`clue5` (3 minimum), `code` (un chiffre/indice)      | `{ clues, digits }`                 |

Réponses comparées sans majuscules, accents, espaces ni ponctuation.

#### Administration d'une famille (admin de la famille)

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

#### Notifications

| Méthode | Route                     | Réponse                                        |
| ------- | ------------------------- | ---------------------------------------------- |
| GET     | `/api/notifications`      | `[{ id, message, link, is_read, created_at }]` |
| POST    | `/api/notifications/read` | tout marquer comme lu                          |

Pour une cloche : interroger `GET /api/me` (champ `unread`) toutes les 30 s ; on peut afficher
une notification navigateur (`new Notification(...)`) quand le compteur augmente.

#### Atelier du Grand Lutin (super-admin)

`GET /api/admin` → `{ stats, families, archives, interests, users }`, puis :
`PUT /api/admin/families/:id` (`{ event_date }`), `POST /api/admin/families/:id/finish` (simule la
fin de l'événement : archive puis destruction, pratique en démo), `DELETE /api/admin/families/:id`,
`DELETE /api/admin/archives/:id`, `POST /api/admin/interests` (`{ label, emoji }`),
`DELETE /api/admin/interests/:id`, `POST /api/admin/users/:id/toggle-admin`,
`DELETE /api/admin/users/:id`.

### Règles métier

- Personne ne s'offre à soi-même, chacun est le père Noël d'une seule personne et reçoit d'un seul
  père Noël, et les refus déclarés sont **toujours** respectés (`server/draw.js`). Si c'est
  impossible, le tirage est refusé et le diagnostic dit pourquoi.
- Le lendemain de l'événement, la famille est détruite automatiquement (vérifié toutes les
  10 minutes). On garde seulement son nom et la liste des participants dans `archives`, pour la
  relancer l'année suivante.
