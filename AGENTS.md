# AGENTS.md

Consignes pour les assistants IA (Claude Code, Copilot, Cursor, Codex...) et pour l'équipe.
Projet de hackathon d'une journée : privilégier du code simple qui marche, livré vite.

## Stack

- Vite + React 19 + TypeScript (`strict`), sans backend.
- Style : Tailwind CSS v4 uniquement (pas de fichiers `.css` par composant, pas de CSS-in-JS).
- Couleurs : palette de Noël définie dans `src/index.css` (`christmas-red`, `christmas-green`,
  `christmas-gold`, `christmas-snow`, `christmas-night`), utilisable en classes Tailwind
  (`bg-christmas-red`, `text-christmas-green`...). Les composants shadcn l'utilisent déjà via
  `primary` (rouge) et `ring` (or). Texte blanc sur red ou green, texte `christmas-night` sur gold
  ou snow. Préférer ces tokens aux couleurs en dur (`#hex`) ou aux couleurs Tailwind par défaut
  (`bg-red-600`), pour garder un rendu cohérent.
- Composants : shadcn/ui dans `src/components/ui/`. Ajouter un composant : `npx shadcn@latest add <nom>`.
- Icônes : `lucide-react`.
- Routage : React Router (mode librairie), routes déclarées dans `src/router.tsx`.
- Données : `localStorage` pour la persistance, données factices en JSON dans `src/data/`.
- Pas de nouvelle dépendance sans accord de l'équipe.

## Arborescence

- `src/pages/XxxPage.tsx` : une page par fichier, export nommé (`export function XxxPage`).
- `src/components/` : composants partagés entre plusieurs pages.
- `src/components/ui/` : composants shadcn générés, à ne pas réécrire à la main.
- `src/lib/` : fonctions utilitaires sans JSX.
- `src/data/` : données factices.
- Imports internes avec l'alias `@/` (ex. `import { Button } from '@/components/ui/button'`).

## Commandes

- Lancer : `docker compose up` (ou `npm run dev`), puis http://localhost:5173
- Vérifier avant une PR : `npm run build` (types + build, c'est ce que Vercel exécute)
- Lint (non bloquant) : `npm run lint`
- Formater : `npm run format`

## Git

- Jamais de push direct sur `main` : une branche `feat/<sujet>` ou `fix/<sujet>`, puis une PR.
- Le titre de la PR suit Conventional Commits (`feat: page panier`, `fix: calcul du total`) :
  les PR sont fusionnées en squash, donc ce titre devient le message du commit sur `main`.
- Petites PR, fusionnées souvent (idéalement moins d'une heure de travail).
