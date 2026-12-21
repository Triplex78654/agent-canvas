import { t } from '../i18n';
import React from 'react';

/** Added lines in green, removed lines in red. */
export const DiffView: React.FC<{ diff: string; truncated?: boolean }> = ({ diff, truncated }) => (
  <pre className="h-full overflow-auto p-4 text-[12px] leading-relaxed font-mono text-zinc-300 select-text">
    {(diff || t('Aucune modification.')).split('\n').map((line, i) => (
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
    {truncated && <p className="mt-3 text-zinc-400">{t('Suite non affichée : les modifications sont trop longues.')}</p>}
  </pre>
);
