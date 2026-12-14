import type { Instant } from './time.js';
import { DAY_MS, dayNumberOf, resolveLocalTime, wallClockMs } from './slots/localTime.js';

/** Dia da semana de uma data "YYYY-MM-DD" (0 = domingo … 6 = sábado), para achar o expediente do dia. */
export function weekdayOf(date: string): number {
  return (((dayNumberOf(date) + 4) % 7) + 7) % 7;
}

/** Data local "YYYY-MM-DD" em que um instante cai no fuso informado. */
export function localDateOf(instant: Instant, timeZone: string): string {
  const days = Math.floor(wallClockMs(instant, timeZone) / DAY_MS);
  const z = days + 719_468;
  const era = Math.floor(z / 146_097);
  const dayOfEra = z - era * 146_097;
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / 1460) +
      Math.floor(dayOfEra / 36_524) -
      Math.floor(dayOfEra / 146_096)) /
      365,
  );
  const dayOfYear = dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const monthIndex = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * monthIndex + 2) / 5) + 1;
  const month = monthIndex < 10 ? monthIndex + 3 : monthIndex - 9;
  const year = yearOfEra + era * 400 + (month <= 2 ? 1 : 0);
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Resolve o primeiro instante existente do dia local, avançando se a meia-noite cair num salto do relógio.
 *
 * @throws RangeError se o dia inteiro não existir no fuso (não acontece em fusos reais)
 */
function firstExistingInstant(dayNumber: number, timeZone: string): Instant {
  for (let minute = 0; minute < 24 * 60; minute += 15) {
    const instant = resolveLocalTime(dayNumber, minute, timeZone);
    if (instant !== null) return instant;
  }
  throw new RangeError(`Nenhum horário existente no dia ${dayNumber} em ${timeZone}`);
}

/** Instantes de início do dia local e do dia seguinte, para consultar o que acontece "neste dia" no fuso do estabelecimento. */
export function localDayBounds(date: string, timeZone: string): { start: Instant; end: Instant } {
  const day = dayNumberOf(date);
  return { start: firstExistingInstant(day, timeZone), end: firstExistingInstant(day + 1, timeZone) };
}
