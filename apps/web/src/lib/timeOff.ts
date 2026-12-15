import type { StaffUserView } from '@barbershop/contracts';
import { localDateOf } from '@barbershop/core';
import { UI_MESSAGES } from '../app/messages';
import { addDays, formatDayMonth, formatTime, weekdayShort } from './time';

/** "Qui, 24/12" de uma data local. */
export function shortDay(date: string): string {
  return `${weekdayShort(date)}, ${formatDayMonth(date)}`;
}

/** Diz se o instante cai na meia-noite local. */
function isMidnight(instant: number, timeZone: string): boolean {
  return formatTime(instant, timeZone) === '00:00';
}

/**
 * Período de um bloqueio em texto: "Qui, 24/12 a sex, 25/12 · dia todo" para dias inteiros e
 * "Qua, 16/12 · 14:00–16:00" para um trecho de horas.
 */
export function describeTimeOff(range: { startsAt: string; endsAt: string }, timeZone: string): string {
  const start = Date.parse(range.startsAt);
  const end = Date.parse(range.endsAt);
  const firstDay = localDateOf(start, timeZone);
  if (isMidnight(start, timeZone) && isMidnight(end, timeZone)) {
    const lastDay = addDays(localDateOf(end, timeZone), -1);
    const days =
      lastDay === firstDay
        ? shortDay(firstDay)
        : `${shortDay(firstDay)} a ${shortDay(lastDay).toLowerCase()}`;
    return `${days} · ${UI_MESSAGES.ADMIN.TIME_OFF_PAGE.ALL_DAY}`;
  }
  const lastDay = localDateOf(end, timeZone);
  const endText =
    lastDay === firstDay
      ? formatTime(end, timeZone)
      : `${shortDay(lastDay).toLowerCase()} ${formatTime(end, timeZone)}`;
  return `${shortDay(firstDay)} · ${formatTime(start, timeZone)}–${endText}`;
}

/** Admin exclui qualquer bloqueio; profissional só os próprios (nunca o da barbearia). */
export function canDeleteTimeOff(user: StaffUserView, professionalId: string | null): boolean {
  return user.role === 'admin' || (professionalId !== null && professionalId === user.professionalId);
}
