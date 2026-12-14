import { UI_MESSAGES } from '../app/messages';

/** Mensagem em português para um código de erro da API; códigos desconhecidos viram a mensagem genérica. */
export function errorMessage(code: string): string {
  const messages: Record<string, string> = UI_MESSAGES.ERRORS;
  return messages[code] ?? UI_MESSAGES.ERRORS.INTERNAL;
}
