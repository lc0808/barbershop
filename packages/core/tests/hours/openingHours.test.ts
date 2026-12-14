import { describe, expect, it } from 'vitest';
import { mergeOpeningHours } from '../../src/openingHours.js';

describe('mergeOpeningHours', () => {
  it('devolve vazio sem expedientes', () => {
    // Act / Assert
    expect(mergeOpeningHours([])).toEqual([]);
  });

  it('une os turnos de um dia, ignorando o intervalo de almoço', () => {
    // Act
    const hours = mergeOpeningHours([
      { weekday: 2, start: '13:00', end: '19:00' },
      { weekday: 2, start: '09:00', end: '12:00' },
    ]);

    // Assert
    expect(hours).toEqual([{ weekday: 2, open: '09:00', close: '19:00' }]);
  });

  it('usa o menor início e o maior fim entre os profissionais, ordenado por dia', () => {
    // Act
    const hours = mergeOpeningHours([
      { weekday: 6, start: '09:00', end: '14:00' },
      { weekday: 3, start: '10:00', end: '18:00' },
      { weekday: 3, start: '08:30', end: '17:00' },
      { weekday: 3, start: '12:00', end: '20:00' },
    ]);

    // Assert
    expect(hours).toEqual([
      { weekday: 3, open: '08:30', close: '20:00' },
      { weekday: 6, open: '09:00', close: '14:00' },
    ]);
  });
});
