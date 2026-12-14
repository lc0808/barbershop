export interface WeeklyShift {
  weekday: number;
  start: string;
  end: string;
}

export interface OpeningHours {
  weekday: number;
  open: string;
  close: string;
}

/**
 * Resume os expedientes da equipe no horário de funcionamento de cada dia da semana:
 * do primeiro início ao último fim, ignorando intervalos. Horários "HH:mm" comparam como texto.
 */
export function mergeOpeningHours(shifts: readonly WeeklyShift[]): OpeningHours[] {
  const byDay = new Map<number, OpeningHours>();
  for (const shift of shifts) {
    const current = byDay.get(shift.weekday);
    byDay.set(shift.weekday, {
      weekday: shift.weekday,
      open: current && current.open < shift.start ? current.open : shift.start,
      close: current && current.close > shift.end ? current.close : shift.end,
    });
  }
  return [...byDay.values()].sort((a, b) => a.weekday - b.weekday);
}
