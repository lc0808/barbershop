import { describe, expect, it } from 'vitest';
import { ManageBookingService } from '../../../src/application/ManageBookingService.js';
import type { ManagedBooking } from '../../../src/application/ports.js';
import { SlotService } from '../../../src/application/SlotService.js';
import { ANA, BEARD, BRUNO, CUT, at, scenario } from '../../support/scenario.js';

const TOKEN = 'tok';

/**
 * Cenário padrão com um agendamento da Ana na terça às 09:00 local (12:00Z), corte copiado com 30 min.
 * "Agora" é segunda 09:00 local, bem antes do prazo.
 */
function setup(overrides: Partial<ManagedBooking> = {}) {
  const ctx = scenario();
  const booking: ManagedBooking = {
    id: 'b1',
    status: 'confirmed',
    professional: { id: ANA, name: 'Ana', sortOrder: 1 },
    startsAt: at('2026-12-15T12:00Z'),
    endsAt: at('2026-12-15T12:30Z'),
    services: [{ id: CUT, name: 'Corte', durationMin: 30, priceCents: 4000 }],
    customer: { name: 'Carlos Lima', phone: '+5511987654321' },
    notes: null,
    ...overrides,
  };
  ctx.schedule.managed.set(`hash:${TOKEN}`, booking);
  ctx.schedule.busy.push({
    professionalId: booking.professional.id,
    bookingId: booking.id,
    start: booking.startsAt,
    end: booking.endsAt,
  });
  const slots = new SlotService(ctx.schedule, ctx.clock);
  const manage = new ManageBookingService(
    ctx.schedule,
    ctx.schedule,
    slots,
    ctx.clock,
    ctx.tokens,
    ctx.logger,
  );
  return { ...ctx, booking, manage };
}

describe('ManageBookingService — consulta', () => {
  it('mostra o agendamento com telefone mascarado, prazo e dados do estabelecimento', async () => {
    // Arrange
    const { manage } = setup();

    // Act
    const result = await manage.view(TOKEN);

    // Assert
    expect(result.booking.customer).toEqual({ name: 'Carlos Lima', phoneMasked: '(11) 9****-4321' });
    expect(result.canChange).toBe(true);
    expect(result.changeDeadline).toBe(at('2026-12-15T10:00Z'));
    expect(result.business).toEqual({ name: 'Barbearia Teste', timeZone: 'America/Sao_Paulo' });
  });

  it('recusa token desconhecido com NOT_FOUND', async () => {
    // Arrange
    const { manage } = setup();

    // Act / Assert
    await expect(manage.view('outro')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('ManageBookingService — prazo e status', () => {
  it.each([
    ['2h01 antes', at('2026-12-15T09:59Z'), true],
    ['exatamente 2h antes', at('2026-12-15T10:00Z'), false],
    ['depois do início', at('2026-12-15T12:10Z'), false],
  ])('%s: canChange = %s', async (_case, now, expected) => {
    // Arrange
    const { manage, clock } = setup();
    clock.current = now;

    // Act
    const result = await manage.view(TOKEN);

    // Assert
    expect(result.canChange).toBe(expected);
  });

  it('recusa cancelar no limite do prazo com CHANGE_WINDOW_CLOSED', async () => {
    // Arrange
    const { manage, clock } = setup();
    clock.current = at('2026-12-15T10:00Z');

    // Act / Assert
    await expect(manage.cancel(TOKEN)).rejects.toMatchObject({ code: 'CHANGE_WINDOW_CLOSED' });
  });

  it.each(['cancelled', 'completed', 'no_show'] as const)(
    'recusa alterar agendamento %s com BOOKING_NOT_ACTIVE',
    async (status) => {
      // Arrange
      const { manage } = setup({ status });

      // Act / Assert
      await expect(manage.cancel(TOKEN)).rejects.toMatchObject({ code: 'BOOKING_NOT_ACTIVE' });
      await expect(manage.reschedule(TOKEN, { startsAt: at('2026-12-15T12:30Z') })).rejects.toMatchObject({
        code: 'BOOKING_NOT_ACTIVE',
      });
    },
  );

  it('cancela e registra log sem dados do cliente', async () => {
    // Arrange
    const { manage, logger } = setup();

    // Act
    const result = await manage.cancel(TOKEN);

    // Assert
    expect(result.booking.status).toBe('cancelled');
    expect(result.canChange).toBe(false);
    const logged = JSON.stringify(logger.entries);
    expect(logged).toContain('Agendamento cancelado');
    expect(logged).not.toMatch(/Carlos|98765|tok/);
  });

  it('devolve BOOKING_NOT_ACTIVE se o agendamento deixou de estar confirmado durante o cancelamento', async () => {
    // Arrange
    const { manage, schedule } = setup();
    schedule.cancel = async () => false;

    // Act / Assert
    await expect(manage.cancel(TOKEN)).rejects.toMatchObject({ code: 'BOOKING_NOT_ACTIVE' });
  });
});

describe('ManageBookingService — remarcação', () => {
  it('permite deslocar o horário sobre o próprio agendamento', async () => {
    // Act
    const { manage } = setup();
    const result = await manage.reschedule(TOKEN, { startsAt: at('2026-12-15T12:15Z') });

    // Assert
    expect(result.booking).toMatchObject({
      startsAt: at('2026-12-15T12:15Z'),
      endsAt: at('2026-12-15T12:45Z'),
    });
    expect(result.booking.professional.id).toBe(ANA);
  });

  it('usa a duração copiada no agendamento, não a do catálogo atual', async () => {
    // Arrange
    const { manage, schedule } = setup();
    schedule.services = schedule.services.map((service) =>
      service.id === CUT ? { ...service, durationMin: 60 } : service,
    );

    // Act
    const result = await manage.reschedule(TOKEN, { startsAt: at('2026-12-15T12:30Z') });

    // Assert
    expect(result.booking.endsAt).toBe(at('2026-12-15T13:00Z'));
  });

  it('com "qualquer", não conta o próprio agendamento na carga do dia', async () => {
    // Arrange
    const { manage, schedule } = setup();
    schedule.professionals = schedule.professionals.map((professional) =>
      professional.id === BRUNO ? { ...professional, sortOrder: 0 } : professional,
    );
    schedule.busy.push({
      professionalId: BRUNO,
      start: at('2026-12-15T12:45Z'),
      end: at('2026-12-15T13:00Z'),
    });

    // Act
    const result = await manage.reschedule(TOKEN, {
      startsAt: at('2026-12-15T12:15Z'),
      professionalId: 'any',
    });

    // Assert
    expect(result.booking.professional.id).toBe(ANA);
  });

  it('troca de profissional quando pedido', async () => {
    // Arrange
    const { manage } = setup();

    // Act
    const result = await manage.reschedule(TOKEN, {
      startsAt: at('2026-12-15T12:00Z'),
      professionalId: BRUNO,
    });

    // Assert
    expect(result.booking.professional.id).toBe(BRUNO);
  });

  it('recusa profissional que não faz os serviços com SERVICE_NOT_OFFERED', async () => {
    // Arrange
    const { manage } = setup({ services: [{ id: BEARD, name: 'Barba', durationMin: 15, priceCents: 2500 }] });

    // Act / Assert
    await expect(
      manage.reschedule(TOKEN, { startsAt: at('2026-12-15T12:00Z'), professionalId: BRUNO }),
    ).rejects.toMatchObject({ code: 'SERVICE_NOT_OFFERED' });
  });

  it('recusa horário indisponível com SLOT_UNAVAILABLE', async () => {
    // Arrange
    const { manage } = setup();

    // Act / Assert
    await expect(manage.reschedule(TOKEN, { startsAt: at('2026-12-15T12:07Z') })).rejects.toMatchObject({
      code: 'SLOT_UNAVAILABLE',
    });
  });

  it('devolve SLOT_TAKEN quando o horário é ocupado na gravação', async () => {
    // Arrange
    const { manage, schedule } = setup();
    schedule.takenOnInsert.add(ANA);

    // Act / Assert
    await expect(manage.reschedule(TOKEN, { startsAt: at('2026-12-15T12:30Z') })).rejects.toMatchObject({
      code: 'SLOT_TAKEN',
    });
  });
});
