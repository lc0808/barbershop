import type { Instant } from '../time.js';

export const MINUTE_MS = 60_000;
export const DAY_MS = 86_400_000;
const TRANSITION_PROBE_MS = 18 * 60 * MINUTE_MS;

const formatters = new Map<string, Intl.DateTimeFormat>();

/** Devolve (e guarda em cache) o formatador que lê o relógio de parede de um fuso. */
function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** Número de dias desde 1970-01-01 para uma data do calendário gregoriano (algoritmo de Howard Hinnant). */
export function daysFromCivil(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yearOfEra = y - era * 400;
  const dayOfYear = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const dayOfEra = yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146_097 + dayOfEra - 719_468;
}

/** Converte "YYYY-MM-DD" no número de dias desde 1970-01-01. */
export function dayNumberOf(date: string): number {
  const [year = NaN, month = NaN, day = NaN] = date.split('-').map(Number);
  return daysFromCivil(year, month, day);
}

/** Converte "HH:mm" em minutos desde a meia-noite. */
export function minutesOf(time: string): number {
  const [hours = NaN, minutes = NaN] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/** Lê o relógio de parede do fuso num instante, como milissegundos "locais" desde 1970-01-01 00:00 local. */
export function wallClockMs(instant: Instant, timeZone: string): number {
  const parts: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(instant)) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  const days = daysFromCivil(parts['year'] ?? NaN, parts['month'] ?? NaN, parts['day'] ?? NaN);
  const seconds = (parts['hour'] ?? NaN) * 3600 + (parts['minute'] ?? NaN) * 60 + (parts['second'] ?? NaN);
  return days * DAY_MS + seconds * 1000 + (((instant % 1000) + 1000) % 1000);
}

/** Dia local (número de dias desde 1970-01-01) em que um instante cai no fuso. */
export function localDayNumber(instant: Instant, timeZone: string): number {
  return Math.floor(wallClockMs(instant, timeZone) / DAY_MS);
}

/**
 * Converte um horário local (dia + minutos) no instante correspondente do fuso.
 *
 * @returns o primeiro instante com esse relógio de parede, ou `null` se o horário não existe (salto do horário de verão)
 */
export function resolveLocalTime(dayNumber: number, minutes: number, timeZone: string): Instant | null {
  const local = dayNumber * DAY_MS + minutes * MINUTE_MS;
  const offsets = new Set(
    [local - TRANSITION_PROBE_MS, local + TRANSITION_PROBE_MS].map(
      (probe) => wallClockMs(probe, timeZone) - probe,
    ),
  );
  const matches = [...offsets]
    .map((offset) => local - offset)
    .filter((candidate) => wallClockMs(candidate, timeZone) === local)
    .sort((a, b) => a - b);
  return matches[0] ?? null;
}
