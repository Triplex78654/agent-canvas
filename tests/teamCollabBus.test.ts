import { describe, expect, it, vi } from 'vitest';

// The bus notifies the UI through window events: a bare EventTarget is enough outside the browser.
vi.stubGlobal('window', new EventTarget());
import {
  acceptsAutomaticPrompts,
  buildFallbackTasks,
  buildReviewPrompt,
  parseReviewVerdict,
  formatTeammateRelayPrompt,
  parseProjectTaskPlan,
  recordInterAgentMessage,
  getTeamInterAgentMessages,
  sanitizeTerminalOutputForRelay,
} from '../src/services/teamCollabBus';

describe('relay text', () => {
  it('strips escape codes and window titles before relaying', () => {
    expect(sanitizeTerminalOutputForRelay('\x1b]0;C:\\WINDOWS\x07\x1b[32mRome\x1b[0m\n\n')).toBe('Rome');
  });
  it('keeps the spaces Codex draws with cursor moves', () => {
    expect(sanitizeTerminalOutputForRelay('Je\x1b[1Cpropose\x1b[1C«Mijotopia»')).toBe('Je propose «Mijotopia»');
  });
  it('builds a single-line relay prompt (multi-line prompts submit partial lines in CLIs)', () => {
    const prompt = formatTeammateRelayPrompt('Claude', 'claude', 'ligne 1\nligne 2', 'Vérifie.');
    expect(prompt).not.toMatch(/\n/);
    expect(prompt).toContain('ligne 1 ligne 2');
  });
});

describe('parseProjectTaskPlan', () => {
  const members = [
    { id: 'a', label: 'Claude', commandType: 'claude' },
    { id: 'b', label: 'Gemini', commandType: 'gemini' },
  ] as any;
  it('reads the JSON plan even after an echoed example', () => {
    const reply = 'Exemple : {"foo": 1}\nPlan : {"tasks":[{"agentId":"a","task":"Écrire le backend"},{"agentId":"b","task":"Écrire les tests"}]}';
    const plan = parseProjectTaskPlan(reply, members);
    expect(plan?.get('a')).toBe('Écrire le backend');
    expect(plan?.get('b')).toBe('Écrire les tests');
  });
  it('ignores unknown agents and returns null without a plan', () => {
    expect(parseProjectTaskPlan('{"tasks":[{"agentId":"zz","task":"quelque chose"}]}', members)).toBeNull();
    expect(parseProjectTaskPlan('pas de json', members)).toBeNull();
  });
});

describe('recordInterAgentMessage', () => {
  it('ignores the duplicate React StrictMode records', () => {
    const msg = { teamId: 't-dedupe', fromNodeId: 'a', toNodeId: 'b', summaryText: 'Rome', timestamp: '10:00' } as any;
    recordInterAgentMessage(msg);
    recordInterAgentMessage({ ...msg });
    expect(getTeamInterAgentMessages('t-dedupe')).toHaveLength(1);
  });
});

describe('automatic prompts', () => {
  it('are sent to every AI (free/local ones included) but never to a system shell console', () => {
    for (const cmd of ['claude', 'codex', 'gemini', 'agy', 'qwen', 'ollama', 'kimi', 'deepseek', 'aider', 'opencode', undefined]) {
      expect(acceptsAutomaticPrompts(cmd)).toBe(true);
    }
    expect(acceptsAutomaticPrompts('shell')).toBe(false);
  });
});

describe('review verdict', () => {
  it('reads the last verdict, with or without accents', () => {
    expect(parseReviewVerdict('Tout est bon.\nVERDICT VALIDÉ')).toBe('approved');
    expect(parseReviewVerdict('VERDICT : À CORRIGER, il manque un test')).toBe('changes');
    expect(parseReviewVerdict('**VERDICT** A CORRIGER puis VERDICT VALIDE')).toBe('approved');
  });
  it('does not invent a verdict', () => {
    expect(parseReviewVerdict('Le travail me paraît correct.')).toBeNull();
  });
  it('asks the reviewer not to touch the files, on a single line', () => {
    const prompt = buildReviewPrompt('Claude', 'fait\nfini', 'Corrige le bug');
    expect(prompt).toContain('Ne modifie aucun fichier');
    expect(prompt).not.toMatch(/fait\nfini/);
  });
});

describe('fallback tasks', () => {
  const members = [{ id: 'a' }, { id: 'b' }, { id: 'c' }] as any;
  it('gives one written part to each AI, and a check to the others', () => {
    const tasks = buildFallbackTasks('1. écrire le code ; 2. écrire les tests', members);
    expect(tasks.get('a')).toBe('écrire le code');
    expect(tasks.get('b')).toBe('écrire les tests');
    expect(tasks.get('c')).toContain('Vérifie');
  });
  it('splits a single mission into numbered shares', () => {
    expect(buildFallbackTasks('Refais la page', members).get('b')).toContain('Partie 2 sur 3');
  });
});
