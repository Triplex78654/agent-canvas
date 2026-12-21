import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, GitMerge, Trash2, X } from 'lucide-react';
import type { AgentFolder } from '../types';

/** The separate folders of the AIs: read what each one changed, bring it into the project or delete it. */
export const AgentFoldersPanel: React.FC<{ projectPath: string; onMerged: () => void }> = ({ projectPath, onMerged }) => {
  const api = window.agentCanvasAPI;
  const [folders, setFolders] = useState<AgentFolder[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<{ folder: AgentFolder; diff: string; truncated: boolean } | null>(null);

  const refresh = useCallback(async () => {
    const res = await api?.listAgentFolders?.(projectPath);
    if (res?.ok) setFolders(res.items || []);
    else if (res) setMessage(res.error || null);
  }, [api, projectPath]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 10_000);
    return () => clearInterval(timer);
  }, [refresh]);

  const run = async (action: () => Promise<string | null>) => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      setMessage(await action());
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
      refresh();
    }
  };

  const show = (folder: AgentFolder) =>
    run(async () => {
      const res = await api!.diffAgentFolder!(projectPath, folder.branch);
      if (!res.ok) return res.error || 'Lecture impossible.';
      setView({ folder, diff: res.diff || '', truncated: Boolean(res.truncated) });
      return null;
    });

  const merge = (folder: AgentFolder) =>
    run(async () => {
      if (!window.confirm(`Ajouter à ton projet le travail de « ${folder.label} » (${folder.changedFiles} fichier(s)) ?`)) return null;
      const res = await api!.mergeAgentFolder!(projectPath, folder.branch);
      if (!res.ok) return res.error || 'Récupération impossible.';
      onMerged();
      return `✓ Travail de « ${folder.label} » ajouté au projet.`;
    });

  const remove = (folder: AgentFolder) =>
    run(async () => {
      let res = await api!.removeAgentFolder!(projectPath, folder.branch, false);
      if (!res.ok && res.needsForce) {
        if (!window.confirm(`« ${folder.label} » contient du travail non récupéré. Le supprimer définitivement ?`)) return null;
        res = await api!.removeAgentFolder!(projectPath, folder.branch, true);
      }
      return res.ok ? null : res.error || 'Suppression impossible.';
    });

  const button = 'p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800 disabled:opacity-40 transition-colors';
  const host = document.querySelector('#root > div');
  return (
    <div className="px-3 pt-2 space-y-1.5 nodrag">
      {folders.length === 0 && (
        <p className="text-[11px] text-zinc-400 leading-snug">Démarre une IA : son dossier apparaîtra ici.</p>
      )}
      {folders.map((folder) => (
        <div key={folder.branch} className="flex items-center gap-1 p-1.5 pl-2.5 rounded-lg bg-[#14121a] border border-[#24212e] text-[11px]">
          <span className="min-w-0 flex-1 truncate text-zinc-200" title={folder.branch}>
            {folder.label}
          </span>
          <span className="text-zinc-400 shrink-0">
            {folder.changedFiles} fichier{folder.changedFiles > 1 ? 's' : ''}
          </span>
          <button type="button" disabled={busy} className={button} title="Voir ce que cette IA a changé" onClick={() => show(folder)}>
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button type="button" disabled={busy || !folder.changedFiles} className={button} title="Ajouter ce travail à mon projet" onClick={() => merge(folder)}>
            <GitMerge className="w-3.5 h-3.5" />
          </button>
          <button type="button" disabled={busy} className={button} title="Supprimer ce dossier" onClick={() => remove(folder)}>
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
      {message && <p className="text-[11px] text-zinc-200 leading-snug">{message}</p>}

      {view && host &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-6" onClick={() => setView(null)}>
            <div className="w-full max-w-4xl max-h-[85vh] flex flex-col rounded-2xl bg-[#1c1a22] border border-[#2d2a37] overflow-hidden" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between px-4 py-3 border-b border-[#2d2a37]">
                <h3 className="text-sm font-semibold text-zinc-100">Modifications de « {view.folder.label} »</h3>
                <button type="button" className={button} title="Fermer" onClick={() => setView(null)}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <pre className="flex-1 overflow-auto p-4 text-[12px] leading-relaxed font-mono text-zinc-300 select-text">
                {(view.diff || 'Aucune modification.').split('\n').map((line, i) => (
                  <div
                    key={i}
                    className={
                      line.startsWith('diff --git')
                        ? 'mt-3 font-semibold text-white'
                        : line.startsWith('+') && !line.startsWith('+++')
                        ? 'text-[#7ee2a0] bg-[#22c55e]/10'
                        : line.startsWith('-') && !line.startsWith('---')
                        ? 'text-[#ff9c9c] bg-[#ef4444]/10'
                        : undefined
                    }
                  >
                    {line || ' '}
                  </div>
                ))}
                {view.truncated && <p className="mt-3 text-zinc-400">Suite non affichée : les modifications sont trop longues.</p>}
              </pre>
            </div>
          </div>,
          host
        )}
    </div>
  );
};
