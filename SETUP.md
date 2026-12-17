# SETUP.md

Pourquoi le projet est configuré ainsi. Pour lancer le projet, voir le [README](README.md). Pour les
conventions de code, voir [AGENTS.md](AGENTS.md).

Contexte : hackathon d'une journée (environ 7 heures), équipes de 5 ou 6 étudiants de la 1ère à la
3ème année, sujet révélé le matin. En 7 heures à 6, le principal risque n'est pas le code imparfait
mais les blocages entre coéquipiers. Chaque choix ci-dessous protège soit le temps de l'équipe,
soit `main`.

## Stack

| Choix                               | Pourquoi                                                                                                                                                                   |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vite plutôt que Next.js             | Sans backend, Next.js n'apporte rien et ajoute des pièges pour débutants (composants serveur et client, erreurs d'hydratation). Vite démarre en moins d'une seconde.       |
| Tailwind + shadcn/ui                | Un rendu soigné rapidement. Les composants shadcn sont copiés dans `src/components/ui/`, donc modifiables, contrairement à une bibliothèque comme MUI dont on subit l'API. |
| React Router, une page par fichier  | Le sujet est inconnu, mais une page par binôme dans `src/pages/` permet de travailler en parallèle sans toucher aux mêmes fichiers.                                        |
| `localStorage` plutôt qu'un backend | Suffisant pour une démo sur une machine. Supabase reste la solution de secours si le sujet impose du multi-utilisateur ou du temps réel.                                   |

## TypeScript et lint : signaler sans bloquer

| Choix                                              | Pourquoi                                                                                                                                              |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `strict: true`                                     | Garde l'intérêt de TypeScript : les `undefined` sont détectés avant la démo.                                                                          |
| `noUnusedLocals` et `noUnusedParameters` à `false` | `npm run build` exécute `tsc`. Une variable oubliée en erreur bloquerait le build, donc le déploiement. oxlint la signale en warning à la place.      |
| oxlint plutôt qu'ESLint                            | C'est le linter fourni par défaut par le template Vite actuel. Les règles sont en warning, sauf `rules-of-hooks` (l'enfreindre provoque un vrai bug). |

## Docker : le même Node pour tous

`npm run dev` recharge déjà la page instantanément sans Docker. Docker sert surtout à garantir la
même version de Node sur toutes les machines.

| Choix                                            | Pourquoi                                                                                                                                                      |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dossier entier monté, `node_modules` compris     | Sinon VS Code (qui tourne hors du conteneur) ne voit pas les types : plus d'autocomplétion, du rouge partout.                                                 |
| Image `node:26-slim` (Debian) plutôt qu'`alpine` | Les binaires natifs installés dans le conteneur (esbuild, rollup, oxlint) doivent aussi marcher sur l'hôte Linux, qui utilise la même bibliothèque C (glibc). |
| Utilisateur `node` (uid 1000) plutôt que root    | Sinon `node_modules` appartient à root sur l'hôte et il faut `sudo` pour le supprimer.                                                                        |
| Pas de polling                                   | Sous Linux, les notifications de modification de fichiers traversent le montage : le hot reload reste instantané.                                             |

Sous Windows ou macOS, ou si `id -u` ne renvoie pas 1000 : utiliser `npm run dev` en local.

## Git et collaboration : éviter les conflits avant qu'ils arrivent

| Choix                                                   | Pourquoi                                                                                                                                                                           |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prettier au format à l'enregistrement, fins de ligne LF | Sans ça, deux éditeurs configurés différemment réécrivent des fichiers entiers et chaque PR entre en conflit avec les autres.                                                      |
| Squash merge uniquement                                 | Une PR devient un seul commit sur `main`, qu'un `git revert` suffit à annuler. Le titre de la PR devient le message du commit, d'où Conventional Commits sur les titres seulement. |
| PR obligatoire, 0 approbation, contournement admin      | `main` est protégée sans attendre de relecture. Le contournement admin sert au correctif urgent juste avant la démo.                                                               |
| `AGENTS.md` et `CLAUDE.md`                              | L'IA est autorisée. Sans consignes communes, chaque outil (Claude Code, Copilot, Cursor) produit son propre style.                                                                 |

## Hébergement et vérification

| Choix                          | Pourquoi                                                                                                                                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Pas de Vercel                  | L'API garde ses données dans un fichier SQLite. Sur Vercel, le disque est en lecture seule et `/tmp` est propre à chaque instance : le tirage disparaîtrait d'une requête à l'autre.             |
| Un seul serveur Node (Railway) | `npm start` sert l'API et le front construit sur le même port, avec un volume pour garder `santa.db`. Le serveur renvoie `index.html` pour toute route inconnue, donc recharger une page marche. |
| GitHub Action `build` comme CI | `.github/workflows/ci.yml` exécute `npm ci && npm run build` sur chaque PR et affiche un check sur GitHub. Lint et tests ne sont pas vérifiés, volontairement.                                   |
| Dépôt public                   | GitHub Free ne protège une branche que sur un dépôt public.                                                                                                                                      |

## Reste à configurer

### Ruleset sur `main` (après la première exécution de la CI)

Settings > Rules > Rulesets > New branch ruleset :

- Enforcement status : Active
- Bypass list : Repository admin
- Target branches : Include default branch
- Restrict deletions
- Require a pull request before merging : 0 approbation, méthode de merge autorisée : Squash
- Require status checks to pass : ajouter le check `build` (il n'apparaît qu'après une première exécution de la CI)
- Block force pushes

Settings > General > Pull Requests : décocher « Allow merge commits » et « Allow rebase merging »,
laisser « Automatically delete head branches » décoché.
