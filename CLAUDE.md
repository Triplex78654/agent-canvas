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
- Préversion Rust : étiquette `rust-v<version>`, la même version que `package.json`. Les applis Rust installées lisent `latest.json` dans la release fixe `rust-latest`. Il faut le secret GitHub `TAURI_SIGNING_PRIVATE_KEY` ; sans lui, pas de mise à jour automatique. Ne change jamais la clé publique de `tauri.conf.json` : les applis déjà installées refuseraient les mises à jour.

## Avant de dire que c'est fini
`npm run build`, `npm test`, et `npm run test:desktop` si `electron/` ou les terminaux ont changé.

## Pièges
- Textes : `t('texte français')` dans le code, traduction dans `src/i18n/en.ts`. Un test échoue s'il en manque une.
- Interface à jour au 22/12/2026 : React 19, Vite 8, TypeScript 7, React Flow 13, xterm 6. Une montée de version majeure à la fois, jamais au passage d'une autre tâche, avec une comparaison avant/après des deux thèmes.
- React Flow 13 range ses styles dans la couche CSS `xyflow` (ordre fixé en haut de `src/index.css`) et colore ses boutons avec `color`, pas `fill`.
- `src/lib/xtermScaleFix.ts` corrige la souris dans le canevas zoomé avec une partie interne d'xterm : à revérifier à chaque version d'xterm.
