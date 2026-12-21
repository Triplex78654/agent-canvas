# Agent Canvas

[English](README.md) · **Français**

Un canvas infini pour piloter **plusieurs IA en ligne de commande en même temps** (Claude Code, Codex, Gemini CLI, Antigravity, Ollama, Qwen, Aider, OpenCode…), les regrouper en équipes et les faire travailler ensemble grâce à un orchestrateur.

- **Consoles** : chaque carte est un vrai terminal où tourne une IA (ou un simple PowerShell).
- **Équipes + orchestrateur** : envoie une mission à une équipe et choisis comment elle travaille :
  - **Répartir** : un chef de projet découpe la mission, chaque IA fait sa partie, puis tout est assemblé ;
  - **Relais** : l'IA 1 commence, sa réponse est transmise automatiquement à l'IA 2, etc. ;
  - **Match** : toutes les IA font la même tâche, chacune dans sa copie du projet ; tu compares les modifications et tu gardes la meilleure version ;
  - **Relecture** : une IA code, une autre lit les modifications, lance les tests et demande des corrections (deux fois au maximum) ;
  - **Débat** et **Parallèle**, dans « Autres modes ».
- **Projet** : choisis le dossier de ton projet ; les consoles s'y lancent et le panneau affiche le vrai statut git.
- **Barre de commande** : tape `@` pour envoyer un prompt à une IA, une équipe ou tout le monde.
- **Un dossier par IA** (au choix) : chaque IA travaille dans sa propre copie du projet. Tu lis ses modifications, puis tu les récupères ou tu les supprimes.
- **Trois thèmes** : verre noir et blanc, verre transparent qui floute ton bureau (Windows 11, macOS) ou classique. Bouton en haut à droite.
- **Reprise** : tout est sauvegardé. Au redémarrage, aucune IA ne se relance toute seule, et un clic reprend la conversation (Claude Code, Codex, OpenCode).
- **Notifications** quand une IA a fini ou t'attend pendant que tu fais autre chose.
- **Vraie consommation** : les tokens affichés pour Claude Code sont lus dans ses propres fichiers de session.

> Agent Canvas ne contient **aucune IA** et ne donne aucun accès gratuit : il pilote les outils déjà installés sur ton PC, avec **tes** comptes et **tes** quotas.

L'interface est en **français et en anglais** (menu **Plus > Language / Langue**).

## Installation (Windows)

1. Télécharge `Agent-Canvas-Setup-x.y.z.exe` dans les [Releases](https://github.com/Triplex78654/agent-canvas/releases/latest).
2. Lance-le. L'app n'étant pas signée, Windows peut afficher « Windows a protégé votre ordinateur » : clique sur **Informations complémentaires**, puis **Exécuter quand même**.
3. Au premier lancement, l'écran **« Mes IA »** te dit quelles IA sont déjà installées et comment installer les autres.

Les mises à jour se font **dans l'app** : elle vérifie toute seule au démarrage (et toutes les 6 h), ou via le bouton **Mises à jour** en haut à droite. La nouvelle version se télécharge en arrière-plan, puis le bouton affiche **« vX.Y.Z prête · Redémarrer »**. Pas besoin de retourner sur GitHub.

**Mac et Linux** (nouveau) : les fichiers `.dmg`, `.AppImage` et `.deb` sont dans la même release. Ils passent les tests automatiques mais ont encore été peu utilisés. Sur Mac, si l'ouverture est bloquée : **Réglages Système > Confidentialité et sécurité > Ouvrir quand même** ; les mises à jour s'y font à la main.

### Installer au moins une IA

| IA | Installation | Compte nécessaire |
|---|---|---|
| Claude Code | `npm install -g @anthropic-ai/claude-code` | Abonnement Claude Pro/Max ou clé API |
| Gemini CLI | `npm install -g @google/gemini-cli` | Clé API Google (la connexion gratuite est fermée depuis juin 2026) |
| Codex | `npm install -g @openai/codex` | Abonnement ChatGPT ou clé API |
| Ollama (100 % local, gratuit) | **Automatique** : s'installe tout seul la première fois que tu lances une console Ollama ou DeepSeek (sinon `winget install Ollama.Ollama`) | Aucun (tourne sur ton PC) |

Les commandes `npm` demandent [Node.js](https://nodejs.org) (version LTS). Après l'installation, ouvre une console dans Agent Canvas, lance l'IA une première fois et connecte-toi.

## Bien démarrer

1. Clique sur **Projet** et choisis le dossier de ton projet.
2. Crée 2 consoles (**Nouvelle console**), choisis une IA pour chacune, puis sélectionne-les et clique sur **Grouper**.
3. Dans l'orchestrateur, choisis un mode (par exemple **Relecture**), écris ta mission et lance-la.
4. La première fois dans un nouveau dossier, certaines IA demandent « Do you trust this folder? » : réponds dans la console, la mission part ensuite toute seule (badge **Action requise**).

## Sécurité : à lire

- Les IA peuvent **lire, modifier et supprimer des fichiers** et lancer des commandes dans le dossier où elles tournent. Certaines (mode « auto ») le font sans demander.
- Mets ton projet sous **git** pour pouvoir annuler ce qu'une IA a cassé, et ne lance jamais d'IA dans un dossier contenant des mots de passe ou des clés.
- En équipe, une IA transmet sa réponse à la suivante : une erreur peut se propager. Relis avant de valider.
- Les missions, relais et messages `@all` ne sont envoyés **qu'aux IA**, jamais à une console « System Shell » (PowerShell exécuterait le texte comme des commandes). Si une IA se ferme dans sa console, la mission suivante la relance au lieu d'être tapée dans le terminal.
- Un match fait faire la même tâche plusieurs fois : il consomme le quota de chaque IA.

## Signaler un problème

Bouton **Support** dans l'app : il ouvre un [ticket GitHub](https://github.com/Triplex78654/agent-canvas/issues) pré-rempli avec un diagnostic (sans aucune clé ni donnée personnelle).

## Développement

```bash
npm install
npm run dev          # Vite + Electron en mode développement
npm run build        # vérification TypeScript + build de l'interface
npm test             # tests automatiques (Vitest)
npm run dist:win     # crée l'installateur dans release/
```

### Publier une nouvelle version

1. **Une seule fois** : double-clique sur `connexion-github.bat` (installe GitHub CLI si besoin et connecte ce PC à ton compte GitHub).
2. **À chaque version** : double-clique sur `publier.bat`. Il récupère les dernières modifications de GitHub, lance les tests (et s'arrête si l'un échoue), augmente le numéro de version et envoie le code sur GitHub. Dès qu'une version sans release arrive sur `main`, **GitHub Actions** (`.github/workflows/release.yml`) refait les tests, fabrique l'installateur sur une machine propre et met la release en ligne (avec `latest.yml`). Suivi : onglet *Actions* du dépôt.
3. Les utilisateurs reçoivent la nouvelle version tout seuls (vérification au démarrage, toutes les 6 h, ou via le bouton **Mises à jour** de l'app).

Chaque push est vérifié automatiquement (TypeScript, build, tests) par `.github/workflows/ci.yml`.

Organisation du code : `src/App.tsx` (canvas), `src/hooks/` (actions d'équipe, sauvegarde auto), `src/lib/` (fonctions pures testées : texte des terminaux, mise en page, sauvegarde), `src/components/`, `packages/agent-terminal-text/` (lecture des terminaux, réutilisable), `electron/` (fenêtre, terminaux, mises à jour), `tests/`.

Une version au moteur réécrit en Rust (Tauri) existe dans `src-tauri/`. Elle est publiée en version d'essai et ne se met pas à jour toute seule.

Stack : Electron, React, TypeScript, Vite, Tailwind, React Flow (`@xyflow/react`), xterm.js, node-pty.

## Licence

[MIT](LICENSE)
