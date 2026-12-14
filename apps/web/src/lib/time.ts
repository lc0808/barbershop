import type { OpeningHoursView } from '@barbershop/contracts';
import { localDateOf, weekdayOf } from '@barbershop/core';

const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const DAY_MS = 86_400_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

/** Formatador de hora (cache por fuso). */
function timeFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('pt-BR', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** Hora "HH:mm" de um instante ISO no fuso do estabelecimento. */
export function formatTime(iso: string | number, timeZone: string): string {
  return timeFormatter(timeZone).format(typeof iso === 'number' ? iso : Date.parse(iso));
}

/** "DD/MM" de uma data local "YYYY-MM-DD". */
export function formatDayMonth(date: string): string {
  const [, month, day] = date.split('-');
  return `${day}/${month}`;
}

/** Dia da semana abreviado ("Ter") de uma data local. */
export function weekdayShort(date: string): string {
  return WEEKDAYS_SHORT[weekdayOf(date)] ?? '';
}

/** Nome abreviado de um dia da semana (0 = domingo). */
export function weekdayName(weekday: number): string {
  return WEEKDAYS_SHORT[weekday] ?? '';
}

/** Soma dias a uma data local, atravessando mês e ano. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Data local de hoje no fuso do estabelecimento. */
export function todayIn(timeZone: string, now: number): string {
  return localDateOf(now, timeZone);
}

export type OpenStatus =
  { open: true; closesAt: string } | { open: false; next: { weekday: number; open: string } | null };

/**
 * Diz se o estabelecimento está aberto agora (e até quando) ou quando abre de novo,
 * olhando o horário de funcionamento no fuso dele.
 */
export function openStatus(hours: readonly OpeningHoursView[], now: number, timeZone: string): OpenStatus {
  const today = localDateOf(now, timeZone);
  const weekday = weekdayOf(today);
  const time = formatTime(now, timeZone);
  const current = hours.find((item) => item.weekday === weekday);
  if (current && current.open <= time && time < current.close) return { open: true, closesAt: current.close };
  if (current && time < current.open) return { open: false, next: { weekday, open: current.open } };
  for (let offset = 1; offset <= 7; offset += 1) {
    const candidate = hours.find((item) => item.weekday === (weekday + offset) % 7);
    if (candidate) return { open: false, next: { weekday: candidate.weekday, open: candidate.open } };
  }
  return { open: false, next: null };
}
