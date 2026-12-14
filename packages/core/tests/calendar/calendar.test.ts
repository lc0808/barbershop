import { describe, expect, it } from 'vitest';
import { localDateOf, localDayBounds, weekdayOf } from '../../src/calendar.js';

describe('weekdayOf', () => {
  it.each([
    ['1970-01-01', 4],
    ['2026-12-13', 0],
    ['2026-12-15', 2],
    ['2026-12-31', 4],
    ['2027-01-01', 5],
    ['2028-02-29', 2],
  ])('%s cai no dia da semana %i (0 = domingo)', (date, expected) => {
    // Act / Assert
    expect(weekdayOf(date)).toBe(expected);
  });
});

describe('localDateOf', () => {
  it('devolve a data no fuso do estabelecimento, não em UTC', () => {
    // Arrange
    const instant = Date.parse('2026-12-15T02:00Z');

    // Act / Assert
    expect(localDateOf(instant, 'America/Sao_Paulo')).toBe('2026-12-14');
    expect(localDateOf(instant, 'UTC')).toBe('2026-12-15');
  });
});

describe('localDayBounds', () => {
  it('devolve a meia-noite local do dia e a do dia seguinte', () => {
    // Act
    const bounds = localDayBounds('2026-12-15', 'America/Sao_Paulo');

    // Assert
    expect(bounds).toEqual({ start: Date.parse('2026-12-15T03:00Z'), end: Date.parse('2026-12-16T03:00Z') });
  });
});
