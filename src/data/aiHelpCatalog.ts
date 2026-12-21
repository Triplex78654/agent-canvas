import { t } from '../i18n';
import { AgentCommandType } from '../types';

export interface AiCommandHelpItem {
  command: string;
  description: string;
   canRunDirectly?: boolean;
}

export interface AiPromptExample {
  title: string;
  prompt: string;
}

export interface AiGuideEntry {
  id: AgentCommandType;
  name: string;
  tagline: string;
  beginnerSummary: string;
  bestFor: string[];
  difficulty: string;
  costSummary: string;
  desktopSetupSteps: string[];
  freeKeyUrl?: string;
  freeKeyLabel?: string;
  commands: AiCommandHelpItem[];
  starterPrompts: AiPromptExample[];
  troubleshooting: string[];
}

export const AI_HELP_CATALOG: Record<AgentCommandType, AiGuideEntry> = {
  agy: {
    id: 'agy',
    name: 'Antigravity (Argon 4)',
    tagline: t('L’agent de code ultra-puissant de Google DeepMind'),
    beginnerSummary:
      t('Antigravity est un assistant IA conçu pour coder, réfléchir en profondeur et résoudre des problèmes complexes. Tu peux même choisir sa puissance (Argon 4 Low, Medium, High ou Claude Sonnet/Opus).'),
    bestFor: [
      t('Créer des projets complets de A à Z'),
      t('Résoudre des bugs difficiles'),
      t('Comparer plusieurs niveaux de raisonnement'),
    ],
    difficulty: t('Facile'),
    costSummary: t('Inclus dans l’abonnement Antigravity.'),
    freeKeyUrl: 'https://aistudio.google.com/app/apikey',
    freeKeyLabel: t('Obtenir une clé Google AI Studio gratuite'),
    desktopSetupSteps: [
      t('Installe la commande `agy` : si elle manque, la console affiche comment faire.'),
      t('Choisis le modèle, puis clique sur « Démarrer ».'),
    ],
    commands: [
      {
        command: '/help',
        description: t('Voir toutes les commandes disponibles dans Antigravity.'),
        canRunDirectly: true,
      },
      {
        command: '/plan',
        description: t('Demande à l’IA de préparer un plan étape par étape avant de coder.'),
        canRunDirectly: true,
      },
      {
        command: '/compact',
        description: t('Résume la conversation pour libérer de la mémoire (économise les tokens).'),
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: t('Nettoie l’écran du terminal.'),
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: t('Expliquer simplement'),
        prompt: t('Explique-moi comment fonctionne une API web comme si j’avais 12 ans, avec un exemple concret.'),
      },
      {
        title: t('Créer un mini-jeu'),
        prompt: t('Crée le code complet d’un jeu Pong en un seul fichier HTML/JS moderne que je peux ouvrir dans mon navigateur.'),
      },
      {
        title: t('Plan d’application'),
        prompt: t('Propose-moi une architecture simple et gratuite pour créer un site web avec mes potes.'),
      },
    ],
    troubleshooting: [
      t('Si la réponse est longue : tu peux appuyer sur Ctrl + C dans le terminal pour l’arrêter à tout moment.'),
    ],
  },

  gemini: {
    id: 'gemini',
    name: 'Gemini CLI (Google)',
    tagline: t('L’IA de Google en terminal, avec ta clé API Google'),
    beginnerSummary:
      t('Gemini CLI demande maintenant une clé API : depuis juin 2026, Google a fermé la connexion gratuite « Sign in with Google » et renvoie vers Antigravity (agy).'),
    bestFor: [
      t('Poser des questions longues (grande mémoire)'),
      t('Analyser du texte, du code ou des idées'),
    ],
    difficulty: t('Très Facile'),
    costSummary: t('Selon ta clé API : gratuit tant que ton projet AI Studio a du quota gratuit, sinon facturé (crédits prépayés). Erreur 402 = plus de crédits.'),
    freeKeyUrl: 'https://aistudio.google.com/app/apikey',
    freeKeyLabel: t('Créer ma clé Gemini (Google AI Studio)'),
    desktopSetupSteps: [
      t('Installe Gemini CLI sur ton PC avec : `npm install -g @google/gemini-cli`'),
      t('Lance la console et choisis « Use Gemini API Key », puis colle ta clé (aistudio.google.com/app/apikey).'),
      t('Message « This client is no longer supported » ou erreur 402 : la connexion Google gratuite n’existe plus ou ton projet n’a plus de crédits. Utilise Antigravity (agy) à la place.'),
    ],
    commands: [
      {
        command: '/help',
        description: t('Affiche l’aide et les raccourcis de Gemini.'),
        canRunDirectly: true,
      },
      {
        command: '/stats',
        description: t('Affiche ta consommation de tokens sur la session.'),
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: t('Efface la conversation affichée à l’écran.'),
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: t('Trouver des idées'),
        prompt: t('Donne-moi 5 idées de projets faciles et stylés à faire ce week-end, même si je débute.'),
      },
      {
        title: t('Corriger un texte / mail'),
        prompt: t('Aide-moi à rédiger un message clair et pro pour présenter mon projet.'),
      },
      {
        title: t('Apprendre à coder'),
        prompt: t('Montre-moi les bases du HTML, CSS et JavaScript en 5 minutes avec des exemples.'),
      },
    ],
    troubleshooting: [
      t('Ta clé doit être collée dans Gemini CLI, au premier démarrage.'),
    ],
  },

  claude: {
    id: 'claude',
    name: 'Claude Code (Anthropic)',
    tagline: t('L’agent de code d’Anthropic'),
    beginnerSummary:
      t('Claude est apprécié des développeurs : il explique ce qu’il fait et produit un code soigné. Il faut un abonnement Claude ou une clé Anthropic.'),
    bestFor: [
      t('Coder des interfaces modernes et propres'),
      t('Débugger un programme qui plante'),
      t('Rédiger des explications très naturelles'),
    ],
    difficulty: t('Facile'),
    costSummary: t('Payant : abonnement Claude, ou clé API Anthropic.'),
    desktopSetupSteps: [
      t('Installe Claude Code sur ton PC : `npm install -g @anthropic-ai/claude-code`'),
      t('Lance la console et connecte ton compte Claude Pro/Max avec `/login`.'),
    ],
    commands: [
      {
        command: '/help',
        description: t('Liste toutes les commandes de Claude Code.'),
        canRunDirectly: true,
      },
      {
        command: '/compact',
        description: t('Compresse l’historique pour économiser ton quota de 5 heures (PC).'),
        canRunDirectly: true,
      },
      {
        command: '/cost',
        description: t('Affiche le coût ou les tokens utilisés pendant la session (PC).'),
        canRunDirectly: true,
      },
      {
        command: '/init',
        description: t('Analyse ton dossier de projet et crée un fichier guide CLAUDE.md (PC).'),
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: t('Remet la conversation à zéro.'),
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: t('Créer un site moderne'),
        prompt: t('Crée une belle page d’accueil moderne en HTML + Tailwind CSS avec un thème sombre.'),
      },
      {
        title: t('Vérifier mon code'),
        prompt: t('Quelles sont les erreurs les plus fréquentes quand on débute en JavaScript et comment les éviter ?'),
      },
    ],
    troubleshooting: [
      t('Pas d’abonnement Claude ? Utilise plutôt Ollama, gratuit sur ton PC.'),
    ],
  },

  codex: {
    id: 'codex',
    name: 'Codex CLI (OpenAI / ChatGPT)',
    tagline: t('L’agent officiel d’OpenAI (les créateurs de ChatGPT)'),
    beginnerSummary:
      t('C’est la version terminal de ChatGPT spécialisée pour l’informatique et la programmation. Très rapide et polyvalent.'),
    bestFor: [
      t('Générer des scripts rapides'),
      t('Poser toutes les questions que tu poserais à ChatGPT'),
      t('Travailler en binôme avec Claude dans une équipe'),
    ],
    difficulty: t('Facile'),
    costSummary: t('Payant : abonnement ChatGPT, ou clé API OpenAI.'),
    freeKeyUrl: 'https://platform.openai.com/api-keys',
    freeKeyLabel: t('Gérer mes clés OpenAI'),
    desktopSetupSteps: [
      t('Installe Codex CLI : `npm install -g @openai/codex`'),
      t('Connecte ton compte ChatGPT Plus ou ta clé OpenAI au premier lancement.'),
    ],
    commands: [
      {
        command: '/help',
        description: t('Affiche les commandes disponibles dans Codex.'),
        canRunDirectly: true,
      },
      {
        command: '/model',
        description: t('Permet de changer le modèle OpenAI utilisé.'),
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: t('Efface l’écran du terminal.'),
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: t('Script d’automatisation'),
        prompt: t('Écris un petit script Python simple qui trie automatiquement les fichiers de mon dossier Téléchargements.'),
      },
      {
        title: t('Résumé express'),
        prompt: t('Explique-moi la différence entre le Frontend et le Backend dans un site web avec une analogie de restaurant.'),
      },
    ],
    troubleshooting: [
      t('Au premier démarrage, connecte-toi avec ton compte ChatGPT dans le navigateur qui s’ouvre.'),
    ],
  },

  ollama: {
    id: 'ollama',
    name: 'Ollama (Qwen2.5 Local)',
    tagline: t('Gratuit, tourne sur ton propre PC'),
    beginnerSummary:
      t('Ollama fait tourner une IA directement sur ton ordinateur, sans rien envoyer sur Internet et sans abonnement.'),
    bestFor: [
      t('Utiliser une IA gratuite et sans quota'),
      t('Coder ou discuter en privé sur son PC'),
      t('Apprendre sans jamais payer un centime'),
    ],
    difficulty: t('Très Facile'),
    costSummary: t('100 % GRATUIT (0 €) — Aucun abonnement ni carte bancaire.'),
    freeKeyUrl: 'https://ollama.com/download',
    freeKeyLabel: t('Télécharger Ollama gratuitement pour Windows/Mac'),
    desktopSetupSteps: [
      t('1. Télécharge et installe Ollama sur ollama.com (ou tape `winget install Ollama.Ollama` dans System Shell).'),
      t('2. Clique sur « Démarrer » : le modèle `qwen2.5-coder` est téléchargé puis lancé.'),
    ],
    commands: [
      {
        command: '/help',
        description: t('Affiche l’aide du terminal.'),
        canRunDirectly: true,
      },
      {
        command: '/bye',
        description: t('Quitte la session Ollama proprement.'),
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: t('Efface l’écran du terminal.'),
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: t('Test rapide'),
        prompt: t('Salut ! Présente-toi en 3 lignes et dis-moi ce que tu sais faire.'),
      },
      {
        title: t('Générer une page HTML'),
        prompt: t('Crée une calculatrice moderne et stylée en HTML/CSS/JS dans un seul bloc de code.'),
      },
    ],
    troubleshooting: [
      t('Si Ollama ne répond pas, vérifie qu’il est installé et ouvert (icône près de l’horloge).'),
    ],
  },

  deepseek: {
    id: 'deepseek',
    name: t('DeepSeek R1 (Raisonnement)'),
    tagline: t('Le champion gratuit des maths, de la logique et du raisonnement'),
    beginnerSummary:
      t('DeepSeek R1 est spécialisé dans la réflexion étape par étape avant de répondre. Gratuit sur ton PC avec Ollama.'),
    bestFor: [
      t('Résoudre des problèmes de logique, maths ou algorithmes'),
      t('Trouver pourquoi un code compliqué ne marche pas'),
      t('Avoir une IA gratuite ultra-intelligente'),
    ],
    difficulty: t('Très Facile'),
    costSummary: t('Gratuit avec Ollama.'),
    freeKeyUrl: 'https://ollama.com/download',
    freeKeyLabel: t('Télécharger Ollama'),
    desktopSetupSteps: [
      t('Assure-toi d’avoir installé Ollama (`ollama.com`).'),
      t('Clique sur « Démarrer » : cela lance `ollama run deepseek-r1` sur ton PC.'),
    ],
    commands: [
      {
        command: '/help',
        description: t('Affiche les commandes disponibles.'),
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: t('Efface le terminal.'),
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: t('Défi logique'),
        prompt: t('Résous cette énigme étape par étape : J’ai 2 sabliers, un de 4 minutes et un de 7 minutes. Comment mesurer exactement 9 minutes ?'),
      },
      {
        title: t('Optimisation'),
        prompt: t('Explique-moi comment fonctionne un algorithme de recherche rapide avec un exemple très simple.'),
      },
    ],
    troubleshooting: [
      t('Sur un PC portable sans grosse carte graphique, DeepSeek R1 local peut mettre quelques secondes à démarrer : c’est tout à fait normal !'),
    ],
  },

  qwen: {
    id: 'qwen',
    name: 'Qwen3 Coder CLI',
    tagline: t('L’IA d’Alibaba ultra-forte en programmation'),
    beginnerSummary:
      t('Qwen Coder est un très bon modèle ouvert pour le code. Il fonctionne avec une clé OpenRouter ou DashScope, ou avec Ollama.'),
    bestFor: [
      t('Écrire du code React, Python, HTML, C++'),
      t('Travailler en équipe avec Claude ou DeepSeek'),
    ],
    difficulty: t('Facile'),
    costSummary: t('Gratuit via OpenRouter (modèles free) ou clé API DashScope.'),
    freeKeyUrl: 'https://openrouter.ai/keys',
    freeKeyLabel: t('Obtenir une clé OpenRouter'),
    desktopSetupSteps: [
      t('Installe Qwen Code CLI : `npm install -g @qwen-code/qwen-code`'),
      t('Configure ta clé API ou branche-le sur ton Ollama local.'),
    ],
    commands: [
      {
        command: '/help',
        description: t('Affiche l’aide de Qwen Code.'),
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: t('Nettoie la console.'),
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: t('Créer un composant web'),
        prompt: t('Crée une carte de profil animée en HTML et CSS moderne.'),
      },
    ],
    troubleshooting: [
      t('Le plus simple est une clé OpenRouter, à coller dans Qwen au premier démarrage.'),
    ],
  },

  kimi: {
    id: 'kimi',
    name: 'Kimi K2 CLI (Moonshot)',
    tagline: t('L’IA spécialisée dans les très longs documents et le code'),
    beginnerSummary:
      t('Kimi K2 est célèbre pour sa capacité à retenir d’énormes quantités d’informations d’un seul coup sans perdre le fil.'),
    bestFor: [
      t('Résumer de très longs textes ou fichiers'),
      t('Avoir un 3e avis indépendant dans une équipe d’IA'),
    ],
    difficulty: t('Facile'),
    costSummary: t('Clé API Moonshot AI ou clé universelle OpenRouter.'),
    freeKeyUrl: 'https://openrouter.ai/keys',
    freeKeyLabel: t('Utiliser via OpenRouter'),
    desktopSetupSteps: [
      t('Au premier démarrage, Kimi te demande ta clé.'),
    ],
    commands: [
      {
        command: '/help',
        description: t('Affiche l’aide du terminal.'),
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: t('Efface l’écran.'),
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: t('Synthèse claire'),
        prompt: t('Fais-moi une fiche de révision ultra-claire en 5 points sur le fonctionnement d’Internet.'),
      },
    ],
    troubleshooting: [
      t('Astuce : une seule clé OpenRouter débloque Kimi K2, Qwen, DeepSeek, Claude et Gemini d’un coup !'),
    ],
  },

  aider: {
    id: 'aider',
    name: 'Aider Pair AI',
    tagline: t('Le compagnon de programmation en binôme dans le terminal'),
    beginnerSummary:
      t('Aider est un outil open source qui modifie directement tes fichiers et fait les commits git pour toi.'),
    bestFor: [
      t('Modifier plusieurs fichiers d’un projet existant'),
      t('Générer du code structuré'),
    ],
    difficulty: t('Intermédiaire'),
    costSummary: t('Outil 100 % gratuit (0 € avec Ollama).'),
    freeKeyUrl: 'https://aider.chat',
    freeKeyLabel: t('Site officiel Aider'),
    desktopSetupSteps: [
      t('Installe Aider sur ton PC : `pip install aider-chat`'),
      t('Pour l’utiliser gratuitement avec Ollama : `aider --model ollama/qwen2.5-coder`'),
    ],
    commands: [
      {
        command: '/help',
        description: t('Liste les commandes d’Aider.'),
        canRunDirectly: true,
      },
      {
        command: '/add',
        description: t('Ajoute un fichier au contexte d’Aider (/add fichier.js).'),
        canRunDirectly: false,
      },
      {
        command: '/undo',
        description: t('Annule la dernière modification faite par Aider.'),
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: t('Vide l’historique de chat.'),
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: t('Refactoriser du code'),
        prompt: t('Montre-moi comment structurer proprement un projet web débutant (dossiers et fichiers).'),
      },
    ],
    troubleshooting: [
      t('Si tu débutes complètement, commence plutôt par Ollama ou Antigravity, plus simples.'),
    ],
  },

  opencode: {
    id: 'opencode',
    name: 'OpenCode CLI',
    tagline: t('L’agent de terminal open-source multi-modèles'),
    beginnerSummary:
      t('OpenCode est une interface de terminal moderne et open-source qui permet de brancher n’importe quel modèle IA (gratuit ou payant).'),
    bestFor: [
      t('Tester différents fournisseurs d’IA'),
      t('Avoir un agent léger et rapide'),
    ],
    difficulty: t('Facile'),
    costSummary: t('Gratuit avec les modèles gratuits ou Ollama.'),
    freeKeyUrl: 'https://aistudio.google.com/app/apikey',
    freeKeyLabel: t('Clé Gemini Gratuite'),
    desktopSetupSteps: [
      t('Installe OpenCode sur PC : `npm i -g opencode-ai`'),
    ],
    commands: [
      {
        command: '/help',
        description: t('Affiche l’aide.'),
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: t('Efface le terminal.'),
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: t('Question rapide'),
        prompt: t('Donne-moi les 10 raccourcis clavier Windows les plus utiles à connaître absolument.'),
      },
    ],
    troubleshooting: [
      t('Au premier démarrage, choisis ton fournisseur et colle ta clé dans OpenCode.'),
    ],
  },

  shell: {
    id: 'shell',
    name: 'System Shell (PowerShell)',
    tagline: t('Le vrai terminal de ton PC'),
    beginnerSummary:
      t('Ouvre un vrai terminal pour lancer ton serveur, installer des outils ou utiliser Git.'),
    bestFor: [
      t('Lancer `npm run dev` ou `git status`'),
      t('Installer Ollama ou Node.js sur son PC'),
      t('Apprendre les commandes du terminal sans risque'),
    ],
    difficulty: t('Facile'),
    costSummary: t('100 % Gratuit (Système).'),
    desktopSetupSteps: [
      t('Clique sur « Démarrer » pour ouvrir le terminal dans ton dossier.'),
    ],
    commands: [
      {
        command: '/help',
        description: t('Voir l’aide du terminal.'),
        canRunDirectly: true,
      },
      {
        command: 'winget install Ollama.Ollama',
        description: t('Installe Ollama gratuitement sur Windows.'),
        canRunDirectly: false,
      },
      {
        command: 'ollama list',
        description: t('Affiche les modèles IA gratuits déjà téléchargés sur ton PC.'),
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: t('Efface l’écran.'),
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: t('Commandes de base'),
        prompt: t('Quelles sont les 5 commandes de terminal les plus utiles sur Windows PowerShell pour un débutant ?'),
      },
    ],
    troubleshooting: [
    ],
  },
};
