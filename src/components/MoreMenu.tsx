import { t } from '../i18n';
import React, { useEffect, useRef, useState } from 'react';
import { MoreHorizontal, type LucideIcon } from 'lucide-react';

export interface MoreMenuItem {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  detail?: string;
}

/** Top-bar menu for what is not needed all the time (help, sounds, keys…). */
export const MoreMenu: React.FC<{ items: MoreMenuItem[]; title?: string; up?: boolean; compact?: boolean }> = ({
  items,
  title = t('Aide, sons et support'),
  up = false,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as globalThis.Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', close, true);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('pointerdown', close, true);
      window.removeEventListener('keydown', close);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative z-30">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        title={title}
        className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-[#1c1a22]/90 hover:bg-[#24212c] backdrop-blur-xl border border-[#2d2a37] shadow-card text-xs text-zinc-200 cursor-pointer"
      >
        <MoreHorizontal className="w-3.5 h-3.5" />
        {!compact && <span className="font-medium">{t('Plus')}</span>}
      </button>
      {open && (
        <div role="menu" className={`absolute right-0 ${up ? 'bottom-full mb-3' : 'top-full mt-2'} w-56 p-1.5 rounded-2xl bg-[#1c1a22] border border-[#2d2a37] shadow-card`}>
          {items.map(({ label, icon: Icon, onSelect, detail }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onSelect();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-[13px] text-zinc-200 hover:bg-zinc-800"
            >
              <Icon className="w-4 h-4 text-zinc-400" />
              <span className="flex-1">{label}</span>
              {detail && <span className="text-[11px] text-zinc-400">{detail}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
