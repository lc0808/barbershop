import type { AdminWeeklyHoursResponse } from '@barbershop/contracts';

export type WeekDays = AdminWeeklyHoursResponse['days'];
type Shift = WeekDays[number]['shifts'][number];

export const MAX_SHIFTS = 3;
export const DEFAULT_SHIFT: Shift = { start: '09:00', end: '18:00' };
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

/** Troca os turnos de um dia da semana, mantendo os outros dias. */
export function setShifts(days: WeekDays, weekday: number, shifts: Shift[]): WeekDays {
  return days.map((day) => (day.weekday === weekday ? { weekday, shifts } : day));
}

/** Copia os turnos de um dia para todos os outros que não estão de folga. */
export function copyToWorkingDays(days: WeekDays, weekday: number): WeekDays {
  const source = days.find((day) => day.weekday === weekday)?.shifts ?? [];
  return days.map((day) =>
    day.weekday === weekday || day.shifts.length === 0
      ? day
      : { weekday: day.weekday, shifts: source.map((s) => ({ ...s })) },
  );
}
