import { describe, expect, it } from 'vitest';
import { groupByPeriod } from './slots';

describe('groupByPeriod', () => {
  it('separa manhã, tarde e noite no fuso da barbearia e omite períodos vazios', () => {
    // Arrange
    const slots = [
      { startsAt: '2026-12-15T14:45:00.000Z', professionalIds: [] },
      { startsAt: '2026-12-15T15:00:00.000Z', professionalIds: [] },
      { startsAt: '2026-12-15T21:00:00.000Z', professionalIds: [] },
    ];

    // Act
    const groups = groupByPeriod(slots, 'America/Sao_Paulo');

    // Assert
    expect(groups.map((group) => [group.period, group.slots.map((slot) => slot.time)])).toEqual([
      ['morning', ['11:45']],
      ['afternoon', ['12:00']],
      ['evening', ['18:00']],
    ]);
    expect(groupByPeriod([], 'America/Sao_Paulo')).toEqual([]);
  });
});
