import { t } from '../i18n';
/** Terminal reading lives in packages/agent-terminal-text (reusable, no dependency). The app adds its French messages. */
import { detectFailure, type CliFailure } from '../../packages/agent-terminal-text/src/index';

export {
  BLOCKING_DIALOG_RE,
  CHROME_LINE_RE,
  MODEL_DOWNLOAD_RE,
  WORKING_RE,
  cleanReplyText,
  countLetters,
  stripAnsi,
  stripEchoedPrompt,
} from '../../packages/agent-terminal-text/src/index';

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const FAILURE_MESSAGES: Record<CliFailure, string> = {
  'no-credits':
    t('Plus de crédits sur le compte de cette IA : recharge-le ou change de mode de connexion (ex. /auth pour Gemini CLI).'),
  auth: t('Connexion refusée : clé API invalide ou session expirée. Reconnecte-toi dans la console.'),
  'rate-limit': t('Quota ou limite de requêtes atteint pour cette IA : attends un peu ou change de compte.'),
  'api-error': t('L\'IA a renvoyé une erreur de son service au lieu d\'une réponse.'),
};

/** Short French explanation when the CLI printed an account/API error instead of an answer, else null. */
export function detectCliFailure(reply: string): string | null {
  const failure = detectFailure(reply);
  return failure ? FAILURE_MESSAGES[failure] : null;
}
