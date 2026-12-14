import { describe, expect, it } from 'vitest';
import {
  adminAgendaQuerySchema,
  adminCreateBookingBodySchema,
  adminRescheduleBodySchema,
  adminStatusBodySchema,
  loginBodySchema,
} from './admin.js';

const PRO = 'a0000000-0000-4000-8000-000000000001';
const CUT = 'c0000000-0000-4000-8000-000000000001';

describe('loginBodySchema', () => {
  it('normaliza o e-mail para minúsculas sem espaços', () => {
    // Act
    const body = loginBodySchema.parse({ email: '  Dono@Barbearia.COM ', password: 'segredo-123' });

    // Assert
    expect(body).toEqual({ email: 'dono@barbearia.com', password: 'segredo-123' });
  });

  it('recusa e-mail inválido, senha vazia e senha longa demais', () => {
    // Act + Assert
    expect(loginBodySchema.safeParse({ email: 'dono', password: 'x' }).success).toBe(false);
    expect(loginBodySchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
    expect(loginBodySchema.safeParse({ email: 'a@b.co', password: 'x'.repeat(201) }).success).toBe(false);
  });
});

describe('adminAgendaQuerySchema', () => {
  it('exige data e aceita profissional opcional', () => {
    // Act + Assert
    expect(adminAgendaQuerySchema.parse({ date: '2026-12-15' })).toEqual({ date: '2026-12-15' });
    expect(adminAgendaQuerySchema.parse({ date: '2026-12-15', professionalId: PRO })).toEqual({
      date: '2026-12-15',
      professionalId: PRO,
    });
    expect(adminAgendaQuerySchema.safeParse({ date: '15/12/2026' }).success).toBe(false);
  });
});

describe('adminCreateBookingBodySchema', () => {
  it('exige um profissional definido (sem "qualquer") e os dados do cliente', () => {
    // Arrange
    const body = {
      serviceIds: [CUT],
      professionalId: PRO,
      startsAt: '2026-12-15T12:00:00.000Z',
      customer: { name: 'Ana Souza', phone: '11987654321' },
    };

    // Act + Assert
    expect(adminCreateBookingBodySchema.parse(body)).toEqual(body);
    expect(adminCreateBookingBodySchema.safeParse({ ...body, professionalId: 'any' }).success).toBe(false);
    expect(adminCreateBookingBodySchema.safeParse({ ...body, serviceIds: [] }).success).toBe(false);
  });
});

describe('adminRescheduleBodySchema e adminStatusBodySchema', () => {
  it('aceitam só os campos previstos', () => {
    // Act + Assert
    expect(adminRescheduleBodySchema.parse({ startsAt: '2026-12-15T12:00:00.000Z' })).toEqual({
      startsAt: '2026-12-15T12:00:00.000Z',
    });
    expect(adminStatusBodySchema.parse({ status: 'no_show' })).toEqual({ status: 'no_show' });
    expect(adminStatusBodySchema.safeParse({ status: 'cancelled' }).success).toBe(false);
  });
});
