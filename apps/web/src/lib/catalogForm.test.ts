import { describe, expect, it } from 'vitest';
import { centsToInput, moveInGroup, parsePriceCents } from './catalogForm';

describe('parsePriceCents', () => {
  it.each([
    ['45', 4500],
    ['45,5', 4550],
    ['45,50', 4550],
    ['R$ 1.234,90', 123490],
    ['0', 0],
  ])('"%s" vira %i centavos', (input, cents) => {
    // Act / Assert
    expect(parsePriceCents(input)).toBe(cents);
  });

  it.each(['', 'abc', '45,505', '-3'])('"%s" é inválido', (input) => {
    // Act / Assert
    expect(parsePriceCents(input)).toBeNull();
  });
});

describe('centsToInput', () => {
  it('mostra centavos só quando há', () => {
    // Act / Assert
    expect(centsToInput(4500)).toBe('45');
    expect(centsToInput(4550)).toBe('45,50');
  });
});

describe('moveInGroup', () => {
  const items = [
    { id: 'a', group: 'Cabelo' },
    { id: 'b', group: 'Barba' },
    { id: 'c', group: 'Cabelo' },
  ];

  it('troca com o vizinho do mesmo grupo, pulando os de outros grupos', () => {
    // Act / Assert
    expect(moveInGroup(items, 'c', -1, (item) => item.group)).toEqual(['c', 'b', 'a']);
    expect(moveInGroup(items, 'a', 1, (item) => item.group)).toEqual(['c', 'b', 'a']);
  });

  it('no começo ou no fim do grupo não muda', () => {
    // Act / Assert
    expect(moveInGroup(items, 'a', -1, (item) => item.group)).toBeNull();
    expect(moveInGroup(items, 'b', 1, (item) => item.group)).toBeNull();
  });
});
