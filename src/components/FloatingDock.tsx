import { t } from '../i18n';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  LayoutGrid,
  Users,
  Bookmark,
  PauseCircle,
  PlayCircle,
  TextCursorInput,
  BrainCircuit,
  Send,
  AtSign,
  Sparkles,
  Check,
  X,
  Trash2,
  FolderDown,
  Save,
  Copy,
  FolderGit2,
  Clock,
} from 'lucide-react';
import { MoreMenu } from './MoreMenu';
import {
  AgentStatus,
  CanvasPreset,
  CommandTargetOption,
} from '../types';
interface FloatingDockProps {
  targets: CommandTargetOption[];
  selectedConsolesCount: number;
  allPaused: boolean;
  presets: CanvasPreset[];
  memoryNotes: string;
  onChangeMemoryNotes: (notes: string) => void;
  onNewConsole: () => void;
  onAddFour: (free: boolean) => void;
  onGroup: () => void;
  onTogglePauseAll: () => void;
  onRenameAll: (prefix: string) => void;
  onSavePreset: (name: string, description: string) => void;
  onLoadPreset: (preset: CanvasPreset) => void;
  onDeletePreset: (id: string) => void;
  onSendCommand: (target: CommandTargetOption, prompt: string) => void;
  onOpenTemplates?: () => void;
  onSpawnWorkspace?: () => void;
  onSpawnTrigger?: () => void;
}

const STATUS_DOT: Record<AgentStatus, string> = {
  running: 'bg-[#22c55e] shadow-[0_0_6px_#22c55e]',
  waiting: 'bg-[#f97316] shadow-[0_0_6px_#f97316]',
  idle: 'bg-[#71717a]',
  error: 'bg-[#ef4444] shadow-[0_0_6px_#ef4444]',
};

const dockButton = (active: boolean) =>
  `flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
    active ? 'bg-[#ff6a3d]/20 border-[#ff6a3d] text-white' : 'bg-[#24212c] hover:bg-[#2d2a37] border-[#2d2a37] text-zinc-100'
  }`;

export const FloatingDock: React.FC<FloatingDockProps> = ({
  targets,
  selectedConsolesCount,
  allPaused,
  presets,
  memoryNotes,
  onChangeMemoryNotes,
  onNewConsole,
  onAddFour,
  onGroup,
  onTogglePauseAll,
  onRenameAll,
  onSavePreset,
  onLoadPreset,
  onDeletePreset,
  onSendCommand,
  onOpenTemplates,
  onSpawnWorkspace,
  onSpawnTrigger,
}) => {
  // Active popover panel: 'presets' | 'rename' | 'memory' | 'add' | null
  const [activePopover, setActivePopover] = useState<'presets' | 'rename' | 'memory' | 'add' | null>(null);

  // Command bar states
  const [commandInput, setCommandInput] = useState('');
  const [selectedTarget, setSelectedTarget] = useState<CommandTargetOption>(
    targets[0] || {
      id: 'all',
      kind: 'all',
      handle: '@all',
      label: t('Tous les agents'),
      subtitle: t('Toutes les consoles'),
    }
  );
  const [showMentionMenu, setShowMentionMenu] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionIndex, setMentionIndex] = useState(0);
  const [sentFeedback, setSentFeedback] = useState<string | null>(null);

  // Rename all states
  const [renamePrefix, setRenamePrefix] = useState('Agent');

  // New preset form states
  const [presetName, setPresetName] = useState('');
  const [presetDesc, setPresetDesc] = useState('');

  // Shared memory copy feedback
  const [copiedMemory, setCopiedMemory] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);

  // Keep selectedTarget valid when targets list updates
  useEffect(() => {
    if (!targets.length) return;
    const stillExists = targets.find((t) => t.id === selectedTarget.id);
    if (stillExists) {
      setSelectedTarget(stillExists);
    } else {
      setSelectedTarget(targets[0]);
    }
  }, [targets]);

  // Filtered @ mention targets
  const filteredTargets = useMemo(() => {
    const q = mentionQuery.toLowerCase().trim();
    if (!q) return targets;
    return targets.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        t.handle.toLowerCase().includes(q) ||
        t.subtitle.toLowerCase().includes(q)
    );
  }, [targets, mentionQuery]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setCommandInput(val);

    // Detect @mention trigger
    const atMatch = val.match(/(?:^|\s)@([^\s]*)$/);
    if (atMatch) {
      setMentionQuery(atMatch[1] || '');
      setShowMentionMenu(true);
      setMentionIndex(0);
    } else {
      setShowMentionMenu(false);
    }
  };

  const applyTargetSelection = (target: CommandTargetOption) => {
    setSelectedTarget(target);
    // Remove trailing @query from input if present
    setCommandInput((prev) => prev.replace(/(?:^|\s)@([^\s]*)$/, '').trimStart());
    setShowMentionMenu(false);
    inputRef.current?.focus();
  };

  const handleCommandKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (showMentionMenu && filteredTargets.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionIndex((i) => (i + 1) % filteredTargets.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionIndex((i) => (i - 1 + filteredTargets.length) % filteredTargets.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        applyTargetSelection(filteredTargets[mentionIndex] || filteredTargets[0]);
        return;
      }
      if (e.key === 'Escape') {
        setShowMentionMenu(false);
        return;
      }
    }

    if (e.key === 'Enter' && !showMentionMenu) {
      e.preventDefault();
      handleSubmitCommand();
    }
  };

  const handleSubmitCommand = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = commandInput.trim();
    if (!cleaned) return;
    onSendCommand(selectedTarget, cleaned);
    setCommandInput('');
    setShowMentionMenu(false);
    setSentFeedback(t('Envoyé à {0}', selectedTarget.label));
    setTimeout(() => setSentFeedback(null), 1800);
  };

  const togglePopover = (panel: 'presets' | 'rename' | 'memory' | 'add') => {
    setActivePopover((prev) => (prev === panel ? null : panel));
  };

  return (
    <div className="app-floating-dock absolute bottom-5 left-1/2 z-30 flex w-full max-w-[980px] -translate-x-1/2 flex-col items-center gap-2.5 px-4 pointer-events-none">
      {/* Contextual Popovers Above Toolbar */}
      {activePopover === 'presets' && (
        <div className="pointer-events-auto animate-node-appear w-full max-w-[620px] rounded-2xl bg-[#1c1a22]/95 backdrop-blur-xl border border-[#2d2a37] shadow-card p-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#2d2a37]">
            <div className="flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-[#ff6a3d]" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-100">
                {t('Modèles d\'équipe')}
              </span>
            </div>
            <button
              onClick={() => setActivePopover(null)}
              className="p-1 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 my-3 max-h-[210px] overflow-y-auto pr-1">
            {presets.map((preset) => (
              <div
                key={preset.id}
                className="flex flex-col justify-between p-3 rounded-xl bg-[#14121a] border border-[#2d2a37] hover:border-[#ff6a3d]/50 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-100 truncate">
                      {preset.name}
                    </span>
                    {preset.builtIn ? (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#1c1a22] text-[#ff6a3d] border border-[#2d2a37]">
                        {t('Fourni')}
                      </span>
                    ) : (
                      <button
                        onClick={() => onDeletePreset(preset.id)}
                        className="text-zinc-500 hover:text-red-400 p-0.5"
                        title={t('Supprimer ce modèle')}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2">
                    {preset.description}
                  </p>
                </div>

                <div className="flex items-center justify-between mt-3 pt-2 border-t border-[#2d2a37]/60">
                  <span className="text-[10px] font-mono text-zinc-500">
                    {preset.nodes.filter((n) => n.type === 'consoleNode').length} consoles
                  </span>
                  <button
                    onClick={() => {
                      onLoadPreset(preset);
                      setActivePopover(null);
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ff6a3d]/15 hover:bg-[#ff6a3d] text-[#ff6a3d] hover:text-white text-[11px] font-medium transition-colors"
                  >
                    <FolderDown className="w-3 h-3" />
                    <span>{t('Charger')}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Save current canvas as preset */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!presetName.trim()) return;
              onSavePreset(
                presetName.trim(),
                presetDesc.trim() || t('Disposition personnalisée sauvegardée')
              );
              setPresetName('');
              setPresetDesc('');
            }}
            className="flex items-center gap-2 pt-3 border-t border-[#2d2a37]"
          >
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder={t('Nom du modèle')}
              className="flex-1 bg-[#14121a] border border-[#2d2a37] focus:border-[#ff6a3d] rounded-xl px-3 py-1.5 text-xs text-zinc-100 focus:outline-none"
            />
            <input
              type="text"
              value={presetDesc}
              onChange={(e) => setPresetDesc(e.target.value)}
              placeholder={t('Description courte (optionnel)')}
              className="flex-1 bg-[#14121a] border border-[#2d2a37] focus:border-[#ff6a3d] rounded-xl px-3 py-1.5 text-xs text-zinc-100 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!presetName.trim()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ff6a3d] hover:bg-[#ff7b52] disabled:opacity-40 text-white text-xs font-medium transition-all"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{t('Sauvegarder')}</span>
            </button>
          </form>
        </div>
      )}

      {activePopover === 'add' && (
        <div className="pointer-events-auto animate-node-appear flex flex-col sm:flex-row gap-2 rounded-2xl bg-[#1c1a22]/95 backdrop-blur-xl border border-[#2d2a37] shadow-card p-2">
          {[
            { free: false, title: t('Avec tes abonnements'), detail: t('Claude Code, Codex, Antigravity et un terminal') },
            { free: true, title: t('Gratuites ou locales'), detail: t('Ollama, DeepSeek, OpenCode et un terminal') },
          ].map(({ free, title, detail }) => (
            <button
              key={title}
              onClick={() => {
                onAddFour(free);
                setActivePopover(null);
              }}
              className="px-4 py-3 rounded-xl text-left bg-[#24212c] hover:bg-[#2d2a37]"
            >
              <span className="block text-[13px] font-medium text-zinc-100">{title}</span>
              <span className="block text-[12px] text-zinc-400">{detail}</span>
            </button>
          ))}
        </div>
      )}

      {activePopover === 'rename' && (
        <div className="pointer-events-auto animate-node-appear w-full max-w-[440px] rounded-2xl bg-[#1c1a22]/95 backdrop-blur-xl border border-[#2d2a37] shadow-card p-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-[#2d2a37]">
            <div className="flex items-center gap-2">
              <TextCursorInput className="w-4 h-4 text-[#ff6a3d]" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-100">
                {t('Renommer toutes les consoles en série')}
              </span>
            </div>
            <button
              onClick={() => setActivePopover(null)}
              className="p-1 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onRenameAll(renamePrefix.trim() || 'Agent');
              setActivePopover(null);
            }}
            className="mt-3 flex items-center gap-2"
          >
            <input
              type="text"
              value={renamePrefix}
              onChange={(e) => setRenamePrefix(e.target.value)}
              placeholder={t('Préfixe (ex: Worker, Agent, Node)...')}
              autoFocus
              className="flex-1 bg-[#14121a] border border-[#2d2a37] focus:border-[#ff6a3d] rounded-xl px-3 py-2 text-xs text-zinc-100 focus:outline-none"
            />
            <button
              type="submit"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ff6a3d] hover:bg-[#ff7b52] text-white text-xs font-medium transition-all"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{t('Appliquer (')}{renamePrefix || 'Agent'} #1, #2...)</span>
            </button>
          </form>
        </div>
      )}

      {activePopover === 'memory' && (
        <div className="pointer-events-auto animate-node-appear w-full max-w-[580px] rounded-2xl bg-[#1c1a22]/95 backdrop-blur-xl border border-[#2d2a37] shadow-card p-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-[#2d2a37]">
            <div className="flex items-center gap-2">
              <BrainCircuit className="w-4 h-4 text-[#ff6a3d]" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-100">
                {t('Notes partagées')}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  if (!memoryNotes.trim()) return;
                  setCommandInput(memoryNotes.trim().replace(/\r?\n/g, ' '));
                  setActivePopover(null);
                  inputRef.current?.focus();
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ff6a3d]/15 hover:bg-[#ff6a3d]/25 text-[#ff6a3d] text-[11px] font-medium transition-colors"
                title={t('Copier dans la barre de commande pour l\'envoyer à un agent ou une équipe')}
              >
                <Sparkles className="w-3 h-3" />
                <span>{t('Mettre dans la barre')}</span>
              </button>
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(memoryNotes);
                  setCopiedMemory(true);
                  setTimeout(() => setCopiedMemory(false), 1400);
                }}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#14121a] hover:bg-zinc-800 text-zinc-300 text-[11px] border border-[#2d2a37]"
              >
                <Copy className="w-3 h-3" />
                <span>{copiedMemory ? t('Copié !') : t('Copier')}</span>
              </button>
              <button
                onClick={() => setActivePopover(null)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <textarea
            rows={5}
            value={memoryNotes}
            onChange={(e) => onChangeMemoryNotes(e.target.value)}
            placeholder={t('Consignes globales du projet, conventions d\'architecture, objectifs d\'équipe ou prompts récurrents (sauvegardé automatiquement)...')}
            className="mt-3 w-full rounded-xl bg-[#14121a] border border-[#2d2a37] focus:border-[#ff6a3d] p-3 text-xs font-mono text-zinc-200 placeholder:text-zinc-500 focus:outline-none resize-none"
          />
        </div>
      )}

      {/* @Mention Autocomplete Dropdown */}
      {showMentionMenu && filteredTargets.length > 0 && (
        <div className="pointer-events-auto animate-node-appear w-full max-w-[520px] rounded-2xl bg-[#1c1a22]/95 backdrop-blur-xl border border-[#ff6a3d]/50 shadow-accent-glow overflow-hidden">
          <div className="px-3 py-1.5 bg-[#221f29] border-b border-[#2d2a37] flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            <span>{t('Cibler un agent ou une équipe (@)')}</span>
            <span>{t('↑↓ Naviguer · Entrée Valider')}</span>
          </div>
          <div className="max-h-[190px] overflow-y-auto p-1.5 space-y-1">
            {filteredTargets.map((t, idx) => {
              const active = idx === mentionIndex;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => applyTargetSelection(t)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs transition-colors ${
                    active
                      ? 'bg-[#ff6a3d]/20 text-white border border-[#ff6a3d]/50'
                      : 'text-zinc-300 hover:bg-[#24212c] border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {t.status ? (
                      <span className={`w-2 h-2 rounded-full ${STATUS_DOT[t.status]}`} />
                    ) : (
                      <AtSign className="w-3.5 h-3.5 text-[#ff6a3d]" />
                    )}
                    <span className="font-mono text-[#ff6a3d] font-medium">
                      {t.handle}
                    </span>
                    <span className="font-medium text-zinc-100 truncate">
                      {t.label}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-zinc-400">
                    {t.subtitle}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 1. Floating Toolbar */}
      <div className="app-dock-toolbar pointer-events-auto flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-[#1c1a22]/95 backdrop-blur-xl border border-[#2d2a37] shadow-card whitespace-nowrap">
        <button
          onClick={onNewConsole}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ff6a3d] hover:bg-[#ff7b52] text-white text-xs font-medium shadow-[0_0_16px_-3px_rgba(255,106,61,0.55)] transition-all cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t('Nouvelle console')}</span>
        </button>

        <button
          onClick={() => togglePopover('add')}
          className={dockButton(activePopover === 'add')}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>{t('Ajouter 4 IA')}</span>
        </button>

        <button
          onClick={onGroup}
          className={dockButton(false)}
          title={t('Réunir les consoles sélectionnées (ou libres) en équipe')}
        >
          <Users className="w-3.5 h-3.5" />
          <span>{t('Grouper')}{selectedConsolesCount > 0 ? ` (${selectedConsolesCount})` : ''}</span>
        </button>

        <div className="h-4 w-[1px] bg-[#2d2a37] mx-0.5" />

        <button onClick={onSpawnWorkspace} className={dockButton(false)} title={t('Choisir le dossier du projet et voir ses modifications')}>
          <FolderGit2 className="w-3.5 h-3.5" />
          <span>{t('Projet')}</span>
        </button>
        <button onClick={onOpenTemplates} className={dockButton(false)} title={t('Missions prêtes à envoyer')}>
          <Sparkles className="w-3.5 h-3.5" />
          <span>Missions</span>
        </button>
        <button onClick={() => togglePopover('memory')} className={dockButton(activePopover === 'memory')}>
          <BrainCircuit className="w-3.5 h-3.5" />
          <span>Notes</span>
        </button>
        <button onClick={() => togglePopover('presets')} className={dockButton(activePopover === 'presets')}>
          <Bookmark className="w-3.5 h-3.5" />
          <span>{t('Modèles')}</span>
        </button>

        <div className="h-4 w-[1px] bg-[#2d2a37] mx-0.5" />

        <MoreMenu
          up
          title={t('Pause, noms et minuteur')}
          items={[
            { label: allPaused ? t('Tout reprendre') : t('Tout mettre en pause'), icon: allPaused ? PlayCircle : PauseCircle, onSelect: onTogglePauseAll },
            { label: t('Tout renommer'), icon: TextCursorInput, onSelect: () => togglePopover('rename') },
            { label: t('Mission répétée'), icon: Clock, onSelect: () => onSpawnTrigger?.() },
          ]}
        />
      </div>

      {/* 2. Command Bar Beneath Toolbar */}
      <form
        onSubmit={handleSubmitCommand}
        className="pointer-events-auto w-full flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#1c1a22]/95 backdrop-blur-xl border border-[#2d2a37] focus-within:border-[#ff6a3d]/80 focus-within:shadow-accent-glow shadow-card transition-all"
      >
        {/* Target Pill Selector (Click to open @ menu) */}
        <button
          type="button"
          onClick={() => setShowMentionMenu((v) => !v)}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#14121a] hover:bg-[#24212c] border border-[#ff6a3d]/40 text-xs font-mono text-[#ff6a3d] shrink-0 transition-colors"
          title={t('Cliquer ou taper @ pour changer la cible')}
        >
          <AtSign className="w-3 h-3" />
          <span className="font-semibold">{selectedTarget.label}</span>
        </button>

        {/* Prompt Input */}
        <input
          ref={inputRef}
          type="text"
          value={commandInput}
          onChange={handleInputChange}
          onKeyDown={handleCommandKeyDown}
          placeholder={t('Écris à toutes les IA, ou tape @ pour en choisir une')}
          className="flex-1 bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none font-sans"
        />

        {sentFeedback && (
          <span className="text-[11px] text-emerald-400 font-medium shrink-0 animate-pulse">
            {sentFeedback}
          </span>
        )}

        {/* Send Prompt Button */}
        <button
          type="submit"
          disabled={!commandInput.trim()}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#ff6a3d] hover:bg-[#ff7b52] disabled:opacity-40 text-white text-xs font-medium shadow-[0_0_14px_-2px_rgba(255,106,61,0.5)] transition-all shrink-0 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{t('Envoyer')}</span>
        </button>
      </form>
    </div>
  );
};
