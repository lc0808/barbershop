import type { CatalogServiceView } from '@barbershop/contracts';
import { describe, expect, it } from 'vitest';
import { comboParts, comboSavingsCents, coveringCombo, groupByCategory, toggleService } from './catalog';

/** Serviço mínimo para os testes. */
function service(id: string, extra: Partial<CatalogServiceView> = {}): CatalogServiceView {
  return {
    id,
    name: id,
    description: null,
    durationMin: 30,
    priceCents: 1000,
    category: null,
    includes: [],
    popular: false,
    comboOf: [],
    professionalIds: [],
    ...extra,
  };
}

describe('groupByCategory', () => {
  it('agrupa na ordem do primeiro serviço de cada categoria', () => {
    // Arrange
    const items = [
      service('a', { category: 'Cabelo' }),
      service('b', { category: 'Barba' }),
      service('c', { category: 'Cabelo' }),
    ];

    // Act
    const groups = groupByCategory(items, 'Outros');

    // Assert
    expect(groups.map((group) => [group.name, group.services.map((item) => item.id)])).toEqual([
      ['Cabelo', ['a', 'c']],
      ['Barba', ['b']],
    ]);
  });

  it('põe os sem categoria em "Outros" no fim', () => {
    // Act
    const groups = groupByCategory([service('a'), service('b', { category: 'Barba' })], 'Outros');

    // Assert
    expect(groups.map((group) => group.name)).toEqual(['Barba', 'Outros']);
  });

  it('sem nenhuma categoria devolve um grupo só, sem nome', () => {
    // Act
    const groups = groupByCategory([service('a'), service('b')], 'Outros');

    // Assert
    expect(groups).toEqual([{ name: null, services: [service('a'), service('b')] }]);
  });
});

describe('combo', () => {
  const cut = service('cut', { name: 'Corte', priceCents: 4500 });
  const beard = service('beard', { name: 'Barba', priceCents: 3500 });

  it('calcula a economia em relação às partes separadas', () => {
    // Arrange
    const combo = service('combo', { priceCents: 7000, comboOf: ['cut', 'beard'] });

    // Act + Assert
    expect(comboSavingsCents(combo, [cut, beard, combo])).toBe(1000);
    expect(comboParts(combo, [cut, beard, combo]).map((item) => item.name)).toEqual(['Corte', 'Barba']);
  });

  it('não mostra economia se faltar parte, se não for combo ou se não houver desconto', () => {
    // Act + Assert
    expect(comboSavingsCents(service('x', { priceCents: 7000, comboOf: ['cut', 'gone'] }), [cut])).toBeNull();
    expect(comboSavingsCents(cut, [cut])).toBeNull();
    expect(
      comboSavingsCents(service('y', { priceCents: 9000, comboOf: ['cut', 'beard'] }), [cut, beard]),
    ).toBeNull();
  });
});

describe('combo contido em outro', () => {
  const cut = service('cut');
  const beard = service('beard');
  const brow = service('brow');
  const small = service('small', { comboOf: ['cut', 'beard'] });
  const big = service('big', { comboOf: ['cut', 'beard', 'brow'] });
  const all = [cut, beard, brow, small, big];

  it('marcar o combo maior desmarca o combo menor e as partes', () => {
    // Act
    const selected = toggleService(['small', 'brow'], 'big', all);

    // Assert
    expect(selected).toEqual(['big']);
  });

  it('com o combo maior marcado, o menor aparece como incluído', () => {
    // Act
    const covering = coveringCombo('small', ['big'], all);

    // Assert
    expect(covering?.id).toBe('big');
    expect(coveringCombo('big', ['small'], all)).toBeUndefined();
  });

  it('marcar o combo menor não mexe no maior', () => {
    // Act
    const selected = toggleService(['brow'], 'small', all);

    // Assert
    expect(selected).toEqual(['brow', 'small']);
  });
});
