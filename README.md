# alliwantfor-claudemax-is-tokens

Hackathon de Noël uha40.

## Démarrer

```bash
git clone https://github.com/heyshepa/alliwantfor-claudemax-is-tokens.git
cd alliwantfor-claudemax-is-tokens
docker compose up
```

Ouvrir http://localhost:5173. Chaque fichier enregistré met la page à jour sans rechargement.

Le premier lancement installe les dépendances (environ 1 minute). `Ctrl+C` pour arrêter.

**Sans Docker** (Windows, macOS, ou `id -u` différent de 1000) : Node 22.13 ou plus, puis
`npm install` et `npm run dev`.

## API (secrets du tirage)

Le tirage et les solutions d'énigmes restent sur le serveur. Sans Docker, lancer aussi
`npm run dev:api` dans un second terminal (et `npm run seed` la première fois pour les données de
démo). Routes et exemples : voir [server/README.md](server/README.md).

## Commandes

| Commande         | Rôle                                                   |
| ---------------- | ------------------------------------------------------ |
| `npm run build`  | Vérifie les types et construit le site (comme Vercel)  |
| `npm run lint`   | Signale les erreurs probables (n'empêche pas le build) |
| `npm run format` | Formate tout le code avec Prettier                     |

Avec Docker, préfixer par `docker compose exec web` (ex. `docker compose exec web npm run build`).

## Travailler à plusieurs

1. `git switch main && git pull`
2. `git switch -c feat/mon-sujet`
3. Coder, commiter, `git push -u origin feat/mon-sujet`
4. Ouvrir une PR avec un titre du type `feat: page panier`
5. Vérifier la preview Vercel, puis « Squash and merge »

Conventions de code : voir [AGENTS.md](AGENTS.md). Pourquoi le projet est configuré ainsi : voir [SETUP.md](SETUP.md).

## Éditeur

VS Code : installer les extensions recommandées (notification à l'ouverture du projet).
Le code est formaté automatiquement à l'enregistrement.
