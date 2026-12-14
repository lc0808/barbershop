import { localDateOf } from '@barbershop/core';
import { formatTime } from './time';

export interface GridRange {
  startMin: number;
  endMin: number;
}

const HOUR = 60;
const DEFAULT_RANGE: GridRange = { startMin: 9 * HOUR, endMin: 18 * HOUR };

/** Minutos desde a meia-noite de um "HH:mm". */
function clockMinutes(time: string): number {
  const [hours, minutes] = time.split(':');
  return Number(hours) * HOUR + Number(minutes);
}

/** Minutos do dia de um instante ISO no fuso do estabelecimento. */
export function minutesOf(iso: string, timeZone: string): number {
  return clockMinutes(formatTime(iso, timeZone));
}

/** Minutos do dia `date` de um instante, cortado em 0 ou 24 h quando cai em outro dia. */
export function minutesWithinDay(iso: string, date: string, timeZone: string): number {
  const local = localDateOf(Date.parse(iso), timeZone);
  if (local < date) return 0;
  if (local > date) return 24 * HOUR;
  return minutesOf(iso, timeZone);
}

/**
 * Faixa de horas da grade: do primeiro expediente ao último (horas cheias), esticada para caber
 * agendamentos fora do expediente; sem expediente nem agendamento, 09–18.
 */
export function gridRange(
  shifts: readonly (readonly { start: string; end: string }[])[],
  bookings: readonly { startsAt: string; endsAt: string }[],
  timeZone: string,
): GridRange {
  const starts = [
    ...shifts.flat().map((shift) => clockMinutes(shift.start)),
    ...bookings.map((booking) => minutesOf(booking.startsAt, timeZone)),
  ];
  const ends = [
    ...shifts.flat().map((shift) => clockMinutes(shift.end)),
    ...bookings.map((booking) => minutesOf(booking.endsAt, timeZone)),
  ];
  if (starts.length === 0) return DEFAULT_RANGE;
  return {
    startMin: Math.floor(Math.min(...starts) / HOUR) * HOUR,
    endMin: Math.ceil(Math.max(...ends) / HOUR) * HOUR,
  };
}

/** Posição vertical (em minutos a partir do topo da grade) de um intervalo, cortado nos limites da grade. */
export function placeBlock(
  startMin: number,
  endMin: number,
  range: GridRange,
): { top: number; height: number } {
  const top = Math.max(startMin, range.startMin) - range.startMin;
  const bottom = Math.min(endMin, range.endMin) - range.startMin;
  return { top, height: Math.max(bottom - top, 0) };
}

/** Agendamentos que aparecem na tela: sem cancelados (a menos que pedido) e, opcionalmente, de um profissional. */
export function visibleBookings<T extends { professionalId: string; status: string }>(
  bookings: readonly T[],
  filter: { showCancelled: boolean; professionalId: string | null },
): T[] {
  return bookings.filter(
    (booking) =>
      (filter.showCancelled || booking.status !== 'cancelled') &&
      (!filter.professionalId || booking.professionalId === filter.professionalId),
  );
}

/** Intervalo "09:30–10:10" no fuso do estabelecimento. */
export function timeRange(startsAt: string, endsAt: string, timeZone: string): string {
  return `${formatTime(startsAt, timeZone)}–${formatTime(endsAt, timeZone)}`;
}
