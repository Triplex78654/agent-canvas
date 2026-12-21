import { t } from '../i18n';
import React, { useEffect, useState } from 'react';
import { Handle, NodeProps, Position } from '@xyflow/react';
import {
  ArrowRight,
  ChevronDown,
  GitBranch,
  GitCompare,
  Layers,
  MessageSquare,
  Play,
  Radio,
  SearchCheck,
  Send,
  Share2,
  Square,
  Trophy,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { AgentStatus, OrchestratorNodeData, TeamCollabMode, readCollabMode } from '../types';
import { getTeamInterAgentMessages, InterAgentMessage } from '../services/teamCollabBus';
import { MoreMenu } from './MoreMenu';

const STATUS_DOT: Record<AgentStatus, string> = {
  running: 'bg-[#22c55e] shadow-[0_0_8px_#22c55e]',
  waiting: 'bg-[#f97316] shadow-[0_0_8px_#f97316]',
  idle: 'bg-[#71717a]',
  error: 'bg-[#ef4444] shadow-[0_0_8px_#ef4444]',
};

interface ModeInfo {
  id: TeamCollabMode;
  label: string;
  icon: LucideIcon;
  explain: string;
  action: string;
  placeholder: string;
}

const MODES: ModeInfo[] = [
  {
    id: 'split',
    label: t('Répartir'),
    icon: Layers,
    explain: t('La première IA découpe la mission, chacune fait sa part, puis la première assemble le tout.'),
    action: t('Répartir'),
    placeholder: t('Décris la mission. Pour imposer les parts, sépare-les par un point-virgule.'),
  },
  {
    id: 'relay',
    label: t('Relais'),
    icon: GitBranch,
    explain: t('La première IA travaille, puis la suivante continue à partir de son résultat.'),
    action: t('Lancer le relais'),
    placeholder: t('Décris la mission à faire en plusieurs étapes.'),
  },
  {
    id: 'match',
    label: 'Match',
    icon: Trophy,
    explain: t('Toutes les IA font la même tâche, chacune dans son dossier. Tu compares et tu gardes la meilleure.'),
    action: t('Lancer le match'),
    placeholder: t('Décris une tâche. Chaque IA la fera de son côté.'),
  },
  {
    id: 'review',
    label: t('Relecture'),
    icon: SearchCheck,
    explain: t('La dernière IA relit le travail, lance les tests et demande des corrections s\'il en faut, deux fois au maximum.'),
    action: t('Faire et relire'),
    placeholder: t('Décris ce qu’il faut coder. La dernière IA vérifiera.'),
  },
  {
    id: 'debate',
    label: t('Débat'),
    icon: MessageSquare,
    explain: t('Les IA se répondent et remettent en cause leurs propositions.'),
    action: t('Lancer le débat'),
    placeholder: t('Donne un sujet ou un choix à trancher.'),
  },
  {
    id: 'parallel',
    label: t('Parallèle'),
    icon: Zap,
    explain: t('Toutes les IA reçoivent la même consigne, sans comparaison à la fin.'),
    action: t('Envoyer à toutes'),
    placeholder: t('Écris une consigne pour toute l’équipe.'),
  },
];
const MAIN_MODES = 4;

export const OrchestratorNode: React.FC<NodeProps> = ({ data, selected }) => {
  const orchData = data as unknown as OrchestratorNodeData;
  const [prompt, setPrompt] = useState(orchData.suggestedPrompt || '');
  // Starter team: show the example mission as soon as it is attached (only if the box is still empty).
  useEffect(() => {
    if (orchData.suggestedPrompt) setPrompt((current) => current || orchData.suggestedPrompt || '');
  }, [orchData.suggestedPrompt]);
  const [notice, setNotice] = useState<string | null>(null);
  const [messages, setMessages] = useState<InterAgentMessage[]>(() => getTeamInterAgentMessages(orchData.teamId));

  const mode = MODES.find((m) => m.id === readCollabMode(orchData.collabMode)) || MODES[0];
  const members = orchData.members || [];
  const runningCount = members.filter((m) => m.started).length;
  const [showAdvanced, setShowAdvanced] = useState(false);
  const advancedOpen = showAdvanced || MODES.indexOf(mode) >= MAIN_MODES;

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2500);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const refresh = () => setMessages([...getTeamInterAgentMessages(orchData.teamId)]);
    refresh();
    window.addEventListener('agent-canvas-team-bus-updated', refresh);
    return () => window.removeEventListener('agent-canvas-team-bus-updated', refresh);
  }, [orchData.teamId]);

  const send = (e?: React.FormEvent) => {
    e?.preventDefault();
    const mission = prompt.trim();
    if (!mission || !orchData.onBroadcastToTeam) return;
    orchData.onBroadcastToTeam(orchData.teamId, mission, true, mode.id);
    setPrompt('');
    setNotice(t('Mission envoyée'));
  };

  const relay = (fromNodeId?: string) => {
    orchData.onTriggerTeamRelay?.(orchData.teamId, fromNodeId);
    setNotice(t('Réponse transmise aux autres IA'));
  };

  const modeButton = (m: ModeInfo) => (
    <button
      key={m.id}
      type="button"
      aria-pressed={m.id === mode.id}
      onClick={() => orchData.onChangeCollabMode?.(orchData.teamId, m.id)}
      className={`flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl text-[12px] font-medium border transition-colors ${
        m.id === mode.id
          ? 'bg-[#ff6a3d]/20 border-[#ff6a3d] text-white'
          : 'bg-[#14121a] border-[#2d2a37] text-zinc-300 hover:text-white'
      }`}
    >
      <m.icon className="w-3.5 h-3.5" />
      {m.label}
    </button>
  );

  return (
    <div
      className={`orchestrator-node animate-node-appear w-[340px] rounded-2xl bg-[#1c1a22] flex flex-col transition-shadow duration-200 ${
        selected ? 'shadow-accent-glow border border-[#ff6a3d]' : 'shadow-card border border-[#2d2a37]'
      }`}
    >
      <div className="orchestrator-drag-handle flex items-center justify-between px-4 py-3 rounded-t-2xl bg-[#221f29] border-b border-[#2d2a37] cursor-grab active:cursor-grabbing">
        <div className="flex items-center gap-2.5 min-w-0">
          <Radio className="w-4 h-4 text-zinc-200 shrink-0" />
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-zinc-100 truncate">{orchData.teamLabel}</div>
            <div className="text-[11px] text-zinc-400">
              {runningCount} / {members.length} {t('démarrées')}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 nodrag shrink-0">
          {runningCount > 0 ? (
            <button
              type="button"
              onClick={() => orchData.onStopTeam?.(orchData.teamId)}
              className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800"
              title={t('Arrêter toutes les IA de l\'équipe')}
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => orchData.onStartTeam?.(orchData.teamId)}
              className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800"
              title={t('Démarrer toutes les IA de l\'équipe')}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
            </button>
          )}
          <button
            type="button"
            onClick={() => orchData.onCloseTeam?.(orchData.teamId)}
            className="p-1.5 rounded-lg text-zinc-300 hover:text-red-400 hover:bg-red-500/10"
            title={t('Fermer l\'équipe et ses consoles')}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="nodrag px-3 py-3 border-b border-[#2d2a37] space-y-2">
        <div className="grid grid-cols-2 gap-1.5">{MODES.slice(0, MAIN_MODES).map(modeButton)}</div>
        {advancedOpen ? (
          <div className="grid grid-cols-2 gap-1.5">{MODES.slice(MAIN_MODES).map(modeButton)}</div>
        ) : (
          <button
            type="button"
            onClick={() => setShowAdvanced(true)}
            className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-100"
          >
            <ChevronDown className="w-3 h-3" /> {t('Autres modes')}
          </button>
        )}
        <p className="text-[12px] text-zinc-400 leading-snug">{mode.explain}</p>
      </div>

      <div className="nodrag nowheel px-3 py-2 max-h-[150px] overflow-y-auto border-b border-[#2d2a37]">
        {members.length === 0 && <p className="text-[12px] text-zinc-400">{t('Aucune IA dans cette équipe.')}</p>}
        {members.map((member, index) => (
          <div key={member.id} className="group flex items-center gap-2 py-1">
            <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[member.status || 'idle']}`} />
            <span className="flex-1 min-w-0 truncate text-[12px] text-zinc-100">{member.label}</span>
            {mode.id === 'review' && index === members.length - 1 && members.length > 1 && (
              <span className="text-[11px] text-zinc-400">{t('relit')}</span>
            )}
            <button
              type="button"
              onClick={() => relay(member.id)}
              className="p-1 rounded text-zinc-400 hover:text-white hover:bg-zinc-800"
              title={t('Donner la réponse de {0} aux autres IA', member.label)}
            >
              <Share2 className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>

      {messages.length > 0 && (
        <div className="nodrag nowheel px-3 py-2 max-h-[90px] overflow-y-auto border-b border-[#2d2a37] space-y-1">
          {messages.slice(0, 3).map((m) => (
            <p key={m.id} className="truncate text-[11px] text-zinc-400" title={m.summaryText}>
              <span className="text-zinc-200">{m.fromLabel}</span> <ArrowRight className="w-2.5 h-2.5 inline" />{' '}
              <span className="text-zinc-200">{m.toLabel}</span> : {m.summaryText}
            </p>
          ))}
        </div>
      )}

      {(orchData.lastBroadcastPrompt || orchData.lastResult) && (
        <div className="nodrag px-3 py-2.5 border-b border-[#2d2a37] space-y-1.5">
          {orchData.lastBroadcastPrompt && (
            <p className="text-[12px] text-zinc-300 line-clamp-2 leading-snug select-text" title={orchData.lastBroadcastPrompt}>
              {orchData.lastBroadcastPrompt}
            </p>
          )}
          {orchData.lastResult && <p className="text-[12px] font-medium text-white">{orchData.lastResult}</p>}
          {mode.id === 'match' && members.length > 1 && (
            <button
              type="button"
              onClick={() => orchData.onCompareMatch?.(orchData.teamId)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#24212c] hover:bg-[#2d2a37] border border-[#2d2a37] text-[12px] text-zinc-100"
            >
              <GitCompare className="w-3.5 h-3.5" /> {t('Comparer')}
            </button>
          )}
        </div>
      )}

      <form onSubmit={send} className="nodrag p-3 space-y-2.5">
        <textarea
          rows={3}
          value={prompt}
          aria-label={t('Mission de l\'équipe')}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={mode.placeholder}
          className="nodrag nowheel nopan w-full rounded-xl bg-[#14121a] border border-[#2d2a37] focus:border-[#ff6a3d] px-3 py-2 text-[13px] leading-relaxed text-zinc-100 placeholder:text-zinc-400 focus:outline-none resize-none"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-zinc-400 truncate">{notice || (members.length < 2 ? t('Ajoute une deuxième IA') : '')}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <MoreMenu
              up
              compact
              title={t('Assembler ou résumer')}
              items={[
                {
                  label: t('Assembler les réponses'),
                  icon: Layers,
                  onSelect: () => {
                    orchData.onSynthesizeTeamWork?.(orchData.teamId);
                    setNotice(t('Assemblage demandé'));
                  },
                },
                { label: t('Donner la dernière réponse'), icon: Share2, onSelect: () => relay() },
                { label: t('Créer une note'), icon: MessageSquare, onSelect: () => orchData.onGenerateSummaryNote?.(orchData.teamId) },
              ]}
            />
            <button
              type="submit"
              disabled={!prompt.trim()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ff6a3d] hover:bg-[#ff7b52] disabled:opacity-40 text-white text-xs font-medium cursor-pointer"
            >
              <Send className="w-3 h-3" />
              {mode.action}
            </button>
          </div>
        </div>
      </form>

      <Handle type="source" position={Position.Right} className="!w-3.5 !h-3.5 !bg-[#ff6a3d] !border-2 !border-[#14121a]" />
    </div>
  );
};
