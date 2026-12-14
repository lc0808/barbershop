import { describe, expect, it } from 'vitest';
import { normalizeBrazilianMobile } from '../../src/phone.js';

describe('normalizeBrazilianMobile', () => {
  it.each([
    ['11987654321', '+5511987654321'],
    ['(11) 98765-4321', '+5511987654321'],
    ['+55 11 98765-4321', '+5511987654321'],
    ['55 21 9 8765 4321', '+5521987654321'],
    ['  (85)98765-4321 ', '+5585987654321'],
  ])('aceita %s', (input, expected) => {
    // Act / Assert
    expect(normalizeBrazilianMobile(input)).toBe(expected);
  });

  it.each([
    ['1134567890', 'fixo sem o 9'],
    ['10987654321', 'DDD inexistente'],
    ['20987654321', 'DDD inexistente'],
    ['9876543', 'curto demais'],
    ['119876543210', 'longo demais'],
    ['+1 415 555 0100', 'outro país'],
    ['abc', 'sem dígitos'],
  ])('recusa %s (%s)', (input) => {
    // Act / Assert
    expect(normalizeBrazilianMobile(input)).toBeNull();
  });
});
