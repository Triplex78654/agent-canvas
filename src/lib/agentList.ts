import { t } from '../i18n';
import type { Node } from '@xyflow/react';
import type { AgentStatus, ConsoleNodeData, TeamNodeData } from '../types';

export interface AgentListItem {
  id: string;
  label: string;
  team?: string;
  state: 'attention' | 'working' | 'ready' | 'stopped';
  hint: string;
}

function describe(data: ConsoleNodeData): Pick<AgentListItem, 'state' | 'hint'> {
  if (data.attentionRequired) return { state: 'attention', hint: data.attentionRequired };
  if ((data.status as AgentStatus) === 'error') return { state: 'attention', hint: t('Erreur dans la console') };
  if (!data.started) return { state: 'stopped', hint: t('Arrêtée') };
  if (data.paused) return { state: 'ready', hint: t('En pause') };
  if (data.status === 'running') return { state: 'working', hint: t('Travaille…') };
  return { state: 'ready', hint: t('Prête') };
}

const ORDER = { attention: 0, working: 1, ready: 2, stopped: 3 } as const;

/** Every AI of the canvas, the ones that need the user first. Pure (tested). */
export function listAgents(nodes: Node[]): AgentListItem[] {
  const teams = new Map(nodes.filter((n) => n.type === 'teamNode').map((n) => [n.id, (n.data as TeamNodeData).label]));
  return nodes
    .filter((n) => n.type === 'consoleNode')
    .map((n) => {
      const data = n.data as unknown as ConsoleNodeData;
      return { id: n.id, label: data.label || 'Console', team: n.parentId ? teams.get(n.parentId) : undefined, ...describe(data) };
    })
    .sort((a, b) => ORDER[a.state] - ORDER[b.state]);
}
