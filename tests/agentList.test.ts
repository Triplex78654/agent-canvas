import { describe, expect, it } from 'vitest';
import type { Node } from '@xyflow/react';
import { listAgents } from '../src/lib/agentList';

const agent = (id: string, data: object, parentId?: string) =>
  ({ id, type: 'consoleNode', position: { x: 0, y: 0 }, parentId, data: { label: id, started: true, status: 'idle', ...data } }) as unknown as Node;

describe('listAgents', () => {
  it('puts the AIs that need the user first and names their team', () => {
    const list = listAgents([
      { id: 't', type: 'teamNode', position: { x: 0, y: 0 }, data: { label: 'TEAM 1' } } as unknown as Node,
      agent('off', { started: false }),
      agent('ready', {}),
      agent('busy', { status: 'running' }, 't'),
      agent('asks', { attentionRequired: 'Confiance du dossier' }),
      agent('broken', { status: 'error', started: false }),
    ]);
    expect(list.map((a) => a.id)).toEqual(['asks', 'broken', 'busy', 'ready', 'off']);
    expect(list[0].hint).toBe('Confiance du dossier');
    expect(list[2].team).toBe('TEAM 1');
  });
});
