import { LANG, t, tError } from '../i18n';
import React, { useEffect, useRef, useState } from 'react';
import { NodeProps, NodeResizer } from '@xyflow/react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { fixXtermMouseForCssScale } from '../lib/xtermScaleFix';
import {
  Play,
  Pause,
  Pencil,
  X,
  RotateCcw,
  Check,
  ShieldCheck,
  AlertTriangle,
  Maximize2,
  HelpCircle,
  Share2,
} from 'lucide-react';
import { REPO_URL } from '../config';
import { AgentCommandType, AgentStatus, ClaudeUsage, ConsoleNodeData } from '../types';
import {
  appendTerminalScrollback,
  clearTerminalScrollback,
  markConsoleStarted,
  recordAgentReply,
} from '../services/teamCollabBus';
import { AGY_MODELS, COMMAND_OPTIONS } from '../data/agentCatalog';
import {
  BLOCKING_DIALOG_RE,
  MODEL_DOWNLOAD_RE,
  WORKING_RE,
  cleanReplyText,
  countLetters,
  detectCliFailure,
  sleep,
  stripAnsi,
  stripEchoedPrompt,
} from '../lib/terminalText';

export { AGY_MODELS, COMMAND_OPTIONS } from '../data/agentCatalog';
export type { AgentOptionSpec, PricingTier } from '../data/agentCatalog';

const STATUS_META: Record<
  AgentStatus,
  { label: string; dotClass: string; badgeBg: string; textClass: string }
> = {
  running: {
    label: t('travaille'),
    dotClass: 'bg-[#22c55e] shadow-[0_0_8px_#22c55e]',
    badgeBg: 'bg-[#22c55e]/10 border-[#22c55e]/30',
    textClass: 'text-[#22c55e]',
  },
  waiting: {
    label: t('prête'),
    dotClass: 'bg-[#f97316] shadow-[0_0_8px_#f97316]',
    badgeBg: 'bg-[#f97316]/10 border-[#f97316]/30',
    textClass: 'text-[#f97316]',
  },
  idle: {
    label: t('arrêtée'),
    dotClass: 'bg-[#71717a]',
    badgeBg: 'bg-zinc-800/70 border-zinc-700/60',
    textClass: 'text-zinc-400',
  },
  error: {
    label: t('erreur'),
    dotClass: 'bg-[#ef4444] shadow-[0_0_8px_#ef4444]',
    badgeBg: 'bg-[#ef4444]/10 border-[#ef4444]/30',
    textClass: 'text-[#ef4444]',
  },
};

const formatTokens = (n: number) => (n >= 1000 ? `${(n / 1000).toLocaleString(LANG, { maximumFractionDigits: 1 })} k` : String(n));

export const ConsoleNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as unknown as ConsoleNodeData;
  const terminalContainerRef = useRef<HTMLDivElement | null>(null);
  const xtermRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);

  const [isRenaming, setIsRenaming] = useState(false);
  const [draftName, setDraftName] = useState(nodeData.label || 'Console');
  const [selectedCmd, setSelectedCmd] = useState<AgentCommandType>(
    nodeData.commandType || 'claude'
  );
  const [customCmd, setCustomCmd] = useState<string>(
    nodeData.customCommand || ''
  );
  const [filterMode, setFilterMode] = useState<'all' | 'sub' | 'local'>('all');

  const activeOptionMeta =
    COMMAND_OPTIONS.find((o) => o.id === selectedCmd) || COMMAND_OPTIONS[0];

  // Always-fresh copies of props/state for long-lived terminal listeners.
  // Without these, a console started before being grouped/renamed kept its old team & name forever.
  const nodeDataRef = useRef(nodeData);
  nodeDataRef.current = nodeData;
  const selectedCmdRef = useRef(selectedCmd);
  selectedCmdRef.current = selectedCmd;
  const customCmdRef = useRef(customCmd);
  customCmdRef.current = customCmd;
  useEffect(() => {
    setDraftName(nodeData.label);
  }, [nodeData.label]);

  useEffect(() => {
    if (nodeData.commandType) {
      setSelectedCmd(nodeData.commandType);
    }
  }, [nodeData.commandType]);

  useEffect(() => {
    if (typeof nodeData.customCommand === 'string') {
      setCustomCmd(nodeData.customCommand);
    }
  }, [nodeData.customCommand]);

  // Execute pending prompt injected via Orchestrator, Team Relay, or Command Bar once started
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastDispatchedPromptRef = useRef<string | null>(null);
  const startedAtRef = useRef<number>(0);
  const ptyTurnBufferRef = useRef<string>('');
  const ptyTurnActiveRef = useRef(false);
  const lastSentPromptRef = useRef('');
  const lastOutputAtRef = useRef(0);
  const sentAtRef = useRef(0);
  const waitingForReadyRef = useRef(false);

  // Conversation of the AI: named by the app for Claude Code, so it can be resumed and its tokens read.
  const sessionRef = useRef<{ id?: string; key?: string }>({ id: nodeData.sessionId, key: nodeData.sessionKey });
  const resumeRef = useRef(false);
  /** Folder the running terminal was opened in: a mission that needs another one restarts the AI there. */
  const openedInRef = useRef<string | null>(null);
  const folderKey = () => {
    const d = nodeDataRef.current;
    return `${d.projectCwd || ''}|${d.separateFolders ? d.folderOwner?.id ?? id : ''}`;
  };
  const buildSpawnOptions = () => {
    const d = nodeDataRef.current;
    const commandType = selectedCmdRef.current;
    const customCommand = customCmdRef.current.trim() || undefined;
    const folder = d.folderOwner ?? { id, commandType, label: d.label };
    // A conversation belongs to the folder it was held in.
    const key = folderKey();
    openedInRef.current = key;
    if (commandType === 'claude' && !customCommand && (!sessionRef.current.id || sessionRef.current.key !== key)) {
      sessionRef.current = { id: crypto.randomUUID(), key };
      d.onUpdateNode?.(id, { sessionId: sessionRef.current.id, sessionKey: key });
    }
    return {
      commandType,
      customCommand,
      cwd: d.projectCwd || undefined,
      separateFolder: Boolean(d.separateFolders),
      folder,
      sessionId: commandType === 'claude' ? sessionRef.current.id : undefined,
      resume: resumeRef.current,
      lang: LANG,
      cols: xtermRef.current?.cols || 80,
      rows: xtermRef.current?.rows || 24,
    };
  };

  /** Text currently displayed by the terminal (what a human would see), or the last `maxLines` lines. */
  const readTerminalText = (mode: 'screen' | 'tail', maxLines = 400): string => {
    const term = xtermRef.current;
    if (!term) return '';
    const buf = term.buffer.active;
    const start = mode === 'screen' ? buf.baseY : Math.max(0, buf.length - maxLines);
    const end = mode === 'screen' ? buf.baseY + term.rows : buf.length;
    const lines: string[] = [];
    for (let i = start; i < end; i++) {
      lines.push(buf.getLine(i)?.translateToString(true) ?? '');
    }
    return lines.join('\n');
  };

  const setAttention = (message: string | undefined) => {
    if ((nodeDataRef.current.attentionRequired || undefined) === message) return;
    nodeDataRef.current.onUpdateNode?.(id, {
      attentionRequired: message,
      ...(message ? { status: 'waiting' as const } : {}),
    });
  };

  /**
   * Wait until the CLI can receive a prompt: its screen is quiet, it is not busy,
   * and no question (folder trust, login…) is waiting for the user.
   */
  const waitForCliReady = async (): Promise<'ready' | 'blocked' | 'stopped'> => {
    const startedAt = Date.now();
    waitingForReadyRef.current = true;
    try {
      while (true) {
        if (!nodeDataRef.current.started) return 'stopped';
        const screen = readTerminalText('screen');
        if (BLOCKING_DIALOG_RE.test(screen)) {
          setAttention(t('Action requise dans la console (question de la CLI) — réponds-y pour que la mission parte.'));
          if (Date.now() - startedAt > 15 * 60_000) return 'blocked';
        } else {
          setAttention(undefined);
          const quietFor = Date.now() - lastOutputAtRef.current;
          if (lastOutputAtRef.current > 0 && quietFor >= 1500 && !WORKING_RE.test(screen)) return 'ready';
          // Busy for too long: send anyway, CLIs queue messages typed while they work.
          // Exception: Ollama downloading its model on first launch (can take a long time) — keep waiting.
          const downloading = MODEL_DOWNLOAD_RE.test(screen);
          if (downloading) setAttention(t('Ollama télécharge le modèle (premier lancement) — la mission partira ensuite.'));
          if (!downloading && Date.now() - startedAt > 3 * 60_000) return 'ready';
          if (Date.now() - startedAt > 45 * 60_000) return 'ready';
        }
        await sleep(250);
      }
    } finally {
      waitingForReadyRef.current = false;
    }
  };

  /** End of an agent turn: capture its answer and publish it (to the team relay) only if it is a real answer. */
  const finishPtyTurn = (reason: 'prompt' | 'quiet' | 'exit', exitCode?: number) => {
    if (!ptyTurnActiveRef.current) return;
    ptyTurnActiveRef.current = false;
    if (reason !== 'exit') nodeDataRef.current.onUpdateNode?.(id, { status: 'waiting' });
    const sentPrompt = lastSentPromptRef.current;
    // Prefer what the terminal actually displays (TUIs redraw a lot; the raw stream is messy).
    let raw = '';
    if (sentPrompt) {
      const tail = readTerminalText('tail');
      const afterEcho = stripEchoedPrompt(tail, sentPrompt);
      if (afterEcho !== tail) raw = afterEcho;
    }
    if (!raw) raw = stripEchoedPrompt(ptyTurnBufferRef.current, sentPrompt);
    ptyTurnBufferRef.current = '';
    const reply = cleanReplyText(raw);
    const failure = detectCliFailure(reply);
    if (failure) {
      // Never relay an account/API error to teammates as if it were an answer.
      setAttention(failure);
      return;
    }
    const isRealAnswer = countLetters(reply) >= 12;
    if (!isRealAnswer && reason !== 'exit') return;
    recordAgentReply({
      nodeId: id,
      label: nodeDataRef.current.label || 'Console',
      commandType: selectedCmdRef.current,
      teamId: nodeDataRef.current.teamId,
      text: isRealAnswer
        ? reply
        : t('La session IA s\'est arrêtée avant de fournir une réponse (code {0}).', exitCode ?? 'inconnu'),
      timestamp: new Date().toLocaleTimeString(),
    });
  };

  // Once a prompt has been consumed (cleared), the same text may legitimately be sent again.
  useEffect(() => {
    if (!nodeData.pendingPrompt) lastDispatchedPromptRef.current = null;
  }, [nodeData.pendingPrompt]);

  useEffect(() => {
    if (!nodeData.started || !nodeData.pendingPrompt) return;
    const promptToRun = nodeData.pendingPrompt;

    // Deduplicate: ignore if this exact prompt was already received and dispatched
    if (lastDispatchedPromptRef.current === promptToRun) return;
    lastDispatchedPromptRef.current = promptToRun;

    const executePrompt = async (text: string) => {
      if (window.agentCanvasAPI) {
        const singleLinePrompt = text.replace(/\r?\n+/g, ' ').trim();
        ptyTurnActiveRef.current = false;
        try {
          if (openedInRef.current !== null && openedInRef.current !== folderKey()) {
            await window.agentCanvasAPI.killPty(id);
            xtermRef.current?.reset();
          }
          // Reuse a live CLI session, or recreate it if a one-shot CLI exited after its previous reply.
          const session = await window.agentCanvasAPI.spawnPty(id, buildSpawnOptions());
          if (!session.ok) throw new Error(tError(session.error) || t('Impossible de démarrer la console.'));
          if (!session.reused) {
            // Give the shell a moment to launch the CLI before checking whether it is ready.
            await sleep(1200);
          }
          // Wait for the CLI to be really ready (no fixed delay: Claude/Gemini can take several seconds,
          // and may first ask a question such as "Do you trust this folder?").
          // A missing Ollama is being installed in this console (several minutes): wait until it is done,
          // otherwise the mission would be typed into the installer.
          const installStartedAt = Date.now();
          while ((await window.agentCanvasAPI.getPtyState?.(id))?.installing) {
            if (!nodeDataRef.current.started) return;
            setAttention(t('Installation d\'Ollama en cours dans la console — la mission partira dès que l\'IA sera prête.'));
            if (Date.now() - installStartedAt > 30 * 60_000) {
              throw new Error(t('l\'installation d\'Ollama n\'est pas terminée après 30 minutes.'));
            }
            await sleep(1000);
          }
          const readiness = await waitForCliReady();
          if (readiness === 'stopped') return;
          if (readiness === 'blocked') {
            throw new Error(t('la CLI attend toujours une réponse dans la console (question de confiance / connexion).'));
          }
          // Safety: if the AI CLI has exited (or is not installed), the console is back on PowerShell/bash.
          // Typing the mission there would run it as a system command, so it is never sent.
          if (selectedCmdRef.current !== 'shell') {
            const state = await window.agentCanvasAPI.getPtyState?.(id);
            if (state?.atShellPrompt) {
              throw new Error(
                t('l\'IA n\'est pas lancée dans cette console (elle s\'est fermée ou n\'est pas installée) : la console est revenue au terminal système, rien n\'y a été tapé.')
              );
            }
          }
          // Start capturing the reply only now, so nothing printed before this prompt leaks into it.
          ptyTurnBufferRef.current = '';
          lastSentPromptRef.current = singleLinePrompt;
          sentAtRef.current = Date.now();
          ptyTurnActiveRef.current = true;
          // Type the text, then press Enter separately: full-screen CLIs (Claude Code, Gemini…) treat a long
          // burst of input as a paste, and an Enter inside that burst becomes a newline instead of "send".
          window.agentCanvasAPI.writePty(id, singleLinePrompt);
          await sleep(Math.min(1500, 250 + Math.ceil(singleLinePrompt.length / 4)));
          // Checked again before Enter: the CLI may have closed while the text was being typed.
          if (selectedCmdRef.current !== 'shell' && (await window.agentCanvasAPI.getPtyState?.(id))?.atShellPrompt) {
            window.agentCanvasAPI.writePty(id, '\x03');
            throw new Error(t('l\'IA s\'est fermée pendant l\'envoi : la mission a été annulée.'));
          }
          // Taken before Enter: an answer printed in the same millisecond must still count as newer.
          sentAtRef.current = Date.now() - 1;
          window.agentCanvasAPI.writePty(id, '\r');
          nodeDataRef.current.onUpdateNode?.(id, { status: 'running' });
        } catch (err) {
          ptyTurnActiveRef.current = false;
          const message = err instanceof Error ? err.message : String(err);
          nodeDataRef.current.onUpdateNode?.(id, { status: 'error' });
          // Shown in the console only: a launch failure must never be relayed to teammates as an "answer".
          xtermRef.current?.writeln(t('\r\n\u001b[31m[Mission non envoyée] {0}\u001b[0m', message));
        }
      }

      // Clear pendingPrompt only after dispatching/queuing
      nodeDataRef.current.onUpdateNode?.(id, {
        pendingPrompt: undefined,
        hasConversation: true,
      });
    };

    // If starting up or in Electron desktop mode, wait for CLI/terminal readiness
    const elapsedSinceStart = Date.now() - startedAtRef.current;
    const delayMs = elapsedSinceStart < 2200 ? Math.max(650, 2300 - elapsedSinceStart) : 150;

    if (pendingTimerRef.current) {
      clearTimeout(pendingTimerRef.current);
    }

    pendingTimerRef.current = setTimeout(() => {
      pendingTimerRef.current = null;
      executePrompt(promptToRun);
    }, delayMs);

    return () => {
      // NOTE: Do NOT cancel pendingTimerRef.current on every prop re-render!
      // Cancelling here would abort prompt dispatch whenever onUpdateNode updates state before delayMs expires!
    };
  }, [nodeData.started, nodeData.pendingPrompt, id]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (pendingTimerRef.current) {
        clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
    };
  }, []);

  // Initialize xterm instance ONLY when console is explicitly started
  useEffect(() => {
    if (!nodeData.started || !terminalContainerRef.current) return;

    markConsoleStarted(id, true);
    if (!startedAtRef.current) {
      startedAtRef.current = Date.now();
    }

    const term = new Terminal({
      cursorBlink: true,
      cursorStyle: 'bar',
      fontFamily: '"JetBrains Mono", Consolas, "Courier New", monospace',
      fontSize: 13,
      lineHeight: 1.35,
      allowProposedApi: true,
      // Width of the scrollbar.
      overviewRuler: { width: 8 },
      theme: {
        scrollbarSliderBackground: 'rgba(255, 255, 255, 0.12)',
        scrollbarSliderHoverBackground: 'rgba(255, 106, 61, 0.45)',
        scrollbarSliderActiveBackground: 'rgba(255, 106, 61, 0.6)',
        background: '#16141c',
        foreground: '#e4e4e7',
        cursor: '#ff6a3d',
        cursorAccent: '#16141c',
        selectionBackground: 'rgba(255, 106, 61, 0.28)',
        black: '#18181b',
        red: '#ef4444',
        green: '#22c55e',
        yellow: '#f59e0b',
        blue: '#3b82f6',
        magenta: '#a855f7',
        cyan: '#06b6d4',
        white: '#f4f4f5',
        brightBlack: '#52525b',
        brightRed: '#f87171',
        brightGreen: '#4ade80',
        brightYellow: '#fbbf24',
        brightBlue: '#60a5fa',
        brightMagenta: '#c084fc',
        brightCyan: '#22d3ee',
        brightWhite: '#ffffff',
      },
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(terminalContainerRef.current);
    // The canvas is zoomable: without this, selecting/copying text hit the wrong lines.
    fixXtermMouseForCssScale(term);

    xtermRef.current = term;
    fitAddonRef.current = fitAddon;

    setTimeout(() => {
      try {
        fitAddon.fit();
      } catch (_) {}
    }, 50);

    const api = window.agentCanvasAPI;
    if (api) {
      api
        .spawnPty(id, {
          ...buildSpawnOptions(),
          // Re-attach after a remount: show what the agent printed meanwhile.
          replayHistory: true,
        })
        .then((res) => {
          if (!res.ok) {
            term.writeln(`\x1b[31m${tError(res.error) || t('Impossible de démarrer la console.')}\x1b[0m`);
            nodeDataRef.current.onUpdateNode?.(id, { status: 'error' });
          }
        })
        .catch((err) => {
          term.writeln(t('\u001b[31m[Erreur lancement PTY]: {0}\u001b[0m', String(err)));
        });

      const inputDisposable = term.onData((input) => {
        api.writePty(id, input);
        if (input.includes('\u0003')) {
          ptyTurnActiveRef.current = false;
          ptyTurnBufferRef.current = '';
        }
        if (
          (input.includes('\r') || input.includes('\n')) &&
          !waitingForReadyRef.current &&
          !BLOCKING_DIALOG_RE.test(readTerminalText('screen'))
        ) {
          ptyTurnActiveRef.current = true;
          ptyTurnBufferRef.current = '';
          lastSentPromptRef.current = '';
          sentAtRef.current = Date.now();
          nodeDataRef.current.onUpdateNode?.(id, { hasConversation: true, status: 'running' });
        }
      });

      const unsubData = api.onPtyData((payload) => {
        if (payload.id === id && payload.replay) {
          // History re-sent to redraw a remounted terminal: display only, never count it as a new reply.
          term.write(payload.data);
          return;
        }
        if (payload.id === id) {
          term.write(payload.data);
          appendTerminalScrollback(id, payload.data);
          lastOutputAtRef.current = Date.now();

          const clean = stripAnsi(payload.data);
          const charCount = clean.replace(/\s+/g, ' ').trim().length;
          if (charCount > 0) {
            ptyTurnBufferRef.current = (ptyTurnBufferRef.current + ' ' + clean).slice(
              -3000
            );
          }

        }
      });

      const unsubStatus = api.onPtyStatus((payload) => {
        if (payload.id === id) {
          nodeDataRef.current.onUpdateNode?.(id, { status: payload.status });
        }
      });

      const unsubPrompt = api.onPtyPrompt((payload) => {
        if (payload.id !== id || !ptyTurnActiveRef.current) return;
        // A dialog line (e.g. "❯ Yes, I trust this folder") looks like a prompt: it is not the end of an answer.
        if (BLOCKING_DIALOG_RE.test(readTerminalText('screen'))) return;
        finishPtyTurn('prompt');
      });

      // Full-screen AI CLIs (Claude Code, Gemini, Agy…) never print a shell prompt:
      // their answer is over when the screen has been quiet for a while and they no longer show "esc to interrupt".
      const turnWatcher = setInterval(() => {
        if (!ptyTurnActiveRef.current) return;
        if (selectedCmdRef.current === 'shell') return;
        const now = Date.now();
        if (now - sentAtRef.current < 3000) return;
        if (lastOutputAtRef.current <= sentAtRef.current) return;
        if (now - lastOutputAtRef.current < 4000) return;
        const screen = readTerminalText('screen');
        if (WORKING_RE.test(screen)) return;
        if (BLOCKING_DIALOG_RE.test(screen)) {
          setAttention(t('Action requise dans la console — l\'IA attend ta réponse.'));
          return;
        }
        if (!lastSentPromptRef.current) {
          // Typed by hand: nothing to pass on to teammates, but the user may be waiting for it elsewhere.
          ptyTurnActiveRef.current = false;
          nodeDataRef.current.onUpdateNode?.(id, { status: 'waiting' });
          window.dispatchEvent(new CustomEvent('agent-canvas-turn-finished', { detail: { label: nodeDataRef.current.label } }));
          return;
        }
        finishPtyTurn('quiet');
      }, 500);

      const unsubExit = api.onPtyExit((payload) => {
        if (payload.id === id) {
          term.writeln(
            t('\r\n\u001b[90m[Processus terminé avec le code {0}]\u001b[0m', payload.exitCode ?? 0)
          );
          finishPtyTurn('exit', payload.exitCode);
        }
      });

      const resizeObserver = new ResizeObserver(() => {
        try {
          fitAddon.fit();
          api.resizePty(id, term.cols, term.rows);
        } catch (_) {}
      });
      resizeObserver.observe(terminalContainerRef.current);

      return () => {
        clearInterval(turnWatcher);
        resizeObserver.disconnect();
        inputDisposable.dispose();
        unsubData();
        unsubStatus();
        unsubPrompt();
        unsubExit();
        term.dispose();
        xtermRef.current = null;
      };
    }
    // In a browser there is no terminal: the page only shows what the app looks like.
    term.writeln(t('Les IA tournent dans l\'application installée, pas dans le navigateur.'));
    term.writeln(t('Télécharge-la ici : {0}/releases/latest', REPO_URL));
    return () => {
      term.dispose();
      xtermRef.current = null;
    };
  }, [nodeData.started, id]);

  const handleSelectCommand = (cmd: AgentCommandType) => {
    setSelectedCmd(cmd);
    const changed = cmd !== nodeData.commandType;
    nodeData.onUpdateNode?.(id, {
      commandType: cmd,
      ...(changed ? { attentionRequired: undefined, hasConversation: false } : {}),
    });
  };

  const handleStart = (cmd: AgentCommandType, resume = false) => {
    setSelectedCmd(cmd);
    resumeRef.current = resume;
    if (!resume) sessionRef.current = {};
    startedAtRef.current = Date.now();
    markConsoleStarted(id, true);
    nodeData.onUpdateNode?.(id, {
      commandType: cmd,
      customCommand: customCmd.trim() || undefined,
      started: true,
      paused: false,
      restoredFromDisk: false,
      status: 'running',
    });
  };

  const handleTogglePause = async () => {
    const nextPaused = !nodeData.paused;
    if (window.agentCanvasAPI) {
      await window.agentCanvasAPI.pausePty(id, nextPaused);
    }
    nodeData.onUpdateNode?.(id, {
      paused: nextPaused,
      status: nextPaused ? 'waiting' : 'running',
    });
  };

  const handleRestart = async () => {
    startedAtRef.current = 0;
    markConsoleStarted(id, false);
    clearTerminalScrollback(id);
    if (window.agentCanvasAPI) {
      await window.agentCanvasAPI.killPty(id);
    }
    nodeData.onUpdateNode?.(id, {
      started: false,
      paused: false,
      status: 'idle',
    });
  };

  const handleCommitRename = () => {
    const trimmed = draftName.trim() || 'Console';
    setDraftName(trimmed);
    setIsRenaming(false);
    nodeData.onUpdateNode?.(id, { label: trimmed });
  };

  const statusInfo = STATUS_META[nodeData.status || 'idle'];
  const visibleOptions =
    filterMode === 'sub'
      ? COMMAND_OPTIONS.filter((o) => o.tier === 'sub')
      : filterMode === 'local'
      ? COMMAND_OPTIONS.filter((o) => o.tier === 'local-free')
      : COMMAND_OPTIONS;

  const canResume =
    Boolean(nodeData.hasConversation) && !customCmd.trim() && ['claude', 'codex', 'opencode'].includes(selectedCmd);

  // Real tokens, read from the files of Claude Code (the other AIs do not publish theirs).
  const [usage, setUsage] = useState<ClaudeUsage | null>(null);
  useEffect(() => {
    const read = window.agentCanvasAPI?.getClaudeUsage;
    if (!read || !nodeData.sessionId || selectedCmd !== 'claude') {
      setUsage(null);
      return;
    }
    let active = true;
    const refresh = () =>
      read(nodeData.sessionId!)
        .then((u) => active && setUsage(u))
        .catch(() => {});
    refresh();
    const timer = nodeData.started ? setInterval(refresh, 10_000) : undefined;
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [nodeData.sessionId, nodeData.started, selectedCmd]);

  const costBannerStyle =
    activeOptionMeta.tier === 'local-free'
      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
      : activeOptionMeta.tier === 'sub'
      ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
      : 'bg-zinc-800/70 border-zinc-700 text-zinc-300';

  const [isHovered, setIsHovered] = useState(false);

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`animate-node-appear w-full h-full min-w-[300px] min-h-[220px] rounded-2xl bg-[#1c1a22] flex flex-col min-h-0 overflow-hidden transition-shadow duration-200 relative ${
        selected
          ? 'shadow-accent-glow border border-[#ff6a3d]/70'
          : 'shadow-card border border-[#2d2a37]'
      }`}
    >
      <NodeResizer
        minWidth={300}
        minHeight={220}
        autoScale={false}
        isVisible={selected || isHovered}
        lineClassName="!border-[#ff6a3d]/60"
        handleClassName="!w-3 !h-3 !bg-[#ff6a3d] !border-2 !border-[#14121a] !rounded-full"
        onResize={(_evt, params) => {
          nodeData.onResizeNode?.(id, {
            width: Math.round(params.width),
            height: Math.round(params.height),
            x: Math.round(params.x),
            y: Math.round(params.y),
          });
        }}
        onResizeEnd={(_evt, params) => {
          nodeData.onResizeNode?.(id, {
            width: Math.round(params.width),
            height: Math.round(params.height),
            x: Math.round(params.x),
            y: Math.round(params.y),
          });
        }}
      />

      {/* Console Header (Drag Handle) */}
      <div className="console-drag-handle @container flex items-center justify-between px-3.5 py-2 bg-[#221f29] border-b border-[#2d2a37] cursor-grab active:cursor-grabbing select-none">
        <div className="flex items-center gap-2 min-w-0">
          {/* Status Indicator Dot */}
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 transition-all duration-300 ${statusInfo.dotClass}`}
            title={t('Statut : {0}', statusInfo.label)}
          />

          {/* Console Name or Inline Rename Input */}
          {isRenaming ? (
            <div className="flex items-center gap-1.5 nodrag">
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCommitRename();
                  if (e.key === 'Escape') {
                    setDraftName(nodeData.label);
                    setIsRenaming(false);
                  }
                }}
                autoFocus
                className="bg-[#14121a] text-zinc-100 text-xs font-medium px-2 py-1 rounded border border-[#ff6a3d]/60 focus:outline-none"
              />
              <button
                onClick={handleCommitRename}
                className="p-1 text-emerald-400 hover:bg-zinc-800 rounded"
                title={t('Valider')}
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div
              onDoubleClick={() => setIsRenaming(true)}
              className="font-medium text-sm text-zinc-100 truncate"
              title={t('Double-cliquer pour renommer')}
            >
              {nodeData.label}
            </div>
          )}

          {/* Command Pill */}
          <span className="px-2 py-0.5 text-[11px] font-mono rounded-md bg-[#14121a]/80 text-zinc-300 border border-[#2d2a37] hidden @[520px]:flex items-center gap-1 shrink-0">
            <span>{selectedCmd}</span>
          </span>

          {/* Status Pill */}
          <span
            className={`px-2 py-0.5 text-[11px] font-medium rounded-full border shrink-0 ${statusInfo.badgeBg} ${statusInfo.textClass}`}
          >
            {nodeData.paused ? t('en pause') : statusInfo.label}
          </span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1 nodrag shrink-0">
          {!nodeData.started ? (
            <button
              onClick={() => handleStart(selectedCmd)}
              className="flex items-center gap-1.5 px-2.5 py-1 mr-0.5 rounded-lg bg-[#ff6a3d] hover:bg-[#ff7b52] text-white text-xs font-medium transition-colors"
              title={t('Démarrer {0}', selectedCmd)}
            >
              <Play className="w-3 h-3 fill-current" />
              <span>{canResume ? t('Nouvelle') : t('Démarrer')}</span>
            </button>
          ) : (
            <>
              <button
                onClick={handleTogglePause}
                className={`p-1.5 rounded-lg transition-colors ${
                  nodeData.paused
                    ? 'bg-[#ff6a3d]/20 text-[#ff6a3d]'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
                }`}
                title={nodeData.paused ? t('Reprendre le flux') : t('Mettre en pause')}
              >
                {nodeData.paused ? (
                  <Play className="w-3.5 h-3.5" />
                ) : (
                  <Pause className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                onClick={handleRestart}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70 transition-colors"
                title={t('Arrêter / Changer de modèle IA')}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              {nodeData.teamId && (
                <button
                  type="button"
                  onClick={() => {
                    // Ensure current buffer is recorded before triggering relay
                    if (ptyTurnBufferRef.current.trim().length > 5) {
                      recordAgentReply({
                        nodeId: id,
                        label: nodeData.label || 'Console',
                        commandType: selectedCmd,
                        teamId: nodeData.teamId,
                        text: ptyTurnBufferRef.current,
                        timestamp: new Date().toLocaleTimeString(),
                      });
                    }
                    window.dispatchEvent(
                      new CustomEvent('agent-canvas-relay-from-node', {
                        detail: {
                          teamId: nodeData.teamId,
                          fromNodeId: id,
                        },
                      })
                    );
                  }}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70 transition-colors"
                  title={t('Transmettre la dernière réponse de cette IA à ses coéquipiers dans la Team')}
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          )}

          {/* Contextual AI Help & Commands Button (?) */}
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent('agent-canvas-open-ai-help', {
                  detail: {
                    agent: selectedCmd,
                    consoleId: id,
                    consoleLabel: nodeData.label,
                  },
                })
              )
            }
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70 transition-colors"
            title={t('Aide, commandes et exemples pour {0}', activeOptionMeta.label)}
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => nodeData.onResizeNode?.(id, 'toggle-max')}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70 transition-colors"
            title={t('Agrandir ou remettre à la taille normale')}
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setIsRenaming(true)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70 transition-colors"
            title={t('Renommer la console')}
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => nodeData.onCloseNode?.(id)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
            title={t('Fermer la console')}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {(nodeData.attentionRequired || (usage && usage.messages > 0)) && (
        <div className="nodrag flex items-center justify-between gap-3 px-4 py-1.5 bg-[#191720] border-b border-[#2d2a37]/80 text-[11px]">
          <span className="flex items-center gap-1.5 min-w-0 text-amber-300">
            {nodeData.attentionRequired && (
              <>
                <AlertTriangle className="w-3 h-3 shrink-0" />
                <span className="truncate" title={nodeData.attentionRequired}>
                  {nodeData.attentionRequired}
                </span>
              </>
            )}
          </span>
          {usage && usage.messages > 0 && (
            <span
              className="shrink-0 text-zinc-400 tabular-nums"
              title={t('Lu dans les fichiers de Claude Code : {0} messages, {1} tokens relus depuis le cache', usage.messages, usage.cached.toLocaleString(LANG))}
            >
              {formatTokens(usage.input)} {t('envoyés ·')} {formatTokens(usage.output)} {t('reçus')}
            </span>
          )}
        </div>
      )}

      {/* Console Body: Launcher Selector OR Active xterm.js Terminal */}
      {!nodeData.started ? (
        <div className="nodrag nowheel flex-1 flex flex-col justify-between p-3 bg-[#16141c] overflow-hidden">
          {/* Category Filter Tabs */}
          <div className="flex items-center justify-between gap-1.5 mb-2">
            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors ${
                  filterMode === 'all'
                    ? 'bg-[#ff6a3d]/20 text-[#ff6a3d] border border-[#ff6a3d]/50'
                    : 'bg-[#1c1a22] text-zinc-400 hover:text-zinc-200 border border-[#2d2a37]'
                }`}
              >
                {t('Tous (')}{COMMAND_OPTIONS.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('sub')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors ${
                  filterMode === 'sub'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                    : 'bg-[#1c1a22] text-amber-300/80 hover:text-amber-200 border border-[#2d2a37]'
                }`}
              >
                {t('Avec abonnement')}
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('local')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors ${
                  filterMode === 'local'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                    : 'bg-[#1c1a22] text-emerald-400/80 hover:text-emerald-300 border border-[#2d2a37]'
                }`}
              >
                {t('Gratuit, sur ton PC')}
              </button>
            </div>

            {nodeData.restoredFromDisk && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-zinc-800/80 border border-zinc-700/70 text-[10px] text-zinc-300 shrink-0">
                <ShieldCheck className="w-3 h-3 text-[#ff6a3d]" />
                {t('Prêt')}
              </span>
            )}
          </div>

          {/* Scrollable Grid of AI Agents that expands with the card */}
          <div className="grid grid-cols-2 gap-1.5 overflow-y-auto pr-1 flex-1 min-h-0 content-start">
            {visibleOptions.map((option) => {
              const isSelected = selectedCmd === option.id;
              const pillStyle =
                option.tier === 'local-free'
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : option.tier === 'sub'
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                  : 'bg-zinc-700/30 text-zinc-300 border-zinc-600/40';
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => handleSelectCommand(option.id)}
                  onDoubleClick={() => handleStart(option.id)}
                  className={`flex items-start gap-2 p-2 rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'bg-[#ff6a3d]/12 border-[#ff6a3d] shadow-[0_0_16px_-4px_rgba(255,106,61,0.35)]'
                      : 'bg-[#1c1a22] border-[#2d2a37] hover:border-zinc-600'
                  }`}
                >
                  <div className="mt-0.5 p-1 rounded-lg bg-[#14121a] border border-[#2d2a37] shrink-0">
                    {option.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-semibold text-zinc-100 truncate">
                        {option.label}
                      </span>
                      <span
                        className={`text-[8px] font-semibold px-1 py-0.2 rounded border shrink-0 ${pillStyle}`}
                      >
                        {option.tierLabel}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-[#ff6a3d] truncate">
                      $ {option.subtitle}
                    </div>
                    <div className="text-[9px] text-zinc-400 truncate">
                      {option.badge}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* If Antigravity ('agy') is selected: quick 1-click sub-model picker */}
          {selectedCmd === 'agy' && (
            <div className="flex items-center gap-1 flex-wrap py-1 mt-1">
              <span className="text-[9px] font-semibold uppercase text-amber-300 shrink-0 mr-0.5">
                {t('Modèle Agy :')}
              </span>
              {AGY_MODELS.map((m) => {
                const cmdStr = `agy --model ${m.id}`;
                const active =
                  customCmd.trim() === cmdStr ||
                  (!customCmd.trim() && m.id === 'gemini-4-argon-medium');
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setCustomCmd(cmdStr);
                      nodeData.onUpdateNode?.(id, { customCommand: cmdStr });
                    }}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono shrink-0 border transition-colors ${
                      active
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-semibold'
                        : 'bg-[#14121a] border-[#2d2a37] text-zinc-400 hover:text-zinc-200'
                    }`}
                    title={`${cmdStr} (${m.tag})`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Explicit Cost / Billing Notice Banner + Direct AI Help Button */}
          <div
            className={`mt-1.5 px-2.5 py-1 rounded-lg border text-[10px] flex items-center justify-between gap-2 ${costBannerStyle}`}
          >
            <span className="truncate font-medium">
              {activeOptionMeta.costNotice}
            </span>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent('agent-canvas-open-ai-help', {
                    detail: {
                      agent: selectedCmd,
                      consoleId: id,
                      consoleLabel: nodeData.label,
                    },
                  })
                )
              }
              className="px-2 py-0.5 rounded bg-[#14121a]/80 hover:bg-[#14121a] text-zinc-100 border border-white/15 text-[9px] font-semibold shrink-0 flex items-center gap-1"
            >
              <HelpCircle className="w-2.5 h-2.5 text-[#ff6a3d]" />
              <span>{t('Commandes & Aide')}</span>
            </button>
          </div>

          {/* Optional custom command override + Start button */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#2d2a37]/60 mt-1.5">
            <input
              type="text"
              value={customCmd}
              onChange={(e) => {
                setCustomCmd(e.target.value);
                nodeData.onUpdateNode?.(id, { customCommand: e.target.value });
              }}
              placeholder={t('Commande libre (défaut: {0})', activeOptionMeta.subtitle)}
              className="flex-1 bg-[#14121a] border border-[#2d2a37] focus:border-[#ff6a3d] rounded-lg px-2.5 py-1 text-[11px] font-mono text-zinc-200 placeholder:text-zinc-500 focus:outline-none"
            />
            {canResume && (
              <button
                type="button"
                onClick={() => handleStart(selectedCmd, true)}
                className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#24212c] hover:bg-[#2d2a37] text-zinc-100 border border-[#2d2a37] font-medium text-xs shrink-0"
                title={t('Continuer la dernière conversation de cette IA dans ce projet')}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('Reprendre')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleStart(selectedCmd)}
              className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#ff6a3d] hover:bg-[#ff7b52] text-white font-medium text-xs shadow-[0_0_20px_-3px_rgba(255,106,61,0.55)] transition-all cursor-pointer shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{canResume ? t('Nouvelle conversation') : t('Démarrer')}</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          className="nodrag nowheel flex-1 min-h-0 w-full bg-[#16141c] p-2.5 overflow-hidden relative"
          onClick={() => xtermRef.current?.focus()}
        >
          <div ref={terminalContainerRef} className="w-full h-full min-h-0 overflow-hidden" />
          {nodeData.paused && (
            <div className="absolute inset-0 bg-[#14121a]/70 backdrop-blur-[2px] flex items-center justify-center z-10">
              <div className="px-4 py-2 rounded-xl bg-[#1c1a22] border border-[#ff6a3d]/50 flex items-center gap-2.5 shadow-lg">
                <span className="w-2 h-2 rounded-full bg-[#f97316] animate-pulse" />
                <span className="text-xs font-medium text-zinc-200">
                  {t('Terminal en pause')}
                </span>
                <button
                  onClick={handleTogglePause}
                  className="ml-2 px-2.5 py-1 rounded-lg bg-[#ff6a3d] text-white text-xs font-medium hover:bg-[#ff7b52]"
                >
                  {t('Reprendre')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
