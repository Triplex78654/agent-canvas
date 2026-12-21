import { t } from '../i18n';
import React, { useState } from 'react';
import { FolderGit2, GraduationCap, HelpCircle, LayoutGrid, Play, Users, X, type LucideIcon } from 'lucide-react';

interface InteractiveTutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAiHelp: () => void;
  onOpenSupport: () => void;
  onSpawnFreeSquad: () => void;
  onStartAllConsoles: () => void;
  onFitCanvas: () => void;
}

export const TUTORIAL_SEEN_KEY = 'agent-canvas:tutorial-seen:v1';

interface Step {
  icon: LucideIcon;
  title: string;
  lines: string[];
  action?: { label: string; run: () => void };
}

export const InteractiveTutorialModal: React.FC<InteractiveTutorialModalProps> = ({
  isOpen,
  onClose,
  onOpenAiHelp,
  onOpenSupport,
  onSpawnFreeSquad,
  onStartAllConsoles,
  onFitCanvas,
}) => {
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  if (!isOpen) return null;

  const finish = () => {
    localStorage.setItem(TUTORIAL_SEEN_KEY, '1');
    onClose();
  };
  const go = (index: number) => {
    setStep(index);
    setDone(false);
  };

  const steps: Step[] = [
    {
      icon: LayoutGrid,
      title: t('Plusieurs IA sur un seul tableau'),
      lines: [
        t('Chaque fenêtre est un vrai terminal avec une IA dedans : Claude Code, Codex, Ollama… Tu les déplaces, tu les agrandis, et tout est sauvegardé.'),
        t('L\'application utilise les abonnements que tu as déjà. Sans abonnement, Ollama fait tourner une IA gratuite sur ton PC.'),
      ],
      action: { label: t('Ajouter 4 consoles gratuites'), run: onSpawnFreeSquad },
    },
    {
      icon: Play,
      title: t('Démarrer une IA'),
      lines: [
        t('Choisis l\'IA dans la console, puis clique sur « Démarrer ». Au premier lancement, elle te demande de te connecter.'),
        t('Après un redémarrage de l\'application, « Reprendre » retrouve la conversation là où tu l\'avais laissée (Claude Code, Codex et OpenCode).'),
      ],
      action: { label: t('Démarrer toutes les consoles'), run: onStartAllConsoles },
    },
    {
      icon: FolderGit2,
      title: t('Ouvrir ton projet'),
      lines: [
        t('Le bouton « Projet », en bas, choisit le dossier sur lequel les IA travaillent.'),
        t('Avec « Un dossier par IA », chacune travaille sur sa propre copie. Tu regardes ce qu\'elle a changé, puis tu gardes ou tu jettes.'),
      ],
    },
    {
      icon: Users,
      title: t('Faire travailler une équipe'),
      lines: [
        t('Sélectionne des consoles et clique sur « Grouper ». Tu écris une seule mission, et l\'équipe s\'organise.'),
        t('Match : elles font toutes la même tâche et tu gardes la meilleure. Relecture : une IA code, une autre vérifie et demande des corrections.'),
      ],
    },
    {
      icon: HelpCircle,
      title: t('Si tu bloques'),
      lines: [
        t('Le « ? » en haut de chaque console explique cette IA et ses commandes.'),
        t('Le menu « Plus », en haut à droite, contient ce tutoriel, l\'aide et le support.'),
      ],
      action: {
        label: t('Ouvrir l\'aide des IA'),
        run: () => {
          finish();
          onOpenAiHelp();
        },
      },
    },
  ];
  const current = steps[step];
  const last = step === steps.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="animate-node-appear w-full max-w-xl rounded-2xl bg-[#1c1a22] border border-[#2d2a37] shadow-card">
        <header className="flex items-center justify-between px-5 py-4 border-b border-[#2d2a37]">
          <span className="flex items-center gap-2 text-[13px] text-zinc-300">
            <GraduationCap className="w-4 h-4" /> {t('Tutoriel, étape')} {step + 1} {t('sur')} {steps.length}
          </span>
          <button type="button" title={t('Fermer le tutoriel')} onClick={finish} className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-6 space-y-4 min-h-[250px]">
          <current.icon className="w-6 h-6 text-zinc-100" />
          <h2 className="text-xl font-semibold text-zinc-100">{current.title}</h2>
          {current.lines.map((line) => (
            <p key={line} className="text-[14px] leading-relaxed text-zinc-300">
              {line}
            </p>
          ))}
          <div className="flex items-center gap-4">
            {current.action && (
              <button
                type="button"
                disabled={done}
                onClick={() => {
                  current.action!.run();
                  setDone(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#24212c] hover:bg-[#2d2a37] border border-[#2d2a37] text-[13px] text-zinc-100 disabled:opacity-50"
              >
                {done ? t('Fait') : current.action.label}
              </button>
            )}
            {last && (
              <button
                type="button"
                onClick={() => {
                  finish();
                  onOpenSupport();
                }}
                className="text-[13px] text-zinc-300 underline underline-offset-2"
              >
                {t('Signaler un problème')}
              </button>
            )}
          </div>
        </div>

        <footer className="flex items-center justify-between px-5 py-4 border-t border-[#2d2a37]">
          <button type="button" disabled={step === 0} onClick={() => go(step - 1)} className="px-3 py-2 rounded-xl text-[13px] text-zinc-300 hover:text-white disabled:opacity-40">
            {t('Précédent')}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!last) return go(step + 1);
              onFitCanvas();
              finish();
            }}
            className="px-4 py-2 rounded-xl bg-[#ff6a3d] text-white text-[13px] font-medium"
          >
            {last ? t('Terminer') : t('Suivant')}
          </button>
        </footer>
      </div>
    </div>
  );
};
