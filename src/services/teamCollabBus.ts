import { t } from '../i18n';
import { stripAnsi } from '../lib/terminalText';

export interface AgentReplyRecord {
  nodeId: string;
  label: string;
  commandType: string;
  teamId?: string;
  text: string;
  timestamp: string;
}

export interface InterAgentMessage {
  id: string;
  teamId: string;
  fromNodeId: string;
  fromLabel: string;
  fromCommandType: string;
  toNodeId: string;
  toLabel: string;
  summaryText: string;
  timestamp: string;
}

const ACTIVE_CONSOLES_STORAGE_KEY = 'agent-canvas:active-consoles:v1';

// Module-level caches so remounting a ConsoleNode (e.g., grouping into a Team) never wipes the terminal
const terminalScrollbackCache = new Map<string, string>();
const latestReplyByNode = new Map<string, AgentReplyRecord>();
const teamMessagesByTeam = new Map<string, InterAgentMessage[]>();
const activeStartedConsoles = new Set<string>();

// Hydrate activeStartedConsoles from sessionStorage (survives Vite HMR / page refresh in same tab)
try {
  const raw = sessionStorage.getItem(ACTIVE_CONSOLES_STORAGE_KEY);
  if (raw) {
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) {
      arr.forEach((id) => {
        if (typeof id === 'string') activeStartedConsoles.add(id);
      });
    }
  }
} catch (_) {}

function persistActiveSet() {
  try {
    sessionStorage.setItem(
      ACTIVE_CONSOLES_STORAGE_KEY,
      JSON.stringify(Array.from(activeStartedConsoles))
    );
  } catch (_) {}
}

export function markConsoleStarted(nodeId: string, started: boolean) {
  if (started) {
    activeStartedConsoles.add(nodeId);
  } else {
    activeStartedConsoles.delete(nodeId);
  }
  persistActiveSet();
}

export function wasConsoleStartedInSession(nodeId: string): boolean {
  return activeStartedConsoles.has(nodeId);
}

export function appendTerminalScrollback(nodeId: string, chunk: string) {
  const prev = terminalScrollbackCache.get(nodeId) || '';
  const next = (prev + chunk).slice(-48000);
  terminalScrollbackCache.set(nodeId, next);
}

export function getTerminalScrollback(nodeId: string): string {
  return terminalScrollbackCache.get(nodeId) || '';
}

export function clearTerminalScrollback(nodeId: string) {
  terminalScrollbackCache.delete(nodeId);
}

/**
 * Team missions, relays, syntheses and "@all" messages are written for AIs. A plain system shell console
 * must never receive them automatically: PowerShell/bash would try to execute the text as commands.
 * (A shell console can still be targeted explicitly, one console at a time.)
 */
export function acceptsAutomaticPrompts(commandType?: string): boolean {
  return (commandType || 'claude') !== 'shell';
}

export function sanitizeTerminalOutputForRelay(rawText: string): string {
  return stripAnsi(rawText)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/>>> Send a message \(.*?\)/gi, '')
    .replace(/>>>\s*$/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function recordAgentReply(record: AgentReplyRecord) {
  const cleaned = sanitizeTerminalOutputForRelay(record.text);
  if (cleaned.length < 8) return;

  const entry: AgentReplyRecord = {
    ...record,
    text: cleaned.slice(-8000),
  };
  latestReplyByNode.set(record.nodeId, entry);

  window.dispatchEvent(
    new CustomEvent('agent-canvas-agent-reply-recorded', {
      detail: entry,
    })
  );
}

export function getLatestAgentReply(nodeId: string): AgentReplyRecord | undefined {
  return latestReplyByNode.get(nodeId);
}

export function recordInterAgentMessage(msg: InterAgentMessage) {
  const list = teamMessagesByTeam.get(msg.teamId) || [];
  // Ignore an identical message recorded twice in a row (React StrictMode runs state updaters twice).
  const recent = list.slice(0, 8);
  if (
    recent.some(
      (m) =>
        m.fromNodeId === msg.fromNodeId &&
        m.toNodeId === msg.toNodeId &&
        m.summaryText === msg.summaryText &&
        m.timestamp === msg.timestamp
    )
  ) {
    return;
  }
  const next = [msg, ...list].slice(0, 20);
  teamMessagesByTeam.set(msg.teamId, next);
  window.dispatchEvent(
    new CustomEvent('agent-canvas-team-bus-updated', {
      detail: { teamId: msg.teamId, message: msg },
    })
  );
}

export function getTeamInterAgentMessages(teamId: string): InterAgentMessage[] {
  return teamMessagesByTeam.get(teamId) || [];
}

/**
 * Formats a prompt to be safely injected into both Web terminals and Electron PTY CLIs
 * (collapses newlines so interactive CLIs like Ollama / Claude don't submit 10 partial lines).
 */
export function formatTeammateRelayPrompt(
  fromLabel: string,
  fromCmd: string,
  replyText: string,
  customInstruction?: string
): string {
  const cleanExcerpt = sanitizeTerminalOutputForRelay(replyText).slice(0, 1600);
  const instruction =
    customInstruction ||
    t('Analyse la proposition de ton coéquipier, complète-la, corrige les erreurs éventuelles et poursuis le travail.');
  return t('[Coéquipier {0} ({1})] m\'a transmis : "{2}" — {3}', fromLabel, fromCmd, cleanExcerpt, instruction);
}

export interface TeamPlanningMember {
  id: string;
  label: string;
  commandType: string;
}

export function buildProjectPlanningPrompt(
  rawPrompt: string,
  members: TeamPlanningMember[]
): string {
  const roster = members
    .map(
      (member, index) =>
        t('{0}. id={1}; nom={2}; IA={3}', index + 1, member.id, member.label, member.commandType)
    )
    .join('\n');

  return t('[PLANIFICATION D\'ÉQUIPE — TU ES LE CHEF DE PROJET]\nMission utilisateur : "{0}"\n\nMembres disponibles :\n{1}\n\nDécoupe la mission en tâches concrètes, complémentaires et aussi indépendantes que possible. Attribue une tâche à chaque membre. Précise les dépendances et le résultat attendu pour chaque tâche. Ne commence pas à résoudre la mission : les autres agents vont exécuter le plan, puis tu assembleras leurs résultats.\n\nRéponds uniquement avec un objet JSON valide, sans balise Markdown, selon ce format exact :\n{"tasks":[{"agentId":"ID exact fourni ci-dessus","task":"Tâche précise avec résultat attendu et dépendances"}]}\nInclue exactement une tâche par membre et conserve leurs identifiants à l\'identique.', rawPrompt.trim(), roster);
}

export function parseProjectTaskPlan(
  replyText: string,
  members: TeamPlanningMember[]
): Map<string, string> | null {
  const text = sanitizeTerminalOutputForRelay(replyText);
  const validIds = new Set(members.map((member) => member.id));

  // Parse balanced JSON objects one by one so echoed prompts or fenced examples
  // cannot invalidate the actual plan that follows them.
  for (let start = text.indexOf('{'); start >= 0; start = text.indexOf('{', start + 1)) {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let end = start; end < text.length; end++) {
      const char = text[end];
      if (inString) {
        if (escaped) escaped = false;
        else if (char === '\\') escaped = true;
        else if (char === '"') inString = false;
        continue;
      }
      if (char === '"') inString = true;
      else if (char === '{') depth++;
      else if (char === '}') {
        depth--;
        if (depth !== 0) continue;

        try {
          const parsed = JSON.parse(text.slice(start, end + 1));
          if (!Array.isArray(parsed?.tasks)) break;

          const plan = new Map<string, string>();
          for (const task of parsed.tasks) {
            if (
              task &&
              typeof task.agentId === 'string' &&
              validIds.has(task.agentId) &&
              typeof task.task === 'string' &&
              task.task.trim().length >= 8 &&
              !plan.has(task.agentId)
            ) {
              plan.set(task.agentId, task.task.trim().slice(0, 1600));
            }
          }
          if (plan.size > 0) return plan;
        } catch (_) {}
        break;
      }
    }
  }

  return null;
}

/** Used when the lead's plan cannot be read: the parts written by the user, in order, or a fair share of the mission. */
export function buildFallbackTasks(rawPrompt: string, members: TeamPlanningMember[]): Map<string, string> {
  const mission = rawPrompt.trim();
  const parts = mission
    .split(/(?:\r?\n)+|\s*;\s*|\s*\|\s*/)
    .map((part) => part.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter((part) => part.length > 3);
  return new Map(
    members.map((member, i) => [
      member.id,
      parts.length >= 2
        ? parts[i] ?? t('Vérifie et complète : « {0} »', parts[i % parts.length])
        : t('Partie {0} sur {1} de la mission : « {2} ». Dis clairement ce que tu couvres.', i + 1, members.length, mission),
    ])
  );
}

export type ReviewVerdict = 'approved' | 'changes';

/** Reads the last verdict line of a review ("VERDICT VALIDÉ" or "VERDICT À CORRIGER"). */
export function parseReviewVerdict(reply: string): ReviewVerdict | null {
  const found = [...reply.normalize('NFD').replace(/[\u0300-\u036f]/g, '').matchAll(/VERDICT\W{0,6}(VALIDE|A CORRIGER|APPROVED|CHANGES NEEDED)/gi)];
  const last = found[found.length - 1];
  return last ? (/valide|approved/i.test(last[1]) ? 'approved' : 'changes') : null;
}

export function buildReviewPrompt(author: string, summary: string, mission: string): string {
  return t('[RELECTURE] Relis le travail de {0} pour la mission « {1} ». Regarde les fichiers modifiés (git status, git diff), lance les tests du projet s\'il y en a, et cherche les bugs, les failles et les oublis. Ne modifie aucun fichier. Résumé de {2} : « {3} ». Explique ce que tu as vérifié, puis termine par une seule de ces deux lignes : VERDICT VALIDÉ, ou VERDICT À CORRIGER suivi des corrections précises.', author, mission, author, sanitizeTerminalOutputForRelay(summary).slice(0, 1600));
}

export function buildFixPrompt(reviewer: string, review: string, mission: string): string {
  return t('[CORRECTIONS] {0} a relu ton travail pour la mission « {1} » et demande : « {2} ». Fais ces corrections, relance les tests du projet s\'il y en a, puis résume ce que tu as changé.', reviewer, mission, sanitizeTerminalOutputForRelay(review).slice(-2400));
}

export function formatTeamSynthesisPrompt(
  originalBrief: string,
  parts: { label: string; commandType: string; text: string }[]
): string {
  const joined = parts
    .map(
      (p, i) =>
        t('[Partie {0} par {1} ({2})] : "{3}"', i + 1, p.label, p.commandType, sanitizeTerminalOutputForRelay(
          p.text
        ).slice(0, 5000))
    )
    .join(' | ');
  return t('[SYNTHÈSE FINALE D\'ÉQUIPE — TU ES LE CHEF DE PROJET ET TU RÉPONDS SEUL À L\'UTILISATEUR]\nMission initiale : "{0}"\n\nTravaux transmis par les agents de l\'équipe : {1}\n\nTa mission : vérifie la cohérence des contributions, résous les contradictions, combine les résultats utiles et réponds directement à la demande initiale avec un résultat complet et exploitable. Ne renvoie pas une simple liste de réponses d\'agents. Si une partie manque ou est incertaine, indique-le clairement sans inventer. Ta réponse est le livrable final destiné à l\'utilisateur.', originalBrief, joined);
}

export interface TerminalSearchMatch {
  nodeId: string;
  label: string;
  commandType: string;
  line: string;
  lineNumber: number;
  preview: string;
}

export function searchAllTerminalScrollbacks(
  query: string,
  metaByNodeId: Map<string, { label: string; commandType: string }>
): TerminalSearchMatch[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed || trimmed.length < 2) return [];

  const results: TerminalSearchMatch[] = [];

  for (const [nodeId, rawScrollback] of terminalScrollbackCache.entries()) {
    const meta = metaByNodeId.get(nodeId) || { label: 'Console', commandType: 'agent' };
    const cleanText = sanitizeTerminalOutputForRelay(rawScrollback);
    const lines = cleanText.split('\n');

    lines.forEach((lineText, idx) => {
      const lower = lineText.toLowerCase();
      if (lower.includes(trimmed)) {
        results.push({
          nodeId,
          label: meta.label,
          commandType: meta.commandType,
          line: lineText.trim(),
          lineNumber: idx + 1,
          preview: lineText.trim().slice(0, 180),
        });
      }
    });
  }

  return results.slice(0, 40);
}

// -------------------------------------------------------------
// 3. WEB AUDIO SOUND EFFECTS (Subtle Chimes & Audio Feedback)
// -------------------------------------------------------------
let audioCtx: AudioContext | null = null;
const AUDIO_ENABLED_STORAGE_KEY = 'agent-canvas:audio-enabled:v1';
let audioEnabled = (() => {
  try {
    return localStorage.getItem(AUDIO_ENABLED_STORAGE_KEY) !== 'false';
  } catch (_) {
    return true;
  }
})();

export function isAudioEnabled(): boolean {
  return audioEnabled;
}

export function setAudioEnabled(enabled: boolean) {
  audioEnabled = enabled;
  try {
    localStorage.setItem(AUDIO_ENABLED_STORAGE_KEY, String(enabled));
  } catch (_) {}
}

export function playCanvasSound(type: 'success' | 'alert' | 'relay' | 'complete') {
  if (!audioEnabled) return;
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx || audioCtx.state === 'closed') audioCtx = new AudioContextClass();

    const schedule = () => {
      if (!audioCtx || audioCtx.state !== 'running') return;
      const now = audioCtx.currentTime;

      if (type === 'success') {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, now); // D5
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.14); // A5
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.35);
      } else if (type === 'relay') {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.setValueAtTime(659.25, now + 0.08);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.22);
      } else if (type === 'complete') {
        const osc1 = audioCtx.createOscillator();
        const osc2 = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc1.type = 'sine';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(523.25, now); // C5
        osc1.frequency.setValueAtTime(659.25, now + 0.1); // E5
        osc1.frequency.setValueAtTime(783.99, now + 0.2); // G5
        osc2.frequency.setValueAtTime(1046.5, now + 0.2); // C6
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(audioCtx.destination);
        osc1.start(now);
        osc2.start(now + 0.2);
        osc1.stop(now + 0.45);
        osc2.stop(now + 0.45);
      } else if (type === 'alert') {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.setValueAtTime(240, now + 0.12);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.28);
      }
    };

    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().then(schedule).catch(() => {});
    } else {
      schedule();
    }
  } catch (_) {}
}
