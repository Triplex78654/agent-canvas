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
  difficulty: 'Très Facile' | 'Facile' | 'Intermédiaire';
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
    tagline: 'L’agent de code ultra-puissant de Google DeepMind',
    beginnerSummary:
      'Antigravity est un assistant IA conçu pour coder, réfléchir en profondeur et résoudre des problèmes complexes. Tu peux même choisir sa puissance (Argon 4 Low, Medium, High ou Claude Sonnet/Opus).',
    bestFor: [
      'Créer des projets complets de A à Z',
      'Résoudre des bugs difficiles',
      'Comparer plusieurs niveaux de raisonnement',
    ],
    difficulty: 'Facile',
    costSummary: 'Inclus dans l’abonnement Antigravity.',
    freeKeyUrl: 'https://aistudio.google.com/app/apikey',
    freeKeyLabel: 'Obtenir une clé Google AI Studio gratuite',
    desktopSetupSteps: [
      'Installe la commande `agy` (bouton Installer dans la console).',
      'Choisis le modèle, puis clique sur « Démarrer ».',
    ],
    commands: [
      {
        command: '/help',
        description: 'Voir toutes les commandes disponibles dans Antigravity.',
        canRunDirectly: true,
      },
      {
        command: '/plan',
        description: 'Demande à l’IA de préparer un plan étape par étape avant de coder.',
        canRunDirectly: true,
      },
      {
        command: '/compact',
        description: 'Résume la conversation pour libérer de la mémoire (économise les tokens).',
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: 'Nettoie l’écran du terminal.',
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: 'Expliquer simplement',
        prompt: 'Explique-moi comment fonctionne une API web comme si j’avais 12 ans, avec un exemple concret.',
      },
      {
        title: 'Créer un mini-jeu',
        prompt: 'Crée le code complet d’un jeu Pong en un seul fichier HTML/JS moderne que je peux ouvrir dans mon navigateur.',
      },
      {
        title: 'Plan d’application',
        prompt: 'Propose-moi une architecture simple et gratuite pour créer un site web avec mes potes.',
      },
    ],
    troubleshooting: [
      'Si la réponse est longue : tu peux appuyer sur Ctrl + C dans le terminal pour l’arrêter à tout moment.',
    ],
  },

  gemini: {
    id: 'gemini',
    name: 'Gemini CLI (Google)',
    tagline: 'L’IA de Google en terminal, avec ta clé API Google',
    beginnerSummary:
      'Gemini CLI demande maintenant une clé API : depuis juin 2026, Google a fermé la connexion gratuite « Sign in with Google » et renvoie vers Antigravity (agy).',
    bestFor: [
      'Débuter sans rien payer (0 €)',
      'Poser des questions longues (grande mémoire)',
      'Analyser du texte, du code ou des idées',
    ],
    difficulty: 'Très Facile',
    costSummary: 'Selon ta clé API : gratuit tant que ton projet AI Studio a du quota gratuit, sinon facturé (crédits prépayés). Erreur 402 = plus de crédits.',
    freeKeyUrl: 'https://aistudio.google.com/app/apikey',
    freeKeyLabel: 'Créer ma clé Gemini (Google AI Studio)',
    desktopSetupSteps: [
      'Installe Gemini CLI sur ton PC avec : `npm install -g @google/gemini-cli`',
      'Lance la console et choisis « Use Gemini API Key », puis colle ta clé (aistudio.google.com/app/apikey).',
      'Message « This client is no longer supported » ou erreur 402 : la connexion Google gratuite n’existe plus ou ton projet n’a plus de crédits. Utilise Antigravity (agy) à la place.',
    ],
    commands: [
      {
        command: '/help',
        description: 'Affiche l’aide et les raccourcis de Gemini.',
        canRunDirectly: true,
      },
      {
        command: '/stats',
        description: 'Affiche ta consommation de tokens sur la session.',
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: 'Efface la conversation affichée à l’écran.',
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: 'Trouver des idées',
        prompt: 'Donne-moi 5 idées de projets faciles et stylés à faire ce week-end, même si je débute.',
      },
      {
        title: 'Corriger un texte / mail',
        prompt: 'Aide-moi à rédiger un message clair et pro pour présenter mon projet.',
      },
      {
        title: 'Apprendre à coder',
        prompt: 'Montre-moi les bases du HTML, CSS et JavaScript en 5 minutes avec des exemples.',
      },
    ],
    troubleshooting: [
      'Ta clé doit être collée dans Gemini CLI, au premier démarrage.',
    ],
  },

  claude: {
    id: 'claude',
    name: 'Claude Code (Anthropic)',
    tagline: 'La référence mondiale pour écrire du code propre et sans bug',
    beginnerSummary:
      'Claude est apprécié des développeurs : il explique ce qu’il fait et produit un code soigné. Il faut un abonnement Claude ou une clé Anthropic.',
    bestFor: [
      'Coder des interfaces modernes et propres',
      'Débugger un programme qui plante',
      'Rédiger des explications très naturelles',
    ],
    difficulty: 'Facile',
    costSummary: 'Payant : abonnement Claude, ou clé API Anthropic.',
    desktopSetupSteps: [
      'Installe Claude Code sur ton PC : `npm install -g @anthropic-ai/claude-code`',
      'Lance la console et connecte ton compte Claude Pro/Max avec `/login`.',
    ],
    commands: [
      {
        command: '/help',
        description: 'Liste toutes les commandes de Claude Code.',
        canRunDirectly: true,
      },
      {
        command: '/compact',
        description: 'Compresse l’historique pour économiser ton quota de 5 heures (PC).',
        canRunDirectly: true,
      },
      {
        command: '/cost',
        description: 'Affiche le coût ou les tokens utilisés pendant la session (PC).',
        canRunDirectly: true,
      },
      {
        command: '/init',
        description: 'Analyse ton dossier de projet et crée un fichier guide CLAUDE.md (PC).',
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: 'Remet la conversation à zéro.',
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: 'Créer un site moderne',
        prompt: 'Crée une belle page d’accueil moderne en HTML + Tailwind CSS avec un thème sombre.',
      },
      {
        title: 'Vérifier mon code',
        prompt: 'Quelles sont les erreurs les plus fréquentes quand on débute en JavaScript et comment les éviter ?',
      },
    ],
    troubleshooting: [
      'Pas d’abonnement Claude ? Utilise plutôt Gemini CLI (gratuit avec compte Google) ou Ollama (gratuit sur PC) !',
    ],
  },

  codex: {
    id: 'codex',
    name: 'Codex CLI (OpenAI / ChatGPT)',
    tagline: 'L’agent officiel d’OpenAI (les créateurs de ChatGPT)',
    beginnerSummary:
      'C’est la version terminal de ChatGPT spécialisée pour l’informatique et la programmation. Très rapide et polyvalent.',
    bestFor: [
      'Générer des scripts rapides',
      'Poser toutes les questions que tu poserais à ChatGPT',
      'Travailler en binôme avec Claude ou Gemini dans une Équipe',
    ],
    difficulty: 'Facile',
    costSummary: 'Payant : abonnement ChatGPT, ou clé API OpenAI.',
    freeKeyUrl: 'https://platform.openai.com/api-keys',
    freeKeyLabel: 'Gérer mes clés OpenAI',
    desktopSetupSteps: [
      'Installe Codex CLI : `npm install -g @openai/codex`',
      'Connecte ton compte ChatGPT Plus ou ta clé OpenAI au premier lancement.',
    ],
    commands: [
      {
        command: '/help',
        description: 'Affiche les commandes disponibles dans Codex.',
        canRunDirectly: true,
      },
      {
        command: '/model',
        description: 'Permet de changer le modèle OpenAI utilisé.',
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: 'Efface l’écran du terminal.',
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: 'Script d’automatisation',
        prompt: 'Écris un petit script Python simple qui trie automatiquement les fichiers de mon dossier Téléchargements.',
      },
      {
        title: 'Résumé express',
        prompt: 'Explique-moi la différence entre le Frontend et le Backend dans un site web avec une analogie de restaurant.',
      },
    ],
    troubleshooting: [
      'Au premier démarrage, connecte-toi avec ton compte ChatGPT dans le navigateur qui s’ouvre.',
    ],
  },

  ollama: {
    id: 'ollama',
    name: 'Ollama (Qwen2.5 Local)',
    tagline: 'Gratuit, tourne sur ton propre PC',
    beginnerSummary:
      'Ollama fait tourner une IA directement sur ton ordinateur, sans rien envoyer sur Internet et sans abonnement.',
    bestFor: [
      'Utiliser une IA 100 % gratuite et illimitée',
      'Coder ou discuter en privé sur son PC',
      'Apprendre sans jamais payer un centime',
    ],
    difficulty: 'Très Facile',
    costSummary: '100 % GRATUIT (0 €) — Aucun abonnement ni carte bancaire.',
    freeKeyUrl: 'https://ollama.com/download',
    freeKeyLabel: 'Télécharger Ollama gratuitement pour Windows/Mac',
    desktopSetupSteps: [
      '1. Télécharge et installe Ollama sur ollama.com (ou tape `winget install Ollama.Ollama` dans System Shell).',
      '2. Clique sur « Démarrer » : le modèle `qwen2.5-coder` est téléchargé puis lancé.',
    ],
    commands: [
      {
        command: '/help',
        description: 'Affiche l’aide du terminal.',
        canRunDirectly: true,
      },
      {
        command: '/bye',
        description: 'Quitte la session Ollama proprement.',
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: 'Efface l’écran du terminal.',
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: 'Test rapide',
        prompt: 'Salut ! Présente-toi en 3 lignes et dis-moi ce que tu sais faire.',
      },
      {
        title: 'Générer une page HTML',
        prompt: 'Crée une calculatrice moderne et stylée en HTML/CSS/JS dans un seul bloc de code.',
      },
    ],
    troubleshooting: [
      'Si Ollama ne répond pas, vérifie qu’il est installé et ouvert (icône près de l’horloge).',
    ],
  },

  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek R1 (Raisonnement)',
    tagline: 'Le champion gratuit des maths, de la logique et du raisonnement',
    beginnerSummary:
      'DeepSeek R1 est spécialisé dans la réflexion étape par étape avant de répondre. Gratuit sur ton PC avec Ollama.',
    bestFor: [
      'Résoudre des problèmes de logique, maths ou algorithmes',
      'Trouver pourquoi un code compliqué ne marche pas',
      'Avoir une IA gratuite ultra-intelligente',
    ],
    difficulty: 'Très Facile',
    costSummary: 'Gratuit avec Ollama.',
    freeKeyUrl: 'https://ollama.com/download',
    freeKeyLabel: 'Télécharger Ollama',
    desktopSetupSteps: [
      'Assure-toi d’avoir installé Ollama (`ollama.com`).',
      'Clique sur « Démarrer » : cela lance `ollama run deepseek-r1` sur ton PC.',
    ],
    commands: [
      {
        command: '/help',
        description: 'Affiche les commandes disponibles.',
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: 'Efface le terminal.',
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: 'Défi logique',
        prompt: 'Résous cette énigme étape par étape : J’ai 2 sabliers, un de 4 minutes et un de 7 minutes. Comment mesurer exactement 9 minutes ?',
      },
      {
        title: 'Optimisation',
        prompt: 'Explique-moi comment fonctionne un algorithme de recherche rapide avec un exemple très simple.',
      },
    ],
    troubleshooting: [
      'Sur un PC portable sans grosse carte graphique, DeepSeek R1 local peut mettre quelques secondes à démarrer : c’est tout à fait normal !',
    ],
  },

  qwen: {
    id: 'qwen',
    name: 'Qwen3 Coder CLI',
    tagline: 'L’IA d’Alibaba ultra-forte en programmation',
    beginnerSummary:
      'Qwen Coder est un très bon modèle ouvert pour le code. Il fonctionne avec une clé OpenRouter ou DashScope, ou avec Ollama.',
    bestFor: [
      'Écrire du code React, Python, HTML, C++',
      'Travailler en équipe avec Claude ou DeepSeek',
    ],
    difficulty: 'Facile',
    costSummary: 'Gratuit via OpenRouter (modèles free) ou clé API DashScope.',
    freeKeyUrl: 'https://openrouter.ai/keys',
    freeKeyLabel: 'Obtenir une clé OpenRouter',
    desktopSetupSteps: [
      'Installe Qwen Code CLI : `npm install -g @qwen-code/qwen-code`',
      'Configure ta clé API ou branche-le sur ton Ollama local.',
    ],
    commands: [
      {
        command: '/help',
        description: 'Affiche l’aide de Qwen Code.',
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: 'Nettoie la console.',
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: 'Créer un composant web',
        prompt: 'Crée une carte de profil animée en HTML et CSS moderne.',
      },
    ],
    troubleshooting: [
      'Le plus simple est une clé OpenRouter, à coller dans Qwen au premier démarrage.',
    ],
  },

  kimi: {
    id: 'kimi',
    name: 'Kimi K2 CLI (Moonshot)',
    tagline: 'L’IA spécialisée dans les très longs documents et le code',
    beginnerSummary:
      'Kimi K2 est célèbre pour sa capacité à retenir d’énormes quantités d’informations d’un seul coup sans perdre le fil.',
    bestFor: [
      'Résumer de très longs textes ou fichiers',
      'Avoir un 3e avis indépendant dans une équipe d’IA',
    ],
    difficulty: 'Facile',
    costSummary: 'Clé API Moonshot AI ou clé universelle OpenRouter.',
    freeKeyUrl: 'https://openrouter.ai/keys',
    freeKeyLabel: 'Utiliser via OpenRouter',
    desktopSetupSteps: [
      'Au premier démarrage, Kimi te demande ta clé.',
    ],
    commands: [
      {
        command: '/help',
        description: 'Affiche l’aide du terminal.',
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: 'Efface l’écran.',
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: 'Synthèse claire',
        prompt: 'Fais-moi une fiche de révision ultra-claire en 5 points sur le fonctionnement d’Internet.',
      },
    ],
    troubleshooting: [
      'Astuce : une seule clé OpenRouter débloque Kimi K2, Qwen, DeepSeek, Claude et Gemini d’un coup !',
    ],
  },

  aider: {
    id: 'aider',
    name: 'Aider Pair AI',
    tagline: 'Le compagnon de programmation en binôme dans le terminal',
    beginnerSummary:
      'Aider est un outil open-source qui modifie directement tes fichiers de code et crée des sauvegardes Git automatiques.',
    bestFor: [
      'Modifier plusieurs fichiers d’un projet existant',
      'Générer du code structuré',
    ],
    difficulty: 'Intermédiaire',
    costSummary: 'Outil 100 % gratuit (coût 0 € avec Ollama ou Gemini gratuit).',
    freeKeyUrl: 'https://aider.chat',
    freeKeyLabel: 'Site officiel Aider',
    desktopSetupSteps: [
      'Installe Aider sur ton PC : `pip install aider-chat`',
      'Pour l’utiliser gratuitement avec Ollama : `aider --model ollama/qwen2.5-coder`',
    ],
    commands: [
      {
        command: '/help',
        description: 'Liste les commandes d’Aider.',
        canRunDirectly: true,
      },
      {
        command: '/add',
        description: 'Ajoute un fichier au contexte d’Aider (/add fichier.js).',
        canRunDirectly: false,
      },
      {
        command: '/undo',
        description: 'Annule la dernière modification faite par Aider.',
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: 'Vide l’historique de chat.',
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: 'Refactoriser du code',
        prompt: 'Montre-moi comment structurer proprement un projet web débutant (dossiers et fichiers).',
      },
    ],
    troubleshooting: [
      'Si tu débutes complètement, commence plutôt par Gemini CLI, Ollama ou Antigravity qui sont plus simples !',
    ],
  },

  opencode: {
    id: 'opencode',
    name: 'OpenCode CLI',
    tagline: 'L’agent de terminal open-source multi-modèles',
    beginnerSummary:
      'OpenCode est une interface de terminal moderne et open-source qui permet de brancher n’importe quel modèle IA (gratuit ou payant).',
    bestFor: [
      'Tester différents fournisseurs d’IA',
      'Avoir un agent léger et rapide',
    ],
    difficulty: 'Facile',
    costSummary: 'Gratuit avec une clé Gemini/OpenRouter gratuite ou Ollama.',
    freeKeyUrl: 'https://aistudio.google.com/app/apikey',
    freeKeyLabel: 'Clé Gemini Gratuite',
    desktopSetupSteps: [
      'Installe OpenCode sur PC : `npm i -g opencode-ai`',
    ],
    commands: [
      {
        command: '/help',
        description: 'Affiche l’aide.',
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: 'Efface le terminal.',
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: 'Question rapide',
        prompt: 'Donne-moi les 10 raccourcis clavier Windows les plus utiles à connaître absolument.',
      },
    ],
    troubleshooting: [
      'Au premier démarrage, choisis ton fournisseur et colle ta clé dans OpenCode.',
    ],
  },

  shell: {
    id: 'shell',
    name: 'System Shell (PowerShell)',
    tagline: 'Le vrai terminal de ton PC',
    beginnerSummary:
      'Ouvre un vrai terminal pour lancer ton serveur, installer des outils ou utiliser Git.',
    bestFor: [
      'Lancer `npm run dev` ou `git status`',
      'Installer Ollama ou Node.js sur son PC',
      'Apprendre les commandes du terminal sans risque',
    ],
    difficulty: 'Facile',
    costSummary: '100 % Gratuit (Système).',
    desktopSetupSteps: [
      'Clique sur « Démarrer » pour ouvrir le terminal dans ton dossier.',
    ],
    commands: [
      {
        command: '/help',
        description: 'Voir l’aide du terminal.',
        canRunDirectly: true,
      },
      {
        command: 'winget install Ollama.Ollama',
        description: 'Installe Ollama gratuitement sur Windows.',
        canRunDirectly: false,
      },
      {
        command: 'ollama list',
        description: 'Affiche les modèles IA gratuits déjà téléchargés sur ton PC.',
        canRunDirectly: true,
      },
      {
        command: '/clear',
        description: 'Efface l’écran.',
        canRunDirectly: true,
      },
    ],
    starterPrompts: [
      {
        title: 'Commandes de base',
        prompt: 'Quelles sont les 5 commandes de terminal les plus utiles sur Windows PowerShell pour un débutant ?',
      },
    ],
    troubleshooting: [
    ],
  },
};
