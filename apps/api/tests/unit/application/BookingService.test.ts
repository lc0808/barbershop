import { describe, expect, it } from 'vitest';
import { BookingService } from '../../../src/application/BookingService.js';
import { SlotService } from '../../../src/application/SlotService.js';
import { ANA, BEARD, BRUNO, CUT, at, scenario } from '../../support/scenario.js';

/** Monta o serviço de agendamento sobre o cenário padrão. */
function setup() {
  const ctx = scenario();
  const slots = new SlotService(ctx.schedule, ctx.clock);
  const bookings = new BookingService(ctx.schedule, ctx.schedule, slots, ctx.clock, ctx.tokens, ctx.logger);
  return { ...ctx, bookings };
}

const customer = { name: 'Carlos Lima', phone: '(11) 98765-4321' };

describe('BookingService', () => {
  it('grava o agendamento com telefone normalizado, serviços copiados e só o hash do token', async () => {
    // Arrange
    const { bookings, schedule } = setup();

    // Act
    const result = await bookings.create({
      serviceIds: [CUT, BEARD],
      professionalId: ANA,
      startsAt: at('2026-12-15T12:00Z'),
      customer,
    });

    // Assert
    expect(result.manageToken).toBe('token-1');
    expect(result.booking).toMatchObject({
      professional: { id: ANA, name: 'Ana' },
      startsAt: at('2026-12-15T12:00Z'),
      endsAt: at('2026-12-15T12:45Z'),
      totalPriceCents: 6500,
    });
    expect(schedule.inserted[0]).toMatchObject({
      customer: { phone: '+5511987654321', name: 'Carlos Lima' },
      manageTokenHash: 'hash:token-1',
      source: 'public',
      phoneLimit: 2,
      notes: null,
    });
  });

  it('com "qualquer", escolhe quem tem menos agendamentos no dia', async () => {
    // Arrange
    const { bookings, schedule } = setup();
    schedule.busy.push({ professionalId: ANA, start: at('2026-12-15T12:45Z'), end: at('2026-12-15T13:00Z') });

    // Act
    const result = await bookings.create({
      serviceIds: [CUT],
      professionalId: 'any',
      startsAt: at('2026-12-15T12:00Z'),
      customer,
    });

    // Assert
    expect(result.booking.professional.id).toBe(BRUNO);
  });

  it('com "qualquer" e empate, escolhe pela ordem de cadastro', async () => {
    // Arrange
    const { bookings } = setup();

    // Act
    const result = await bookings.create({
      serviceIds: [CUT],
      professionalId: 'any',
      startsAt: at('2026-12-15T12:00Z'),
      customer,
    });

    // Assert
    expect(result.booking.professional.id).toBe(ANA);
  });

  it('com "qualquer", tenta o próximo profissional livre se o escolhido for ocupado na gravação', async () => {
    // Arrange
    const { bookings, schedule } = setup();
    schedule.takenOnInsert.add(ANA);

    // Act
    const result = await bookings.create({
      serviceIds: [CUT],
      professionalId: 'any',
      startsAt: at('2026-12-15T12:00Z'),
      customer,
    });

    // Assert
    expect(result.booking.professional.id).toBe(BRUNO);
  });

  it('devolve SLOT_TAKEN quando todos os candidatos foram ocupados na gravação', async () => {
    // Arrange
    const { bookings, schedule } = setup();
    schedule.takenOnInsert.add(ANA);

    // Act / Assert
    await expect(
      bookings.create({
        serviceIds: [CUT],
        professionalId: ANA,
        startsAt: at('2026-12-15T12:00Z'),
        customer,
      }),
    ).rejects.toMatchObject({ code: 'SLOT_TAKEN' });
  });

  it.each([
    ['fora da grade', at('2026-12-15T12:07Z')],
    ['fora do expediente', at('2026-12-15T15:00Z')],
    ['abaixo da antecedência', at('2026-12-14T12:30Z')],
  ])('recusa horário %s com SLOT_UNAVAILABLE', async (_case, startsAt) => {
    // Arrange
    const { bookings } = setup();

    // Act / Assert
    await expect(
      bookings.create({ serviceIds: [CUT], professionalId: ANA, startsAt, customer }),
    ).rejects.toMatchObject({
      code: 'SLOT_UNAVAILABLE',
    });
  });

  it('recusa telefone que não é celular brasileiro', async () => {
    // Arrange
    const { bookings } = setup();

    // Act / Assert
    await expect(
      bookings.create({
        serviceIds: [CUT],
        professionalId: ANA,
        startsAt: at('2026-12-15T12:00Z'),
        customer: { name: 'Carlos', phone: '1134567890' },
      }),
    ).rejects.toMatchObject({ code: 'INVALID_PHONE' });
  });

  it('registra log sem nome, telefone nem token', async () => {
    // Arrange
    const { bookings, logger } = setup();

    // Act
    await bookings.create({
      serviceIds: [CUT],
      professionalId: ANA,
      startsAt: at('2026-12-15T12:00Z'),
      customer,
    });

    // Assert
    const logged = JSON.stringify(logger.entries);
    expect(logged).toContain('Agendamento criado');
    expect(logged).not.toMatch(/Carlos|98765|token-1/);
  });
});
