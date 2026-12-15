import { afterEach, describe, expect, it } from 'vitest';
import { ADMIN_EMAIL, ADMIN_PASSWORD, addStaff, sidFrom, StaffClient } from '../support/staff.js';
import { createTestApp, SITE_ORIGIN, type TestApp } from '../support/testApp.js';

let ctx: TestApp;

afterEach(async () => {
  await ctx.close();
});

/** Sobe a API com um admin cadastrado e devolve um cliente do painel. */
async function setup(options: { loginRateLimitMax?: number } = {}): Promise<StaffClient> {
  ctx = await createTestApp(options);
  await addStaff(ctx.db, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: 'admin' });
  return new StaffClient(ctx.app);
}

describe('POST /admin/auth/login', () => {
  it('abre a sessão com cookie httpOnly e SameSite=Lax e devolve o usuário', async () => {
    // Arrange
    const client = await setup();

    // Act
    const response = await client.login('Dono@Barbearia.com', ADMIN_PASSWORD);

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      user: {
        id: expect.any(String),
        email: ADMIN_EMAIL,
        role: 'admin',
        professionalId: null,
        name: ADMIN_EMAIL,
      },
    });
    const cookie = response.cookies.find((item) => item.name === 'sid');
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });
    expect(cookie?.maxAge).toBe(14 * 24 * 60 * 60);
  });

  it('recusa senha errada com INVALID_CREDENTIALS, sem cookie e sem logar a senha', async () => {
    // Arrange
    const client = await setup();

    // Act
    const response = await client.login(ADMIN_EMAIL, 'senha-errada');

    // Assert
    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ error: { code: 'INVALID_CREDENTIALS' } });
    expect(sidFrom(response)).toBeUndefined();
    expect(ctx.logs.join('')).not.toContain('senha-errada');
    expect(ctx.logs.join('')).toContain('Login recusado');
  });

  it('recusa corpo inválido com VALIDATION_ERROR', async () => {
    // Arrange
    const client = await setup();

    // Act
    const response = await client.request({
      method: 'POST',
      url: '/admin/auth/login',
      payload: { email: 'x' },
    });

    // Assert
    expect(response.json()).toEqual({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('atrás de proxy, o limite de login é por visitante (x-forwarded-for)', async () => {
    // Arrange
    ctx = await createTestApp({ loginRateLimitMax: 2, trustProxy: true });
    const attempt = (ip: string) =>
      ctx.app.inject({
        method: 'POST',
        url: '/admin/auth/login',
        headers: { origin: SITE_ORIGIN, 'x-forwarded-for': ip },
        payload: { email: ADMIN_EMAIL, password: 'errada' },
      });
    await attempt('203.0.113.1');
    await attempt('203.0.113.1');

    // Act
    const blocked = await attempt('203.0.113.1');
    const other = await attempt('203.0.113.2');

    // Assert
    expect(blocked.statusCode).toBe(429);
    expect(other.statusCode).toBe(401);
  });

  it('limita tentativas de login por minuto', async () => {
    // Arrange
    const client = await setup({ loginRateLimitMax: 5 });
    for (let attempt = 0; attempt < 5; attempt += 1) await client.login(ADMIN_EMAIL, 'errada');

    // Act
    const response = await client.login(ADMIN_EMAIL, ADMIN_PASSWORD);

    // Assert
    expect(response.statusCode).toBe(429);
    expect(response.json()).toEqual({ error: { code: 'RATE_LIMITED' } });
  });
});

describe('GET /admin/auth/me', () => {
  it('devolve o usuário com sessão e 401 sem ela', async () => {
    // Arrange
    const client = await setup();
    const anonymous = await client.request({ method: 'GET', url: '/admin/auth/me' });
    await client.login(ADMIN_EMAIL, ADMIN_PASSWORD);

    // Act
    const response = await client.request({ method: 'GET', url: '/admin/auth/me' });

    // Assert
    expect(anonymous.statusCode).toBe(401);
    expect(anonymous.json()).toEqual({ error: { code: 'UNAUTHENTICATED' } });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ user: { email: ADMIN_EMAIL, role: 'admin' } });
  });
});

describe('POST /admin/auth/logout', () => {
  it('encerra a sessão atual e apaga o cookie', async () => {
    // Arrange
    const client = await setup();
    await client.login(ADMIN_EMAIL, ADMIN_PASSWORD);

    // Act
    const response = await client.request({ method: 'POST', url: '/admin/auth/logout' });

    // Assert
    expect(response.statusCode).toBe(204);
    expect(response.cookies.find((item) => item.name === 'sid')?.value).toBe('');
    expect((await client.request({ method: 'GET', url: '/admin/auth/me' })).statusCode).toBe(401);
  });

  it('com all=1 encerra também as sessões de outros aparelhos', async () => {
    // Arrange
    const phone = await setup();
    const laptop = new StaffClient(ctx.app);
    await phone.login(ADMIN_EMAIL, ADMIN_PASSWORD);
    await laptop.login(ADMIN_EMAIL, ADMIN_PASSWORD);

    // Act
    await phone.request({ method: 'POST', url: '/admin/auth/logout?all=1' });

    // Assert
    expect((await laptop.request({ method: 'GET', url: '/admin/auth/me' })).statusCode).toBe(401);
  });
});

describe('proteção do painel', () => {
  it('recusa mudança vinda de outro site com FORBIDDEN', async () => {
    // Arrange
    const client = await setup();

    // Act
    const foreign = await client.request({
      method: 'POST',
      url: '/admin/auth/login',
      payload: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
      headers: { origin: 'https://golpe.example' },
    });
    const missing = await ctx.app.inject({
      method: 'POST',
      url: '/admin/auth/login',
      payload: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });

    // Assert
    expect(foreign.statusCode).toBe(403);
    expect(foreign.json()).toEqual({ error: { code: 'FORBIDDEN' } });
    expect(missing.statusCode).toBe(403);
    expect(sidFrom(foreign)).toBeUndefined();
  });

  it('a rota pública continua aceitando chamadas sem Origin', async () => {
    // Arrange
    await setup();

    // Act
    const response = await ctx.app.inject({ method: 'GET', url: '/public/business' });

    // Assert
    expect(response.statusCode).toBe(200);
  });
});
