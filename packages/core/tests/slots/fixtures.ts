import type { SlotQuery } from '../../src/slots/computeAvailableSlots.js';

/** Converte uma data ISO em UTC ("2026-12-15T12:00Z") para Instant, para deixar os testes legíveis. */
export function at(iso: string): number {
  return Date.parse(iso);
}

/** Monta uma consulta padrão (terça 15/12/2026, São Paulo, UTC-3) com os campos sobrescritos. */
export function query(overrides: Partial<SlotQuery> = {}): SlotQuery {
  return {
    date: '2026-12-15',
    timeZone: 'America/Sao_Paulo',
    workingIntervals: [{ start: '09:00', end: '10:00' }],
    busy: [],
    durationMin: 30,
    bufferMin: 0,
    stepMin: 15,
    leadTimeMin: 60,
    horizonDays: 30,
    now: at('2026-12-14T12:00Z'),
    ...overrides,
  };
}
