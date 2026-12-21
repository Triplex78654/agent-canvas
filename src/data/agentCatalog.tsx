import { t } from '../i18n';
import React from 'react';
import {
  Terminal as TerminalIcon,
  Sparkles,
  Code2,
  Cpu,
  Bot,
  HardDrive,
  Flame,
  Brain,
  Wrench,
  Globe,
} from 'lucide-react';
import type { AgentCommandType } from '../types';

/** Every AI the canvas can launch: label, pricing tier, icon. */
export type PricingTier = 'sub' | 'local-free' | 'byok' | 'system';

export interface AgentOptionSpec {
  id: AgentCommandType;
  label: string;
  subtitle: string;
  badge: string;
  tier: PricingTier;
  tierLabel: string;
  costNotice: string;
  isFree?: boolean;
  isUnlimitedLocal?: boolean;
  icon: React.ReactNode;
}

export const AGY_MODELS = [
  { id: 'gemini-4-argon-medium', label: 'Argon 4 (Medium)', tag: t('Recommandé') },
  { id: 'gemini-4-argon-high', label: 'Argon 4 (High)', tag: t('Max Raisonnement') },
  { id: 'gemini-4-argon-low', label: 'Argon 4 (Low)', tag: t('Rapide') },
  { id: 'claude-opus-5-5-medium', label: 'Claude Opus 5.5', tag: t('Via Abo Agy') },
  { id: 'claude-sonnet-5-5-medium', label: 'Claude Sonnet 5.5', tag: t('Via Abo Agy') },
  { id: 'gemini-3.8-flash-high', label: 'Gemini 3.8 Flash', tag: t('Économique') },
];

export const COMMAND_OPTIONS: AgentOptionSpec[] = [
  {
    id: 'agy',
    label: 'Antigravity (Argon 4)',
    subtitle: 'agy --model gemini-4-argon-medium',
    badge: t('Ton abonnement Antigravity · Argon 4'),
    tier: 'sub',
    tierLabel: t('ABO PAYANT'),
    costNotice:
      t('Inclus dans ton abonnement Antigravity : consomme ton quota de session (aucune facturation hors-forfait).'),
    isFree: false,
    icon: <Sparkles className="w-4 h-4 text-amber-400" />,
  },
  {
    id: 'claude',
    label: 'Claude Code',
    subtitle: 'claude',
    badge: t('Abo Claude Pro/Max ou Clé API'),
    tier: 'sub',
    tierLabel: t('ABO PAYANT'),
    costNotice:
      t('Payant : nécessite un abonnement Claude Pro/Max (quota 5h) ou des crédits API Anthropic.'),
    isFree: false,
    icon: <Sparkles className="w-4 h-4 text-[#ff6a3d]" />,
  },
  {
    id: 'codex',
    label: 'Codex CLI',
    subtitle: 'codex',
    badge: t('Abo ChatGPT Plus/Pro ou Clé API'),
    tier: 'sub',
    tierLabel: t('ABO PAYANT'),
    costNotice:
      t('Payant : nécessite un abonnement ChatGPT Plus/Pro ou une clé API OpenAI facturée à l’usage.'),
    isFree: false,
    icon: <Code2 className="w-4 h-4 text-teal-400" />,
  },
  {
    id: 'ollama',
    label: 'Ollama (Qwen2.5)',
    subtitle: 'ollama run qwen2.5-coder',
    badge: t('100% Gratuit · Tourne sur ton PC'),
    tier: 'local-free',
    tierLabel: t('100% GRATUIT (PC)'),
    costNotice:
      t('100 % Gratuit (0 €) : tourne localement sur ton PC hors-ligne. Ne consomme aucun abonnement ni quota.'),
    isFree: true,
    isUnlimitedLocal: true,
    icon: <HardDrive className="w-4 h-4 text-emerald-400" />,
  },
  {
    id: 'deepseek',
    label: 'DeepSeek R1 Local',
    subtitle: 'ollama run deepseek-r1',
    badge: t('100% Gratuit · Tourne sur ton PC'),
    tier: 'local-free',
    tierLabel: t('100% GRATUIT (PC)'),
    costNotice:
      t('100 % Gratuit (0 €) : tourne localement sur ton PC via Ollama. Aucun compte ni carte bancaire requis.'),
    isFree: true,
    isUnlimitedLocal: true,
    icon: <Brain className="w-4 h-4 text-cyan-400" />,
  },
  {
    id: 'gemini',
    label: 'Gemini CLI',
    subtitle: 'gemini',
    badge: t('Clé API Google'),
    tier: 'byok',
    tierLabel: t('CLÉ API'),
    costNotice:
      t('Depuis juin 2026, la connexion gratuite « Sign in with Google » de Gemini CLI est fermée : il faut une clé API (AI Studio ou Vertex, selon ton forfait). Pour utiliser Gemini avec ton compte Google, prends plutôt Antigravity (agy).'),
    icon: <Cpu className="w-4 h-4 text-sky-400" />,
  },
  {
    id: 'qwen',
    label: 'Qwen Code CLI',
    subtitle: 'qwen',
    badge: t('Outil gratuit · API ou Ollama (OAuth arrêté)'),
    tier: 'byok',
    tierLabel: 'LOCAL / API',
    costNotice:
      t('Attention : le tier gratuit "Qwen OAuth" a été arrêté en avril 2026. Nécessite une clé API (DashScope/OpenRouter) ou Ollama local.'),
    isFree: false,
    icon: <Bot className="w-4 h-4 text-violet-400" />,
  },
  {
    id: 'kimi',
    label: 'Kimi K2 CLI',
    subtitle: 'kimi',
    badge: t('Crédits d’essai Moonshot ou Clé API'),
    tier: 'byok',
    tierLabel: t('CLÉ API REQUISE'),
    costNotice:
      t('Attention : demande une clé API Moonshot AI (crédits d’essai à l’inscription, puis payant).'),
    isFree: false,
    icon: <Flame className="w-4 h-4 text-amber-400" />,
  },
  {
    id: 'aider',
    label: 'Aider Pair AI',
    subtitle: 'aider',
    badge: t('Outil gratuit · Modèle Local ou API'),
    tier: 'byok',
    tierLabel: t('SELON MODÈLE'),
    costNotice:
      t('L’outil est gratuit, mais le coût dépend du modèle : 0 € si branché sur Ollama, payant si branché sur une clé API.'),
    isFree: false,
    icon: <Wrench className="w-4 h-4 text-lime-400" />,
  },
  {
    id: 'opencode',
    label: 'OpenCode CLI',
    subtitle: 'opencode',
    badge: t('Outil gratuit · Modèle Local ou API'),
    tier: 'byok',
    tierLabel: t('SELON MODÈLE'),
    costNotice:
      t('L’outil est gratuit : 0 € avec les modèles gratuits/Ollama, payant si tu ajoutes une clé API payante.'),
    isFree: false,
    icon: <Globe className="w-4 h-4 text-pink-400" />,
  },
  {
    id: 'shell',
    label: 'System Shell',
    subtitle: 'shell',
    badge: t('PowerShell / Terminal Système'),
    tier: 'system',
    tierLabel: t('SYSTÈME'),
    costNotice: t('Terminal Windows PowerShell classique de ton PC (0 €).'),
    isFree: true,
    isUnlimitedLocal: true,
    icon: <TerminalIcon className="w-4 h-4 text-zinc-300" />,
  },
];
