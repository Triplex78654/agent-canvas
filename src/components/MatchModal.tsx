import { s, t, tError } from '../i18n';
import React, { useCallback, useEffect, useState } from 'react';
import { Trophy, X } from 'lucide-react';
import type { AgentFolder } from '../types';
import { getLatestAgentReply } from '../services/teamCollabBus';
import { DiffView } from './DiffView';

export interface MatchContender {
  consoleId: string;
  label: string;
  commandType: string;
}

interface MatchModalProps {
  mission: string;
  contenders: MatchContender[];
  /** Empty when no project is open: only the answers are compared. */
  projectPath?: string;
  /** Stops the consoles, so their folders can be merged and deleted. */
  onStopConsoles: (ids: string[]) => Promise<void>;
  onClose: () => void;
}

interface Entry extends MatchContender {
  reply: string;
  folder?: AgentFolder;
  diff?: string;
  truncated?: boolean;
}

/** Side by side: what each AI answered and changed for the same mission. The user keeps one. */
export const MatchModal: React.FC<MatchModalProps> = ({ mission, contenders, projectPath, onStopConsoles, onClose }) => {
  const api = window.agentCanvasAPI;
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [kept, setKept] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = projectPath ? await api?.listAgentFolders?.(projectPath) : undefined;
    if (res && !res.ok) setMessage(tError(res.error) || null);
    setEntries(
      await Promise.all(
        contenders.map(async (c) => {
          const folder = res?.items?.find((f) => f.consoleId === c.consoleId);
          const diff = folder && projectPath ? await api!.diffAgentFolder!(projectPath, folder.branch) : undefined;
          return { ...c, reply: getLatestAgentReply(c.consoleId)?.text || '', folder, diff: diff?.diff, truncated: diff?.truncated };
        })
      )
    );
  }, [api, contenders, projectPath]);

  useEffect(() => {
    void load();
    // The list is read once: it must not move while the user compares.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const keep = async (winner: Entry) => {
    if (!projectPath || !winner.folder || !entries || busy) return;
    const losers = entries.filter((e) => e !== winner && e.folder);
    const question = t('Garder la version de « {0} » ?\n\nElle sera ajoutée à ton projet. {1}les consoles du match seront arrêtées.', winner.label, losers.length ? t('Le travail de {0} sera supprimé, ', losers.map((l) => `« ${l.label} »`).join(' + ')) : '');
    if (!window.confirm(question)) return;
    setBusy(true);
    setMessage(null);
    try {
      await onStopConsoles(contenders.map((c) => c.consoleId));
      const merged = await api!.mergeAgentFolder!(projectPath, winner.folder.branch);
      // Nothing is deleted unless the winner is safely in the project.
      if (!merged.ok) return setMessage(tError(merged.error) || t('Récupération impossible.'));
      setKept(winner.consoleId);
      const left: string[] = [];
      for (const e of [winner, ...losers]) {
        if (!(await api!.removeAgentFolder!(projectPath, e.folder!.branch, true)).ok) left.push(e.label);
      }
      setMessage(
        t('La version de « {0} » est dans ton projet.{1}', winner.label, left.length ? t(' Dossier pas encore supprimé : {0} (panneau Projet).', left.join(', ')) : '')
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-6" onClick={onClose}>
      <div
        className="w-full max-w-[1400px] h-[86vh] flex flex-col rounded-2xl bg-[#1c1a22] border border-[#2d2a37] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#2d2a37]">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-zinc-100">{t('Quelle version gardes-tu ?')}</h2>
            <p className="text-[13px] text-zinc-400 truncate" title={mission}>
              {mission}
            </p>
          </div>
          <button type="button" title={t('Fermer la comparaison')} onClick={onClose} className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800">
            <X className="w-4 h-4" />
          </button>
        </header>
        {message && <p className="px-5 py-2.5 text-[13px] text-zinc-100 border-b border-[#2d2a37]">{message}</p>}
        {!entries ? (
          <p className="p-5 text-[13px] text-zinc-400">{t('Lecture des modifications…')}</p>
        ) : (
          <div className="flex-1 min-h-0 grid auto-cols-[minmax(340px,1fr)] grid-flow-col overflow-x-auto divide-x divide-[#2d2a37]">
            {entries.map((e) => (
              <section key={e.consoleId} className="flex flex-col min-h-0">
                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-zinc-100 truncate">{e.label}</h3>
                    <p className="text-[12px] text-zinc-400">
                      {e.folder ? t('{0} fichier{1} modifié{2}', e.folder.changedFiles, s(e.folder.changedFiles), s(e.folder.changedFiles)) : t('Réponse seulement')}
                    </p>
                  </div>
                  {kept === e.consoleId ? (
                    <span className="flex items-center gap-1.5 text-[13px] text-zinc-100">
                      <Trophy className="w-4 h-4" /> {t('Gardée')}
                    </span>
                  ) : (
                    e.folder &&
                    !kept && (
                      <button
                        type="button"
                        disabled={busy || !e.folder.changedFiles}
                        onClick={() => keep(e)}
                        className="px-3 py-1.5 rounded-xl bg-[#ff6a3d] text-white text-[13px] font-medium disabled:opacity-40 shrink-0"
                      >
                        {t('Garder')}
                      </button>
                    )
                  )}
                </div>
                <p className="px-4 pb-3 max-h-40 overflow-y-auto text-[13px] leading-relaxed text-zinc-300 select-text">
                  {e.reply || t('Pas encore de réponse de cette IA.')}
                </p>
                {e.diff !== undefined && (
                  <div className="flex-1 min-h-0 border-t border-[#2d2a37]">
                    <DiffView diff={e.diff} truncated={e.truncated} />
                  </div>
                )}
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
