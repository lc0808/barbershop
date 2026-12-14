import type { Instant } from '../time.js';
import { MINUTE_MS, dayNumberOf, localDayNumber, minutesOf, resolveLocalTime } from './localTime.js';

export interface WorkingInterval {
  start: string;
  end: string;
}

export interface BusyInterval {
  start: Instant;
  end: Instant;
}

export interface SlotQuery {
  date: string;
  timeZone: string;
  workingIntervals: readonly WorkingInterval[];
  busy: readonly BusyInterval[];
  durationMin: number;
  bufferMin: number;
  stepMin: number;
  leadTimeMin: number;
  horizonDays: number;
  now: Instant;
}

/**
 * Calcula os inícios livres de um profissional num dia local, para um atendimento de duração conhecida.
 * É a fonte da verdade da agenda: a API usa tanto para listar quanto para validar uma confirmação.
 *
 * @returns instantes de início em UTC, ordenados e sem repetição
 */
export function computeAvailableSlots(query: SlotQuery): Instant[] {
  const day = dayNumberOf(query.date);
  const today = localDayNumber(query.now, query.timeZone);
  if (day > today + query.horizonDays) return [];

  const earliest = query.now + query.leadTimeMin * MINUTE_MS;
  const durationMs = query.durationMin * MINUTE_MS;
  const occupiedMs = durationMs + query.bufferMin * MINUTE_MS;
  const slots = new Set<Instant>();

  for (const interval of query.workingIntervals) {
    const startMin = minutesOf(interval.start);
    const endMin = minutesOf(interval.end);
    const intervalEnd = resolveLocalTime(day, endMin, query.timeZone);
    for (let minute = startMin; minute + query.durationMin <= endMin; minute += query.stepMin) {
      const start = resolveLocalTime(day, minute, query.timeZone);
      if (start === null || start < earliest) continue;
      if (intervalEnd !== null && start + durationMs > intervalEnd) continue;
      const end = start + occupiedMs;
      if (query.busy.some((busy) => start < busy.end && busy.start < end)) continue;
      slots.add(start);
    }
  }

  return [...slots].sort((a, b) => a - b);
}
