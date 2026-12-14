import { describe, expect, it } from 'vitest';
import { maskPhone, validateCustomer } from './customer';

describe('maskPhone', () => {
  it.each([
    ['', ''],
    ['1', '(1'],
    ['119', '(11) 9'],
    ['1198765', '(11) 98765'],
    ['119876543', '(11) 98765-43'],
    ['11987654321', '(11) 98765-4321'],
    ['(11) 9 8765-43219999', '(11) 98765-4321'],
  ])('mascara %j como %j', (input, expected) => {
    // Act / Assert
    expect(maskPhone(input)).toBe(expected);
  });
});

describe('validateCustomer', () => {
  it('aceita nome e celular válidos', () => {
    // Act / Assert
    expect(validateCustomer({ name: '  Ana Souza ', phone: '(11) 98765-4321' })).toEqual({});
  });

  it('recusa nome curto ou longo e celular inválido, com a mesma regra da API', () => {
    // Act / Assert
    expect(validateCustomer({ name: 'A', phone: '(11) 3333-4444' })).toEqual({
      name: 'NAME',
      phone: 'PHONE',
    });
    expect(validateCustomer({ name: 'x'.repeat(61), phone: '(11) 98765-4321' })).toEqual({ name: 'NAME' });
  });
});
