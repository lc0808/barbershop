import type { OpeningHoursView } from '@barbershop/contracts';
import { localDateOf, weekdayOf } from '@barbershop/core';
import { UI_MESSAGES } from '../app/messages';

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
  return UI_MESSAGES.WEEKDAYS_SHORT[weekdayOf(date)] ?? '';
}

/** Nome abreviado de um dia da semana (0 = domingo). */
export function weekdayName(weekday: number): string {
  return UI_MESSAGES.WEEKDAYS_SHORT[weekday] ?? '';
}

/** Nome completo de um dia da semana (0 = domingo). */
export function weekdayLong(weekday: number): string {
  return UI_MESSAGES.WEEKDAYS_LONG[weekday] ?? '';
}

/** Dia e mês por extenso de uma data local: "15 de dezembro". */
export function longDate(date: string): string {
  const [, month, day] = date.split('-');
  return `${Number(day)} de ${UI_MESSAGES.MONTHS[Number(month) - 1] ?? ''}`;
}

/** Mês e ano por extenso de uma data local: "Dezembro de 2026". */
export function monthYear(date: string): string {
  const [year, month] = date.split('-');
  const name = UI_MESSAGES.MONTHS[Number(month) - 1] ?? '';
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} de ${year}`;
}

/** Data longa de um instante no fuso dado: "Terça, 15 de dezembro". */
export function longDateOf(iso: string, timeZone: string): string {
  const date = localDateOf(Date.parse(iso), timeZone);
  return `${weekdayLong(weekdayOf(date))}, ${longDate(date)}`;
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
