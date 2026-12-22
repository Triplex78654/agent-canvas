# Agent Canvas

Appli de bureau (Electron + React) qui pilote plusieurs IA en ligne de commande sur un canevas infini. Dépôt public.
Réponds en français au propriétaire. Commentaires et docs publiques en anglais, avec `README.fr.md` tenu à jour en même temps que `README.md`.

@CONTRIBUTING.md

## Deux moteurs
- `electron/` : version publiée, celle que les gens utilisent.
- `src-tauri/` : même appli avec un moteur Rust (Tauri 2), en préversion. L'interface `src/` est commune : un changement d'interface doit marcher avec les deux.
- Vérifier le moteur Rust : `npm run test:rust`.

## Publication
- **Un push sur `main` avec une nouvelle `version` dans `package.json` publie l'appli à tous les utilisateurs** (`release.yml`). Ne change pas ce numéro et ne fusionne pas dans `main` sans accord.
- Les étiquettes `rust-v*` publient une préversion Rust.

## Avant de dire que c'est fini
`npm run build`, `npm test`, et `npm run test:desktop` si `electron/` ou les terminaux ont changé.

## Pièges
- Textes : `t('texte français')` dans le code, traduction dans `src/i18n/en.ts`. Un test échoue s'il en manque une.
- Dépendances en retard d'une version majeure (React, xterm, React Flow, lucide, Vite) : une migration à la fois, jamais au passage d'une autre tâche.
