import { describe, expect, it } from 'vitest';
import type { Edge, Node } from '@xyflow/react';
import { resolveTriggerTeamId } from '../src/lib/triggerTarget';

const node = (id: string, type: string, extra: Partial<Node> = {}): Node =>
  ({ id, type, position: { x: 0, y: 0 }, data: {}, ...extra }) as Node;
const cable = (source: string, target: string): Edge => ({ id: `${source}-${target}`, source, target });

describe('resolveTriggerTeamId', () => {
  const nodes = [
    node('t', 'triggerNode'),
    node('team-a', 'teamNode'),
    node('team-b', 'teamNode'),
    node('orch-b', 'orchestratorNode', { data: { teamId: 'team-b' } }),
    node('c-b1', 'consoleNode', { parentId: 'team-b' }),
  ];

  it('follows the cable to the team, its orchestrator or one of its consoles', () => {
    expect(resolveTriggerTeamId('t', nodes, [cable('t', 'team-b')])).toBe('team-b');
    expect(resolveTriggerTeamId('t', nodes, [cable('t', 'orch-b')])).toBe('team-b');
    expect(resolveTriggerTeamId('t', nodes, [cable('t', 'c-b1')])).toBe('team-b');
  });

  it('does not pick the first team at random when several teams exist and nothing is plugged', () => {
    expect(resolveTriggerTeamId('t', nodes, [])).toBeNull();
    expect(resolveTriggerTeamId('t', nodes.filter((n) => n.id !== 'team-b'), [])).toBe('team-a');
  });
});
