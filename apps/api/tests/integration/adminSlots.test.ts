import { afterEach, describe, expect, it } from 'vitest';
import { ADMIN_EMAIL, ADMIN_PASSWORD, addStaff, StaffClient } from '../support/staff.js';
import { ANA, BRUNO, CUT, at } from '../support/scenario.js';
import { createTestApp, type TestApp } from '../support/testApp.js';

let ctx: TestApp;
let admin: StaffClient;

afterEach(async () => {
  await ctx.close();
});

/** Sobe a API com o admin logado. */
async function setup(): Promise<void> {
  ctx = await createTestApp();
  await addStaff(ctx.db, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: 'admin' });
  admin = new StaffClient(ctx.app);
  await admin.login(ADMIN_EMAIL, ADMIN_PASSWORD);
}

/** Horários livres pela rota do painel. */
async function slots(
  client: StaffClient,
  professionalId: string,
  extra = '',
): Promise<{ status: number; starts: string[] }> {
  const response = await client.request({
    method: 'GET',
    url: `/admin/slots?date=2026-12-15&serviceIds=${CUT}&professionalId=${professionalId}${extra}`,
  });
  return {
    status: response.statusCode,
    starts:
      response.statusCode === 200
        ? response.json().slots.map((slot: { startsAt: string }) => slot.startsAt)
        : [],
  };
}

describe('GET /admin/slots', () => {
  it('ignora a antecedência mínima, para a equipe encaixar quem chegou agora', async () => {
    // Arrange
    await setup();
    ctx.clock.current = at('2026-12-15T11:55Z');

    // Act
    const result = await slots(admin, ANA);

    // Assert
    expect(result.starts[0]).toBe('2026-12-15T12:00:00.000Z');
  });

  it('ao remarcar, não conta o próprio agendamento como ocupado', async () => {
    // Arrange
    await setup();
    const created = await admin.request({
      method: 'POST',
      url: '/admin/bookings',
      payload: {
        serviceIds: [CUT],
        professionalId: ANA,
        startsAt: '2026-12-15T12:00:00.000Z',
        customer: { name: 'Carlos Lima', phone: '11987654321' },
      },
    });
    const id = created.json().booking.id;

    // Act
    const busy = await slots(admin, ANA);
    const moving = await slots(admin, ANA, `&excludeBookingId=${id}`);

    // Assert
    expect(busy.starts).not.toContain('2026-12-15T12:15:00.000Z');
    expect(moving.starts).toContain('2026-12-15T12:15:00.000Z');
  });

  it('deixa o profissional consultar só a própria agenda', async () => {
    // Arrange
    await setup();
    await addStaff(ctx.db, {
      email: 'ana@barbearia.com',
      password: 'senha-da-ana',
      role: 'professional',
      professionalId: ANA,
    });
    const ana = new StaffClient(ctx.app);
    await ana.login('ana@barbearia.com', 'senha-da-ana');

    // Act
    const own = await slots(ana, ANA);
    const other = await slots(ana, BRUNO);

    // Assert
    expect(own.status).toBe(200);
    expect(other.status).toBe(403);
  });
});
