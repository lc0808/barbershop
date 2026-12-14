import { describe, expect, it } from 'vitest';
import { computeAvailableSlots } from '../../src/slots/computeAvailableSlots.js';
import { at, query } from './fixtures.js';

describe('computeAvailableSlots — fusos horários', () => {
  it('roda com a máquina num fuso diferente do estabelecimento', () => {
    // Assert
    expect(new Date(0).getTimezoneOffset()).toBe(-540);
  });

  it('interpreta o expediente no fuso do estabelecimento, não no da máquina', () => {
    // Act
    const saoPaulo = computeAvailableSlots(query());
    const lisbon = computeAvailableSlots(query({ timeZone: 'Europe/Lisbon' }));

    // Assert
    expect(saoPaulo[0]).toBe(at('2026-12-15T12:00Z'));
    expect(lisbon[0]).toBe(at('2026-12-15T09:00Z'));
  });

  it('usa o dia local do estabelecimento para a janela de agendamento', () => {
    // Arrange
    const now = at('2026-12-15T02:00Z');

    // Act
    const slots = computeAvailableSlots(
      query({
        date: '2026-12-14',
        now,
        leadTimeMin: 0,
        workingIntervals: [{ start: '23:00', end: '23:59' }],
      }),
    );

    // Assert
    expect(slots).toEqual([at('2026-12-15T02:00Z'), at('2026-12-15T02:15Z')]);
  });
});

describe('computeAvailableSlots — horário de verão (America/New_York)', () => {
  const base = {
    timeZone: 'America/New_York',
    workingIntervals: [{ start: '00:00', end: '04:00' }],
    durationMin: 60,
    stepMin: 60,
    leadTimeMin: 0,
  };

  it('pula o horário local que não existe quando o relógio adianta', () => {
    // Act
    const slots = computeAvailableSlots(query({ ...base, date: '2026-03-08', now: at('2026-03-01T00:00Z') }));

    // Assert
    expect(slots).toEqual([at('2026-03-08T05:00Z'), at('2026-03-08T06:00Z'), at('2026-03-08T07:00Z')]);
  });

  it('não duplica o horário local repetido quando o relógio atrasa', () => {
    // Act
    const slots = computeAvailableSlots(query({ ...base, date: '2026-11-01', now: at('2026-10-25T00:00Z') }));

    // Assert
    expect(slots).toEqual([
      at('2026-11-01T04:00Z'),
      at('2026-11-01T05:00Z'),
      at('2026-11-01T07:00Z'),
      at('2026-11-01T08:00Z'),
    ]);
  });
});
