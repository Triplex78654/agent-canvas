import type { Edge, Node } from '@xyflow/react';

/**
 * Team that a scheduled pipeline (trigger) talks to: the team its cable is plugged into
 * (directly, through the team's orchestrator, or through one of the team's consoles).
 * Falls back to the only team of the canvas; with several teams and no cable, nobody is targeted.
 */
export function resolveTriggerTeamId(triggerId: string, nodes: Node[], edges: Edge[]): string | null {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (const edge of edges) {
    const otherId = edge.source === triggerId ? edge.target : edge.target === triggerId ? edge.source : null;
    if (!otherId) continue;
    const other = byId.get(otherId);
    if (!other) continue;
    if (other.type === 'teamNode') return other.id;
    if (other.type === 'orchestratorNode') {
      const teamId = (other.data as { teamId?: string } | undefined)?.teamId;
      if (teamId && byId.get(teamId)?.type === 'teamNode') return teamId;
    }
    if (other.type === 'consoleNode' && other.parentId && byId.get(other.parentId)?.type === 'teamNode') {
      return other.parentId;
    }
  }
  const teams = nodes.filter((n) => n.type === 'teamNode');
  return teams.length === 1 ? teams[0].id : null;
}
