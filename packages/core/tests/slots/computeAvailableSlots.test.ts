import { describe, expect, it } from 'vitest';
import { computeAvailableSlots } from '../../src/slots/computeAvailableSlots.js';
import { at, query } from './fixtures.js';

describe('computeAvailableSlots — expediente', () => {
  it('devolve vazio quando o profissional não trabalha no dia', () => {
    // Act
    const slots = computeAvailableSlots(query({ workingIntervals: [] }));

    // Assert
    expect(slots).toEqual([]);
  });

  it('fatia o expediente pela grade e só oferece inícios em que o serviço cabe', () => {
    // Act
    const slots = computeAvailableSlots(query());

    // Assert
    expect(slots).toEqual([at('2026-12-15T12:00Z'), at('2026-12-15T12:15Z'), at('2026-12-15T12:30Z')]);
  });

  it('não oferece horário que atravesse o intervalo de almoço', () => {
    // Arrange
    const workingIntervals = [
      { start: '11:00', end: '12:00' },
      { start: '13:00', end: '14:00' },
    ];

    // Act
    const slots = computeAvailableSlots(query({ workingIntervals, durationMin: 45 }));

    // Assert
    expect(slots).toEqual([
      at('2026-12-15T14:00Z'),
      at('2026-12-15T14:15Z'),
      at('2026-12-15T16:00Z'),
      at('2026-12-15T16:15Z'),
    ]);
  });

  it('devolve vazio quando o serviço é mais longo que o expediente', () => {
    // Act
    const slots = computeAvailableSlots(query({ durationMin: 90 }));

    // Assert
    expect(slots).toEqual([]);
  });
});

describe('computeAvailableSlots — ocupação', () => {
  it('remove horários que cruzam um agendamento e mantém os que apenas encostam nele', () => {
    // Arrange
    const busy = [{ start: at('2026-12-15T12:30Z'), end: at('2026-12-15T13:00Z') }];
    const workingIntervals = [{ start: '09:00', end: '11:00' }];

    // Act
    const slots = computeAvailableSlots(query({ workingIntervals, busy }));

    // Assert
    expect(slots).toEqual([
      at('2026-12-15T12:00Z'),
      at('2026-12-15T13:00Z'),
      at('2026-12-15T13:15Z'),
      at('2026-12-15T13:30Z'),
    ]);
  });

  it('aplica o intervalo entre atendimentos, que pode passar do fim do expediente', () => {
    // Arrange
    const busy = [{ start: at('2026-12-15T12:45Z'), end: at('2026-12-15T13:00Z') }];

    // Act
    const free = computeAvailableSlots(query({ bufferMin: 15 }));
    const withBooking = computeAvailableSlots(query({ busy, bufferMin: 15 }));

    // Assert
    expect(free).toEqual([at('2026-12-15T12:00Z'), at('2026-12-15T12:15Z'), at('2026-12-15T12:30Z')]);
    expect(withBooking).toEqual([at('2026-12-15T12:00Z')]);
  });

  it('respeita bloqueio que começou no dia anterior e termina no meio do expediente', () => {
    // Arrange
    const busy = [{ start: at('2026-12-14T20:00Z'), end: at('2026-12-15T12:30Z') }];

    // Act
    const slots = computeAvailableSlots(query({ busy }));

    // Assert
    expect(slots).toEqual([at('2026-12-15T12:30Z')]);
  });
});

describe('computeAvailableSlots — limites de tempo', () => {
  it('não oferece horários antes da antecedência mínima', () => {
    // Arrange
    const now = at('2026-12-15T11:20Z');

    // Act
    const slots = computeAvailableSlots(query({ now }));

    // Assert
    expect(slots).toEqual([at('2026-12-15T12:30Z')]);
  });

  it('devolve vazio para dia passado', () => {
    // Act
    const slots = computeAvailableSlots(query({ date: '2026-12-13' }));

    // Assert
    expect(slots).toEqual([]);
  });

  it('aceita o último dia da janela e recusa o seguinte', () => {
    // Act
    const lastDay = computeAvailableSlots(query({ date: '2027-01-13' }));
    const beyond = computeAvailableSlots(query({ date: '2027-01-14' }));

    // Assert
    expect(lastDay).toHaveLength(3);
    expect(beyond).toEqual([]);
  });

  it('começa no início do expediente mesmo quando ele está fora da grade', () => {
    // Act
    const slots = computeAvailableSlots(query({ workingIntervals: [{ start: '09:10', end: '10:10' }] }));

    // Assert
    expect(slots).toEqual([at('2026-12-15T12:10Z'), at('2026-12-15T12:25Z'), at('2026-12-15T12:40Z')]);
  });
});
