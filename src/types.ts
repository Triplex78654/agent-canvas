export type AgentCommandType =
  | 'agy'
  | 'claude'
  | 'codex'
  | 'gemini'
  | 'qwen'
  | 'ollama'
  | 'kimi'
  | 'deepseek'
  | 'aider'
  | 'opencode'
  | 'shell';

export type AgentStatus = 'idle' | 'running' | 'waiting' | 'error';

export interface ConsoleNodeData extends Record<string, unknown> {
  label: string;
  commandType: AgentCommandType;
  customCommand?: string;
  status: AgentStatus;
  started: boolean;
  paused: boolean;
  teamId?: string;
  restoredFromDisk?: boolean;
  pendingPrompt?: string;
  /** Something was asked to this AI: its conversation can be resumed. */
  hasConversation?: boolean;
  /** Claude Code conversation, and the folder it belongs to. */
  sessionId?: string;
  sessionKey?: string;
  /** Console whose separate folder is used (an AI that reviews or continues another one's work). */
  folderOwner?: FolderOwner;
  /** Message affiché quand la CLI attend une réponse de l'utilisateur (confiance du dossier, connexion…). */
  attentionRequired?: string;
  /** Dossier de travail (projet) dans lequel la console est lancée. */
  projectCwd?: string;
  /** Each AI works in its own copy of the project (git worktree). */
  separateFolders?: boolean;
  onUpdateNode?: (id: string, patch: Partial<ConsoleNodeData>) => void;
  onResizeNode?: (
    id: string,
    action: 'shrink' | 'expand' | 'toggle-max' | { width: number; height: number; x?: number; y?: number }
  ) => void;
  onCloseNode?: (id: string) => void;
}

export interface TeamMemberSummary {
  id: string;
  label: string;
  commandType: AgentCommandType;
  status: AgentStatus;
  started: boolean;
  paused: boolean;
}

export interface TeamNodeData extends Record<string, unknown> {
  label: string;
  teamNumber: number;
  memberCount: number;
  runningCount: number;
  pulsing?: boolean;
  onRenameTeam?: (teamId: string, newLabel: string) => void;
  onUngroupTeam?: (teamId: string) => void;
  onStartTeam?: (teamId: string) => void;
  onStopTeam?: (teamId: string) => void;
  onCloseTeam?: (teamId: string) => void;
  onAutoGridTeam?: (teamId: string) => void;
  onScaleTeam?: (
    teamId: string,
    mode:
      | 'shrink'
      | 'expand'
      | 'toggle-max'
      | { width: number; height: number; x?: number; y?: number }
  ) => void;
}

export type TeamCollabMode = 'split' | 'relay' | 'match' | 'review' | 'debate' | 'parallel';

/** Older saves call the review mode "gate". */
export const readCollabMode = (saved: unknown): TeamCollabMode =>
  saved === 'gate' ? 'review' : ['split', 'relay', 'match', 'review', 'debate', 'parallel'].includes(saved as string) ? (saved as TeamCollabMode) : 'split';

export interface FolderOwner {
  id: string;
  commandType: AgentCommandType;
  label: string;
}

/** Tokens written by Claude Code in the file of a conversation. */
export interface ClaudeUsage {
  messages: number;
  input: number;
  output: number;
  cached: number;
}

export interface OrchestratorNodeData extends Record<string, unknown> {
  label: string;
  teamId: string;
  teamLabel: string;
  members: TeamMemberSummary[];
  collabMode?: TeamCollabMode;
  lastBroadcastPrompt?: string;
  lastBroadcastAt?: string;
  /** Outcome of the last mission ("Validé par…"). */
  lastResult?: string;
  onCompareMatch?: (teamId: string) => void;
  /** Example mission shown in the mission box (starter team). Not saved. */
  suggestedPrompt?: string;
  onBroadcastToTeam?: (
    teamId: string,
    prompt: string,
    autoStartIdle: boolean,
    mode?: TeamCollabMode
  ) => void;
  onChangeCollabMode?: (teamId: string, mode: TeamCollabMode) => void;
  onTriggerTeamRelay?: (teamId: string, fromNodeId?: string) => void;
  onSynthesizeTeamWork?: (teamId: string) => void;
  onGenerateSummaryNote?: (teamId: string) => void;
  onStartTeam?: (teamId: string) => void;
  onStopTeam?: (teamId: string) => void;
  onCloseTeam?: (teamId: string) => void;
}

export interface AnimatedCableEdgeData extends Record<string, unknown> {
  active?: boolean;
  pulsing?: boolean;
  runningCount?: number;
}

export interface PersistedNodeRecord {
  id: string;
  type:
    | 'consoleNode'
    | 'teamNode'
    | 'orchestratorNode'
    | 'summaryNoteNode'
    | 'workspaceNode'
    | 'triggerNode';
  position: { x: number; y: number };
  width?: number;
  height?: number;
  parentId?: string;
  label: string;
  commandType?: AgentCommandType;
  customCommand?: string;
  teamNumber?: number;
  teamId?: string;
  hasConversation?: boolean;
  sessionId?: string;
  sessionKey?: string;
  // Specific data fields
  summaryContent?: string;
  projectPath?: string;
  separateFolders?: boolean;
  branchName?: string;
  intervalMinutes?: number;
  triggerActive?: boolean;
  triggerPrompt?: string;
  collabMode?: TeamCollabMode;
}

export interface PersistedEdgeRecord {
  id: string;
  source: string;
  target: string;
  type?: string;
}

export interface CanvasPreset {
  id: string;
  name: string;
  description: string;
  builtIn?: boolean;
  createdAt: string;
  nodes: PersistedNodeRecord[];
  edges: PersistedEdgeRecord[];
}

export interface SharedMemoryItem {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
}

export interface PersistedCanvasState {
  version: number;
  updatedAt: string;
  viewport?: { x: number; y: number; zoom: number };
  nodes: PersistedNodeRecord[];
  edges?: PersistedEdgeRecord[];
  presets?: CanvasPreset[];
  memoryNotes?: string;
}

export interface CommandTargetOption {
  id: string;
  kind: 'all' | 'team' | 'console';
  handle: string;
  label: string;
  subtitle: string;
  status?: AgentStatus;
}

export interface StorageLoadResult {
  exists: boolean;
  filePath: string;
  state: PersistedCanvasState | null;
  error?: string;
}

export interface StorageSaveResult {
  ok: boolean;
  filePath: string;
  error?: string;
}

export interface AppUpdateState {
  state: 'checking' | 'up-to-date' | 'downloading' | 'ready' | 'error' | 'unavailable';
  version?: string;
  percent?: number;
  message?: string;
}

export interface DetectedCli {
  id: string;
  binary: string;
  title: string;
  installHint: string | null;
  /** Installed automatically by the console when missing (Ollama, DeepSeek via Ollama). */
  autoInstall?: boolean;
  installed: boolean;
  path: string | null;
}

export interface GitStatusResult {
  ok: boolean;
  error?: string;
  branchName?: string;
  lastCommitMessage?: string;
  modifiedFiles?: Array<{ name: string; status: 'modified' | 'added' | 'deleted' }>;
  totalModified?: number;
}

export interface AgentFolder {
  branch: string;
  consoleId: string;
  label: string;
  changedFiles: number;
}

export interface AgentCanvasBridge {
  platform: string;
  desktopGlass?: { supported: boolean; active: boolean };
  setDesktopGlass?: (enabled: boolean) => Promise<boolean>;
  getClaudeUsage?: (sessionId: string) => Promise<ClaudeUsage | null>;
  notify?: (title: string, body: string) => Promise<boolean>;
  relaunchApp?: () => Promise<boolean>;
  listAgentFolders?: (projectPath: string) => Promise<{ ok: boolean; error?: string; items?: AgentFolder[] }>;
  diffAgentFolder?: (projectPath: string, branch: string) => Promise<{ ok: boolean; error?: string; diff?: string; truncated?: boolean }>;
  mergeAgentFolder?: (projectPath: string, branch: string) => Promise<{ ok: boolean; error?: string }>;
  removeAgentFolder?: (projectPath: string, branch: string, force: boolean) => Promise<{ ok: boolean; error?: string; needsForce?: boolean }>;
  spawnPty: (
    id: string,
    options: {
      commandType: AgentCommandType;
      customCommand?: string;
      cols?: number;
      rows?: number;
      cwd?: string;
      separateFolder?: boolean;
      folder?: FolderOwner;
      sessionId?: string;
      resume?: boolean;
      /** Language of what the engine prints in the console. */
      lang?: 'fr' | 'en';
      replayHistory?: boolean;
    }
  ) => Promise<{ ok: boolean; mode?: string; shell?: string; reused?: boolean; error?: string }>;
  writePty: (id: string, data: string) => void;
  resizePty: (id: string, cols: number, rows: number) => void;
  pausePty: (id: string, paused: boolean) => Promise<boolean>;
  killPty: (id: string) => Promise<{ ok: boolean }>;
  /** atShellPrompt: an AI console whose CLI exited (or is not installed) and is back on the bare system shell. */
  /** installing: the console is installing a missing CLI (Ollama) and must not receive a mission yet. */
  getPtyState?: (
    id: string
  ) => Promise<{ exists: boolean; atShellPrompt: boolean; installing?: boolean; status?: AgentStatus; mode?: string }>;

  loadCanvasState: () => Promise<StorageLoadResult>;
  saveCanvasState: (state: PersistedCanvasState) => Promise<StorageSaveResult>;
  getStoragePath: () => Promise<string>;
  getGitStatus?: (projectPath: string) => Promise<GitStatusResult>;
  pickFolder?: () => Promise<string | null>;
  detectClis?: () => Promise<DetectedCli[]>;
  getAppInfo?: () => Promise<{ version: string; packaged: boolean; platform: string } | null>;
  installUpdate?: () => Promise<boolean>;
  checkUpdate?: () => Promise<AppUpdateState>;
  onAppUpdate?: (cb: (payload: AppUpdateState) => void) => () => void;

  onPtyData: (cb: (payload: { id: string; data: string; replay?: boolean }) => void) => () => void;
  onPtyStatus: (cb: (payload: { id: string; status: AgentStatus }) => void) => () => void;
  onPtyPrompt: (cb: (payload: { id: string }) => void) => () => void;
  onPtyExit: (cb: (payload: { id: string; exitCode?: number; signal?: number }) => void) => () => void;
}

declare global {
  interface Window {
    agentCanvasAPI?: AgentCanvasBridge;
  }
}
