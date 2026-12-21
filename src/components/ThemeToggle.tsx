import React, { useState } from 'react';
import { Palette } from 'lucide-react';
import { AppTheme, applyTheme, loadTheme } from '../lib/theme';

/** Top-bar button switching between the glass and the classic theme. */
export const ThemeToggle: React.FC = () => {
  const [theme, setTheme] = useState<AppTheme>(loadTheme);
  const next: AppTheme = theme === 'glass' ? 'classic' : 'glass';
  return (
    <button
      type="button"
      onClick={() => {
        applyTheme(next);
        setTheme(next);
      }}
      className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-[#1c1a22]/90 hover:bg-[#24212c] backdrop-blur-xl border border-[#2d2a37] shadow-card text-xs text-zinc-200 transition-colors cursor-pointer"
      title={theme === 'glass' ? 'Passer au thème classique' : 'Passer au thème verre'}
    >
      <Palette className="w-3.5 h-3.5 text-[#ff6a3d]" />
      <span className="font-medium">{theme === 'glass' ? 'Verre' : 'Classique'}</span>
    </button>
  );
};
