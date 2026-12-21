import { t } from '../i18n';
import React, { useState } from 'react';
import { Palette } from 'lucide-react';
import { AppTheme, applyTheme, loadTheme, nextTheme } from '../lib/theme';

const LABELS: Record<AppTheme, string> = { glass: t('Verre'), desktop: t('Transparent'), classic: t('Classique') };

/** Top-bar button: glass → see-through glass (Windows 11, macOS) → classic. */
export const ThemeToggle: React.FC = () => {
  const [theme, setTheme] = useState<AppTheme>(loadTheme);
  const desktopGlass = window.agentCanvasAPI?.desktopGlass;
  const next = nextTheme(theme, Boolean(desktopGlass?.supported));

  const change = async () => {
    applyTheme(next);
    setTheme(next);
    await window.agentCanvasAPI?.setDesktopGlass?.(next === 'desktop');
    // The system only blurs behind a window that was opened for it.
    if (next === 'desktop' && !desktopGlass?.active) {
      const restart = window.confirm(
        t('Le verre transparent s\'active au redémarrage de l\'app. Redémarrer maintenant ? Les IA en cours seront arrêtées.')
      );
      if (restart) await window.agentCanvasAPI?.relaunchApp?.();
    }
  };

  return (
    <button
      type="button"
      onClick={change}
      className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-[#1c1a22]/90 hover:bg-[#24212c] backdrop-blur-xl border border-[#2d2a37] shadow-card text-xs text-zinc-200 transition-colors cursor-pointer"
      title={t('Thème : {0}. Clique pour passer à « {1} ».', LABELS[theme], LABELS[next])}
    >
      <Palette className="w-3.5 h-3.5 text-[#ff6a3d]" />
      <span className="font-medium">{LABELS[theme]}</span>
    </button>
  );
};
