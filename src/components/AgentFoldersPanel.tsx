import { s, t, tError } from '../i18n';
import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, GitMerge, Trash2, X } from 'lucide-react';
import type { AgentFolder } from '../types';
import { DiffView } from './DiffView';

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
    else if (res) setMessage(tError(res.error) || null);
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
      if (!res.ok) return tError(res.error) || t('Lecture impossible.');
      setView({ folder, diff: res.diff || '', truncated: Boolean(res.truncated) });
      return null;
    });

  const merge = (folder: AgentFolder) =>
    run(async () => {
      if (!window.confirm(t('Ajouter à ton projet le travail de « {0} » ({1} fichier(s)) ?', folder.label, folder.changedFiles))) return null;
      const res = await api!.mergeAgentFolder!(projectPath, folder.branch);
      if (!res.ok) return tError(res.error) || t('Récupération impossible.');
      onMerged();
      return t('✓ Travail de « {0} » ajouté au projet.', folder.label);
    });

  const remove = (folder: AgentFolder) =>
    run(async () => {
      let res = await api!.removeAgentFolder!(projectPath, folder.branch, false);
      if (!res.ok && res.needsForce) {
        if (!window.confirm(t('« {0} » contient du travail non récupéré. Le supprimer définitivement ?', folder.label))) return null;
        res = await api!.removeAgentFolder!(projectPath, folder.branch, true);
      }
      return res.ok ? null : tError(res.error) || t('Suppression impossible.');
    });

  const button = 'p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800 disabled:opacity-40 transition-colors';
  const host = document.querySelector('#root > div');
  return (
    <div className="px-3 pt-2 space-y-1.5 nodrag">
      {folders.length === 0 && (
        <p className="text-[11px] text-zinc-400 leading-snug">{t('Démarre une IA : son dossier apparaîtra ici.')}</p>
      )}
      {folders.map((folder) => (
        <div key={folder.branch} className="flex items-center gap-1 p-1.5 pl-2.5 rounded-lg bg-[#14121a] border border-[#24212e] text-[11px]">
          <span className="min-w-0 flex-1 truncate text-zinc-200" title={folder.branch}>
            {folder.label}
          </span>
          <span className="text-zinc-400 shrink-0">
            {folder.changedFiles} {t('fichier')}{s(folder.changedFiles)}
          </span>
          <button type="button" disabled={busy} className={button} title={t('Voir ce que cette IA a changé')} onClick={() => show(folder)}>
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button type="button" disabled={busy || !folder.changedFiles} className={button} title={t('Ajouter ce travail à mon projet')} onClick={() => merge(folder)}>
            <GitMerge className="w-3.5 h-3.5" />
          </button>
          <button type="button" disabled={busy} className={button} title={t('Supprimer ce dossier')} onClick={() => remove(folder)}>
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
                <h3 className="text-sm font-semibold text-zinc-100">{t('Modifications de «')} {view.folder.label} »</h3>
                <button type="button" className={button} title={t('Fermer')} onClick={() => setView(null)}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-hidden flex">
                <DiffView diff={view.diff} truncated={view.truncated} />
              </div>
            </div>
          </div>,
          host
        )}
    </div>
  );
};
