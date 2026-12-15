import { afterEach, describe, expect, it } from 'vitest';
import { ADMIN_EMAIL, ADMIN_PASSWORD, addStaff, StaffClient } from '../support/staff.js';
import { ANA, BRUNO } from '../support/scenario.js';
import { createTestApp, type TestApp } from '../support/testApp.js';

const MISSING = '00000000-0000-4000-8000-000000000000';

let ctx: TestApp;
let admin: StaffClient;
let ana: StaffClient;
let anaUserId: string;
let adminUserId: string;

afterEach(async () => {
  await ctx.close();
});

/** Sobe a API com o admin e a profissional Ana logados. */
async function setup(): Promise<void> {
  ctx = await createTestApp();
  adminUserId = await addStaff(ctx.db, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: 'admin' });
  anaUserId = await addStaff(ctx.db, {
    email: 'ana@barbearia.com',
    password: 'senha-da-ana',
    role: 'professional',
    professionalId: ANA,
  });
  admin = new StaffClient(ctx.app);
  ana = new StaffClient(ctx.app);
  await admin.login(ADMIN_EMAIL, ADMIN_PASSWORD);
  await ana.login('ana@barbearia.com', 'senha-da-ana');
}

describe('GET /admin/staff', () => {
  it('lista os acessos com papel, nome e situação, sem hash', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'GET', url: '/admin/staff' });

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json().staff).toEqual(
      expect.arrayContaining([
        {
          id: adminUserId,
          email: ADMIN_EMAIL,
          role: 'admin',
          professionalId: null,
          name: ADMIN_EMAIL,
          active: true,
        },
        {
          id: anaUserId,
          email: 'ana@barbearia.com',
          role: 'professional',
          professionalId: ANA,
          name: 'Ana',
          active: true,
        },
      ]),
    );
    expect(response.body).not.toContain('argon2');
  });
});

describe('POST /admin/staff', () => {
  it('cria acesso de profissional; a senha provisória vem uma vez e funciona no login', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'POST',
      url: '/admin/staff',
      payload: { email: 'Bruno@Barbearia.com', role: 'professional', professionalId: BRUNO },
    });

    // Assert
    expect(response.statusCode).toBe(201);
    const { user, temporaryPassword } = response.json();
    expect(user).toMatchObject({
      email: 'bruno@barbearia.com',
      role: 'professional',
      professionalId: BRUNO,
      name: 'Bruno',
      active: true,
    });
    expect(temporaryPassword).toHaveLength(16);
    expect((await new StaffClient(ctx.app).login('bruno@barbearia.com', temporaryPassword)).statusCode).toBe(
      200,
    );
    expect(ctx.logs.join('')).toContain('Acesso criado');
    expect(ctx.logs.join('')).not.toContain(temporaryPassword);
  });

  it('cria outro admin', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'POST',
      url: '/admin/staff',
      payload: { email: 'socio@barbearia.com', role: 'admin' },
    });

    // Assert
    expect(response.json().user).toMatchObject({ role: 'admin', professionalId: null });
  });

  it.each([
    ['e-mail inválido', { email: 'nao-e-email', role: 'admin' }],
    ['profissional sem professionalId', { email: 'x@barbearia.com', role: 'professional' }],
    ['admin com professionalId', { email: 'x@barbearia.com', role: 'admin', professionalId: BRUNO }],
  ])('recusa %s com VALIDATION_ERROR', async (_label, payload) => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'POST', url: '/admin/staff', payload });

    // Assert
    expect(response.statusCode).toBe(400);
  });

  it.each([
    [
      'e-mail já usado (sem diferenciar maiúsculas)',
      { email: 'ANA@barbearia.com', role: 'admin' },
      'EMAIL_TAKEN',
      409,
    ],
    [
      'profissional que já tem acesso',
      { email: 'ana2@barbearia.com', role: 'professional', professionalId: ANA },
      'ACCESS_EXISTS',
      409,
    ],
    [
      'profissional inexistente',
      { email: 'x@barbearia.com', role: 'professional', professionalId: MISSING },
      'PROFESSIONAL_NOT_FOUND',
      404,
    ],
  ])('recusa %s', async (_label, payload, code, status) => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'POST', url: '/admin/staff', payload });

    // Assert
    expect(response.statusCode).toBe(status);
    expect(response.json()).toEqual({ error: { code } });
  });

  it('profissional inativo não ganha acesso', async () => {
    // Arrange
    await setup();
    await admin.request({
      method: 'PUT',
      url: `/admin/professionals/${BRUNO}`,
      payload: { name: 'Bruno', serviceIds: [], active: false },
    });

    // Act
    const response = await admin.request({
      method: 'POST',
      url: '/admin/staff',
      payload: { email: 'b@barbearia.com', role: 'professional', professionalId: BRUNO },
    });

    // Assert
    expect(response.json()).toEqual({ error: { code: 'PROFESSIONAL_NOT_FOUND' } });
  });
});

describe('POST /admin/staff/:id/reset-password', () => {
  it('troca a senha e derruba as sessões abertas', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'POST', url: `/admin/staff/${anaUserId}/reset-password` });

    // Assert
    expect(response.statusCode).toBe(200);
    const { temporaryPassword } = response.json();
    expect((await ana.request({ method: 'GET', url: '/admin/auth/me' })).statusCode).toBe(401);
    expect((await new StaffClient(ctx.app).login('ana@barbearia.com', 'senha-da-ana')).statusCode).toBe(401);
    expect((await new StaffClient(ctx.app).login('ana@barbearia.com', temporaryPassword)).statusCode).toBe(
      200,
    );
    expect(ctx.logs.join('')).not.toContain(temporaryPassword);
  });

  it('id inexistente é NOT_FOUND', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'POST', url: `/admin/staff/${MISSING}/reset-password` });

    // Assert
    expect(response.statusCode).toBe(404);
  });
});

describe('PUT /admin/staff/:id', () => {
  it('desativar derruba a sessão; reativar devolve o login', async () => {
    // Arrange
    await setup();

    // Act
    const off = await admin.request({
      method: 'PUT',
      url: `/admin/staff/${anaUserId}`,
      payload: { active: false },
    });
    const meWhileOff = await ana.request({ method: 'GET', url: '/admin/auth/me' });
    const on = await admin.request({
      method: 'PUT',
      url: `/admin/staff/${anaUserId}`,
      payload: { active: true },
    });

    // Assert
    expect(off.json().user.active).toBe(false);
    expect(meWhileOff.statusCode).toBe(401);
    expect(on.json().user.active).toBe(true);
    expect((await new StaffClient(ctx.app).login('ana@barbearia.com', 'senha-da-ana')).statusCode).toBe(200);
  });

  it('não desativa o próprio acesso (LAST_ADMIN)', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'PUT',
      url: `/admin/staff/${adminUserId}`,
      payload: { active: false },
    });

    // Assert
    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ error: { code: 'LAST_ADMIN' } });
  });

  it('não reativa acesso de profissional inativo', async () => {
    // Arrange
    await setup();
    await admin.request({
      method: 'PUT',
      url: `/admin/professionals/${ANA}`,
      payload: { name: 'Ana', serviceIds: [], active: false },
    });

    // Act
    const response = await admin.request({
      method: 'PUT',
      url: `/admin/staff/${anaUserId}`,
      payload: { active: true },
    });

    // Assert
    expect(response.json()).toEqual({ error: { code: 'PROFESSIONAL_NOT_FOUND' } });
  });
});

describe('permissões', () => {
  it.each([
    ['GET', '/admin/staff'],
    ['POST', '/admin/staff'],
    ['POST', `/admin/staff/${MISSING}/reset-password`],
    ['PUT', `/admin/staff/${MISSING}`],
  ] as const)('%s %s: profissional 403, sem sessão 401', async (method, url) => {
    // Arrange
    await setup();

    // Act
    const asProfessional = await ana.request({ method, url, payload: { active: true } });
    const anonymous = await new StaffClient(ctx.app).request({ method, url, payload: { active: true } });

    // Assert
    expect(asProfessional.statusCode).toBe(403);
    expect(anonymous.statusCode).toBe(401);
  });
});
