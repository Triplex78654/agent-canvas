import { t } from '../i18n';
import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, LifeBuoy, X } from 'lucide-react';
import { buildIssueUrl } from '../config';

interface SupportModalProps {
  isOpen: boolean;
  prefillSubject?: string;
  activeAgentsSummary: string;
  onClose: () => void;
  onOpenAiHelp: () => void;
}

const CATEGORIES = [
  {
    id: 'ai-error',
    label: t('Une IA ne répond pas ou affiche une erreur'),
    tip: t('Regarde le dernier message de la console : la plupart du temps, il faut se connecter à l\'IA ou l\'installer. Le bouton « ? » de la console explique comment.'),
  },
  {
    id: 'how-to',
    label: t('Je ne sais pas comment faire quelque chose'),
    tip: t('Ouvre « Plus », puis « Tutoriel » : il montre les bases en cinq étapes.'),
  },
  {
    id: 'display-bug',
    label: t('Un problème d’affichage'),
    tip: t('Le carré en bas à droite, à côté de la mini-carte, recentre toutes les fenêtres.'),
  },
  { id: 'other', label: t('Autre chose, ou une idée'), tip: '' },
];

/** Prepares a public GitHub issue. Nothing is sent by the app itself. */
export const SupportModal: React.FC<SupportModalProps> = ({ isOpen, prefillSubject, activeAgentsSummary, onClose, onOpenAiHelp }) => {
  const [category, setCategory] = useState(CATEGORIES[0].id);
  const [message, setMessage] = useState('');
  const [withDiagnostics, setWithDiagnostics] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setCopied(false);
    if (prefillSubject) {
      setMessage((prev) => prev || `${prefillSubject} : `);
      setCategory('ai-error');
    }
  }, [isOpen, prefillSubject]);

  if (!isOpen) return null;
  const selected = CATEGORIES.find((c) => c.id === category) || CATEGORIES[0];

  const buildReport = () =>
    [
      message.trim(),
      ...(withDiagnostics
        ? ['', '---', t('Consoles : {0}', activeAgentsSummary), t('Système : {0}', navigator.userAgent.slice(0, 120))]
        : []),
    ].join('\n');

  const copy = async () => {
    await navigator.clipboard.writeText(`${selected.label}\n\n${buildReport()}`);
    setCopied(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          window.open(buildIssueUrl(selected.label, buildReport()), '_blank');
        }}
        className="animate-node-appear w-full max-w-xl rounded-2xl bg-[#1c1a22] border border-[#2d2a37] shadow-card flex flex-col max-h-[92vh]"
      >
        <header className="flex items-center justify-between px-5 py-4 border-b border-[#2d2a37]">
          <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
            <LifeBuoy className="w-4 h-4" /> {t('Signaler un problème')}
          </h2>
          <button type="button" title={t('Fermer le support')} onClick={onClose} className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="space-y-1.5">
            {CATEGORIES.map((c) => (
              <label key={c.id} className="flex items-center gap-2.5 text-[13px] text-zinc-200 cursor-pointer">
                <input type="radio" name="category" checked={c.id === category} onChange={() => setCategory(c.id)} className="accent-[#ff6a3d]" />
                {c.label}
              </label>
            ))}
          </div>
          {selected.tip && (
            <p className="text-[13px] leading-relaxed text-zinc-400">
              {selected.tip}{' '}
              {category === 'ai-error' && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAiHelp();
                  }}
                  className="text-zinc-100 underline underline-offset-2"
                >
                  {t('Ouvrir l\'aide des IA')}
                </button>
              )}
            </p>
          )}
          <textarea
            rows={5}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            aria-label={t('Description du problème')}
            placeholder={t('Ce que tu as fait, ce qui s\'est passé, le message d\'erreur…')}
            className="w-full px-3 py-2 rounded-xl bg-[#14121a] border border-[#2d2a37] text-[13px] text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-[#ff6a3d] resize-none"
          />
          <label className="flex items-center gap-2 text-[13px] text-zinc-300 cursor-pointer">
            <input type="checkbox" checked={withDiagnostics} onChange={(e) => setWithDiagnostics(e.target.checked)} className="accent-[#ff6a3d]" />
            {t('Joindre le nom des consoles ouvertes et la version du système')}
          </label>
          <p className="text-[12px] text-zinc-400">
            {t('Le ticket s\'ouvre sur GitHub et il est public : relis-le avant de l\'envoyer, et n\'y mets jamais de mot de passe ni de clé.')}
          </p>
        </div>

        <footer className="flex items-center justify-end gap-2 px-5 py-4 border-t border-[#2d2a37]">
          <button type="button" onClick={copy} className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#14121a] border border-[#2d2a37] text-zinc-200 text-[13px]">
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? t('Copié') : t('Copier')}
          </button>
          <button
            type="submit"
            disabled={!message.trim()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#ff6a3d] disabled:opacity-40 text-white text-[13px] font-medium"
          >
            <ExternalLink className="w-3.5 h-3.5" /> {t('Ouvrir le ticket sur GitHub')}
          </button>
        </footer>
      </form>
    </div>
  );
};
