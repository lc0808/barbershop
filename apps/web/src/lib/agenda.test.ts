import { describe, expect, it } from 'vitest';
import { gridRange, minutesOf, minutesWithinDay, placeBlock, visibleBookings } from './agenda';

const TZ = 'America/Sao_Paulo';

describe('minutesOf', () => {
  it('converte o instante em minutos do dia no fuso do estabelecimento', () => {
    // Act + Assert
    expect(minutesOf('2026-12-15T12:30:00.000Z', TZ)).toBe(9 * 60 + 30);
  });
});

describe('gridRange', () => {
  it('cobre do primeiro expediente ao último, em horas cheias', () => {
    // Act
    const range = gridRange([[{ start: '09:30', end: '12:00' }], [{ start: '10:00', end: '18:45' }]], [], TZ);

    // Assert
    expect(range).toEqual({ startMin: 9 * 60, endMin: 19 * 60 });
  });

  it('estica para mostrar agendamento fora do expediente e usa 09–18 sem expediente', () => {
    // Act
    const stretched = gridRange(
      [[{ start: '09:00', end: '12:00' }]],
      [{ startsAt: '2026-12-15T10:00:00.000Z', endsAt: '2026-12-15T10:30:00.000Z' }],
      TZ,
    );
    const empty = gridRange([[]], [], TZ);

    // Assert
    expect(stretched).toEqual({ startMin: 7 * 60, endMin: 12 * 60 });
    expect(empty).toEqual({ startMin: 9 * 60, endMin: 18 * 60 });
  });
});

describe('placeBlock', () => {
  it('posiciona pela distância ao início da grade, cortando o que passa dos limites', () => {
    // Arrange
    const range = { startMin: 9 * 60, endMin: 12 * 60 };

    // Act + Assert
    expect(placeBlock(9 * 60 + 30, 10 * 60, range)).toEqual({ top: 30, height: 30 });
    expect(placeBlock(8 * 60, 9 * 60 + 15, range)).toEqual({ top: 0, height: 15 });
    expect(placeBlock(11 * 60 + 50, 13 * 60, range)).toEqual({ top: 170, height: 10 });
  });
});

describe('visibleBookings', () => {
  it('esconde cancelados a menos que pedido e filtra por profissional', () => {
    // Arrange
    const bookings = [
      { id: '1', professionalId: 'a', status: 'confirmed' as const },
      { id: '2', professionalId: 'b', status: 'cancelled' as const },
      { id: '3', professionalId: 'b', status: 'completed' as const },
    ];

    // Act + Assert
    expect(
      visibleBookings(bookings, { showCancelled: false, professionalId: null }).map((b) => b.id),
    ).toEqual(['1', '3']);
    expect(visibleBookings(bookings, { showCancelled: true, professionalId: 'b' }).map((b) => b.id)).toEqual([
      '2',
      '3',
    ]);
  });
});

describe('minutesWithinDay', () => {
  it('corta no início e no fim do dia o que vem de outro dia', () => {
    // Act + Assert
    expect(minutesWithinDay('2026-12-15T12:30:00.000Z', '2026-12-15', TZ)).toBe(9 * 60 + 30);
    expect(minutesWithinDay('2026-12-14T20:00:00.000Z', '2026-12-15', TZ)).toBe(0);
    expect(minutesWithinDay('2026-12-16T05:00:00.000Z', '2026-12-15', TZ)).toBe(24 * 60);
  });
});
