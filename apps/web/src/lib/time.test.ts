import { describe, expect, it } from 'vitest';
import {
  addDays,
  formatDayMonth,
  formatTime,
  longDate,
  longDateOf,
  monthYear,
  openStatus,
  weekdayShort,
} from './time';

const TZ = 'America/Sao_Paulo';
const HOURS = [
  { weekday: 2, open: '09:00', close: '19:00' },
  { weekday: 6, open: '09:00', close: '14:00' },
];

describe('formatação no fuso do estabelecimento', () => {
  it('mostra a hora local da barbearia, não a do aparelho', () => {
    // Act / Assert
    expect(formatTime('2026-12-15T12:00:00.000Z', TZ)).toBe('09:00');
    expect(formatTime('2026-12-15T12:00:00.000Z', 'Europe/Lisbon')).toBe('12:00');
  });

  it('formata dia e mês, dia da semana e soma dias atravessando o ano', () => {
    // Act / Assert
    expect(formatDayMonth('2026-12-05')).toBe('05/12');
    expect(weekdayShort('2026-12-15')).toBe('Ter');
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(longDate('2026-12-05')).toBe('5 de dezembro');
    expect(monthYear('2027-03-01')).toBe('Março de 2027');
    expect(longDateOf('2026-12-16T01:30:00.000Z', TZ)).toBe('Terça, 15 de dezembro');
  });
});

describe('openStatus', () => {
  it('aberto dentro do horário, com a hora de fechamento', () => {
    // Act / Assert
    expect(openStatus(HOURS, Date.parse('2026-12-15T15:00Z'), TZ)).toEqual({ open: true, closesAt: '19:00' });
  });

  it('fechado no fim do expediente, com a próxima abertura no mesmo dia da semana seguinte', () => {
    // Act / Assert
    expect(openStatus(HOURS, Date.parse('2026-12-15T22:00Z'), TZ)).toEqual({
      open: false,
      next: { weekday: 6, open: '09:00' },
    });
  });

  it('fechado antes de abrir no próprio dia aponta para hoje', () => {
    // Act / Assert
    expect(openStatus(HOURS, Date.parse('2026-12-15T10:00Z'), TZ)).toEqual({
      open: false,
      next: { weekday: 2, open: '09:00' },
    });
  });

  it('sem expediente cadastrado fica fechado sem próxima abertura', () => {
    // Act / Assert
    expect(openStatus([], Date.parse('2026-12-15T15:00Z'), TZ)).toEqual({ open: false, next: null });
  });
});
