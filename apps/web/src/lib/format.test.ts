import { describe, expect, it } from 'vitest';
import { errorMessage } from './errors';
import { formatPrice, ticketNumber } from './format';

describe('formatação', () => {
  it('formata preço sem centavos quando redondo', () => {
    // Act / Assert
    expect(formatPrice(4500)).toBe('R$ 45');
    expect(formatPrice(4550)).toBe('R$ 45,50');
  });

  it('gera o número da senha com os 4 últimos caracteres do id', () => {
    // Act / Assert
    expect(ticketNumber('5bb7da5-de9d-43db-8b59-65999739cf6c')).toBe('CF6C');
  });

  it('traduz códigos de erro e cai numa mensagem genérica para o desconhecido', () => {
    // Act / Assert
    expect(errorMessage('SLOT_TAKEN')).toMatch(/acabou de ser reservado/);
    expect(errorMessage('QUALQUER')).toMatch(/Algo deu errado/);
  });
});
