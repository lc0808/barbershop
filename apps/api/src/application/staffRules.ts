import type { StaffRole } from './ports.js';

export const PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

const TEMPORARY_PASSWORD_LENGTH = 16;

/** Senha provisória de 16 caracteres sem ambíguos; `pick(max)` sorteia um índice em [0, max). */
export function temporaryPassword(pick: (max: number) => number): string {
  return Array.from(
    { length: TEMPORARY_PASSWORD_LENGTH },
    () => PASSWORD_ALPHABET[pick(PASSWORD_ALPHABET.length)],
  ).join('');
}

/** Recusa desativar o próprio acesso ou o último admin ativo. */
export function deactivationIssue(
  staff: readonly { id: string; role: StaffRole; active: boolean }[],
  actorId: string,
  targetId: string,
): 'LAST_ADMIN' | null {
  if (actorId === targetId) return 'LAST_ADMIN';
  const target = staff.find((user) => user.id === targetId);
  if (target?.role !== 'admin' || !target.active) return null;
  const otherAdmins = staff.filter((user) => user.role === 'admin' && user.active && user.id !== targetId);
  return otherAdmins.length === 0 ? 'LAST_ADMIN' : null;
}
