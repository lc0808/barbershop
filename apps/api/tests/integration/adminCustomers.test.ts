import { afterEach, describe, expect, it } from 'vitest';
import { ADMIN_EMAIL, ADMIN_PASSWORD, addStaff, StaffClient } from '../support/staff.js';
import { ANA, CUT } from '../support/scenario.js';
import { createTestApp, type TestApp } from '../support/testApp.js';

let ctx: TestApp;
let admin: StaffClient;

afterEach(async () => {
  await ctx.close();
});

/** Sobe a API com o admin logado e um cliente que já agendou pelo site. */
async function setup(): Promise<void> {
  ctx = await createTestApp();
  await addStaff(ctx.db, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: 'admin' });
  admin = new StaffClient(ctx.app);
  await admin.login(ADMIN_EMAIL, ADMIN_PASSWORD);
  await ctx.app.inject({
    method: 'POST',
    url: '/public/bookings',
    payload: {
      serviceIds: [CUT],
      professionalId: ANA,
      startsAt: '2026-12-15T12:00:00.000Z',
      customer: { name: 'Carlos Lima', phone: '11987654321' },
    },
  });
}

/** Consulta o cliente pelo telefone no formato digitado. */
function lookup(client: StaffClient, phone: string) {
  return client.request({ method: 'GET', url: `/admin/customers/lookup?phone=${encodeURIComponent(phone)}` });
}

describe('GET /admin/customers/lookup', () => {
  it('acha o cliente pelo WhatsApp em qualquer formato e devolve só o nome', async () => {
    // Arrange
    await setup();

    // Act
    const response = await lookup(admin, '(11) 98765-4321');

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ customer: { name: 'Carlos Lima' } });
  });

  it('telefone sem cadastro devolve null', async () => {
    // Arrange
    await setup();

    // Act
    const response = await lookup(admin, '11912345678');

    // Assert
    expect(response.json()).toEqual({ customer: null });
  });

  it('telefone inválido é INVALID_PHONE', async () => {
    // Arrange
    await setup();

    // Act
    const response = await lookup(admin, '1234');

    // Assert
    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ error: { code: 'INVALID_PHONE' } });
  });

  it('sem sessão responde 401 e não vaza o nome', async () => {
    // Arrange
    await setup();

    // Act
    const response = await lookup(new StaffClient(ctx.app), '11987654321');

    // Assert
    expect(response.statusCode).toBe(401);
    expect(response.body).not.toContain('Carlos');
  });
});
