import { t } from '../i18n';
import React from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import type { AgentListItem } from '../lib/agentList';

const DOTS: Record<AgentListItem['state'], string> = {
  attention: 'bg-[#f97316] shadow-[0_0_8px_#f97316]',
  working: 'bg-[#22c55e] shadow-[0_0_8px_#22c55e]',
  ready: 'bg-zinc-200',
  stopped: 'bg-[#71717a]',
};

interface AgentSidebarProps {
  agents: AgentListItem[];
  open: boolean;
  onToggle: () => void;
  onFocus: (id: string) => void;
}

/** Left panel: every AI and what it is doing, the ones waiting for the user on top. Click to go to it. */
export const AgentSidebar: React.FC<AgentSidebarProps> = ({ agents, open, onToggle, onFocus }) => {
  const waiting = agents.filter((a) => a.state === 'attention');
  const others = agents.filter((a) => a.state !== 'attention');
  if (!open) {
    return (
      <button
        type="button"
        onClick={onToggle}
        title={t('Afficher la liste des IA')}
        className="absolute left-4 top-24 z-20 flex items-center gap-1.5 p-2.5 rounded-2xl bg-[#1c1a22]/90 backdrop-blur-xl border border-[#2d2a37] shadow-card text-zinc-200"
      >
        <PanelLeftOpen className="w-4 h-4" />
        {waiting.length > 0 && <span className={`w-2 h-2 rounded-full ${DOTS.attention}`} />}
      </button>
    );
  }
  const section = (title: string, items: AgentListItem[]) =>
    items.length > 0 && (
      <section>
        <h3 className="px-2 pb-1 text-[11px] font-medium text-zinc-400">
          {title} <span className="tabular-nums">{items.length}</span>
        </h3>
        {items.map((agent) => (
          <button
            key={agent.id}
            type="button"
            onClick={() => onFocus(agent.id)}
            title={agent.hint}
            className="w-full flex items-start gap-2.5 px-2 py-2 rounded-xl text-left hover:bg-zinc-800 transition-colors"
          >
            <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${DOTS[agent.state]}`} />
            <span className="min-w-0">
              <span className="block truncate text-[13px] text-zinc-100">{agent.label}</span>
              <span className="block truncate text-[11px] text-zinc-400">
                {agent.hint}
                {agent.team ? ` · ${agent.team}` : ''}
              </span>
            </span>
          </button>
        ))}
      </section>
    );
  return (
    <aside
      aria-label={t('Liste des IA')}
      className="absolute left-4 top-24 bottom-44 z-20 w-60 flex flex-col rounded-2xl bg-[#1c1a22]/90 backdrop-blur-xl border border-[#2d2a37] shadow-card"
    >
      <header className="flex items-center justify-between pl-4 pr-2 py-2">
        <h2 className="text-[13px] font-semibold text-zinc-100">{t('Mes IA')}</h2>
        <button type="button" onClick={onToggle} title={t('Masquer la liste')} className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800">
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </header>
      <div className="flex-1 min-h-0 overflow-y-auto px-2 pb-2 space-y-3">
        {section(t('T\'attendent'), waiting)}
        {section(waiting.length ? t('Les autres') : t('Sur le canvas'), others)}
        {agents.length === 0 && <p className="px-2 text-[12px] text-zinc-400">{t('Ajoute une console pour voir tes IA ici.')}</p>}
      </div>
    </aside>
  );
};
