import type { Instant } from './time.js';
import { localDayBounds, weekdayOf, localDateOf } from './calendar.js';
import { dayNumberOf, minutesOf, resolveLocalTime } from './slots/localTime.js';

/** Turno local de um dia da semana ("HH:mm"). */
export interface DayShift {
  start: string;
  end: string;
}

/** Um dia do expediente semanal (0 = domingo); folga = sem turnos. */
export interface WeeklyDay {
  weekday: number;
  shifts: readonly DayShift[];
}

/** Período de bloqueio como a equipe informa: dias inteiros ou um trecho de horas num dia. */
export type TimeOffPeriod =
  { kind: 'days'; from: string; to: string } | { kind: 'hours'; date: string; start: string; end: string };

/** Intervalo em instantes UTC, com fim exclusivo. */
export interface InstantRange {
  startsAt: Instant;
  endsAt: Instant;
}

/** Motivo pelo qual uma semana de expediente é recusada. */
export type WeeklyHoursIssue = 'DAYS' | 'TOO_MANY_SHIFTS' | 'SHIFT_ORDER' | 'STEP' | 'OVERLAP';

const MAX_SHIFTS_PER_DAY = 3;
const STEP_MIN = 5;
const DAY_MINUTES = 24 * 60;

/**
 * Converte um horário local em instante; se ele cair no salto do horário de verão, avança até o primeiro
 * minuto que existe.
 */
function resolveForward(date: string, time: string, timeZone: string): Instant {
  const day = dayNumberOf(date);
  for (let minute = minutesOf(time); minute <= DAY_MINUTES; minute += 1) {
    const instant = resolveLocalTime(day, minute, timeZone);
    if (instant !== null) return instant;
  }
  return localDayBounds(date, timeZone).end;
}

/** Instantes de início e fim de um bloqueio, no fuso do estabelecimento (dias inteiros com fim na meia-noite seguinte). */
export function timeOffBounds(period: TimeOffPeriod, timeZone: string): InstantRange {
  if (period.kind === 'days') {
    return {
      startsAt: localDayBounds(period.from, timeZone).start,
      endsAt: localDayBounds(period.to, timeZone).end,
    };
  }
  return {
    startsAt: resolveForward(period.date, period.start, timeZone),
    endsAt: resolveForward(period.date, period.end, timeZone),
  };
}

/** Primeiro problema de um dia: turnos demais, fora da grade de 5 min, invertidos ou sobrepostos. */
function dayIssue(shifts: readonly DayShift[]): WeeklyHoursIssue | null {
  if (shifts.length > MAX_SHIFTS_PER_DAY) return 'TOO_MANY_SHIFTS';
  const ranges = shifts.map((shift) => ({ start: minutesOf(shift.start), end: minutesOf(shift.end) }));
  if (ranges.some((range) => range.start % STEP_MIN !== 0 || range.end % STEP_MIN !== 0)) return 'STEP';
  if (ranges.some((range) => range.start >= range.end)) return 'SHIFT_ORDER';
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  return sorted.some((range, index) => index > 0 && range.start < (sorted[index - 1]?.end ?? 0))
    ? 'OVERLAP'
    : null;
}

/** Valida a semana inteira: exatamente os 7 dias, uma vez cada, e turnos coerentes. `null` = válida. */
export function weeklyHoursIssue(days: readonly WeeklyDay[]): WeeklyHoursIssue | null {
  const weekdays = new Set(days.map((day) => day.weekday));
  if (days.length !== 7 || weekdays.size !== 7 || [...weekdays].some((day) => day < 0 || day > 6))
    return 'DAYS';
  for (const day of days) {
    const issue = dayIssue(day.shifts);
    if (issue) return issue;
  }
  return null;
}

/** Agendamentos que se sobrepõem ao bloqueio (encostar na borda não conta). */
export function bookingsInsideTimeOff<T extends InstantRange>(
  bookings: readonly T[],
  range: InstantRange,
): T[] {
  return bookings.filter((booking) => booking.startsAt < range.endsAt && booking.endsAt > range.startsAt);
}

/** Diz se o agendamento cabe inteiro num dos turnos do dia local em que começa. */
function fitsHours(booking: InstantRange, days: readonly WeeklyDay[], timeZone: string): boolean {
  const date = localDateOf(booking.startsAt, timeZone);
  const shifts = days.find((day) => day.weekday === weekdayOf(date))?.shifts ?? [];
  return shifts.some(
    (shift) =>
      resolveForward(date, shift.start, timeZone) <= booking.startsAt &&
      booking.endsAt <= resolveForward(date, shift.end, timeZone),
  );
}

/** Agendamentos que ficariam fora do expediente semanal informado, no fuso do estabelecimento. */
export function bookingsOutsideHours<T extends InstantRange>(
  bookings: readonly T[],
  days: readonly WeeklyDay[],
  timeZone: string,
): T[] {
  return bookings.filter((booking) => !fitsHours(booking, days, timeZone));
}
