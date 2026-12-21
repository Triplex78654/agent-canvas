import { t, tError } from '../i18n';
import type { AppUpdateState } from '../types';

/** Text of the top-bar update button for each auto-update state. Pure (tested). */
export function updateButtonLabel(update: AppUpdateState | null, version: string): string {
  if (!update) return t('Mises à jour');
  switch (update.state) {
    case 'checking':
      return t('Recherche…');
    case 'up-to-date':
      return t('À jour ✓{0}', version ? ` (v${version})` : '');
    case 'downloading':
      return t('Téléchargement {0} %', update.percent ?? 0);
    case 'ready':
      return t('v{0} prête · Redémarrer', update.version || '');
    case 'unavailable':
      return update.message ? t('Mises à jour') : t('Mode développement');
    default:
      return t('Erreur de mise à jour');
  }
}

/** Tooltip of the update button. */
export function updateButtonTitle(update: AppUpdateState | null, version: string): string {
  if (update?.message) return tError(update.message)!;
  if (update?.state === 'ready') return t('Redémarrer Agent Canvas pour installer la nouvelle version');
  return t('Version installée : {0} · cliquer pour rechercher une mise à jour', version || '?');
}
