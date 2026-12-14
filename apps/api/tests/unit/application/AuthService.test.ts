import { beforeEach, describe, expect, it } from 'vitest';
import { AuthService, SESSION_TTL_MS } from '../../../src/application/AuthService.js';
import { FakeClock, FakeHasher, FakeTokens, MemoryLogger, MemoryStaffStore } from '../../support/fakes.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-14T12:00:00Z');

let store: MemoryStaffStore;
let hasher: FakeHasher;
let clock: FakeClock;
let auth: AuthService;

beforeEach(() => {
  store = new MemoryStaffStore();
  hasher = new FakeHasher();
  clock = new FakeClock(NOW);
  auth = new AuthService(store, hasher, new FakeTokens(), clock, new MemoryLogger());
  store.addUser({ id: 'u1', email: 'dono@barbearia.com', passwordHash: 'hashed:segredo-123', role: 'admin' });
});

describe('AuthService.login', () => {
  it('entra com e-mail em qualquer caixa, grava só o hash do token e devolve o usuário', async () => {
    // Act
    const result = await auth.login('Dono@Barbearia.com', 'segredo-123');

    // Assert
    expect(result.token).toBe('token-1');
    expect(result.user).toMatchObject({ id: 'u1', email: 'dono@barbearia.com', role: 'admin' });
    expect(store.sessions).toEqual([
      expect.objectContaining({ userId: 'u1', tokenHash: 'hash:token-1', expiresAt: NOW + SESSION_TTL_MS }),
    ]);
  });

  it('dá o mesmo erro para senha errada e e-mail inexistente, conferindo hash nos dois casos', async () => {
    // Act + Assert
    await expect(auth.login('dono@barbearia.com', 'errada')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    await expect(auth.login('ninguem@barbearia.com', 'errada')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    expect(hasher.verifyCalls).toBe(2);
    expect(store.sessions).toHaveLength(0);
  });

  it('recusa usuário desativado', async () => {
    // Arrange
    store.deactivate('u1');

    // Act + Assert
    await expect(auth.login('dono@barbearia.com', 'segredo-123')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
  });
});

describe('AuthService.authenticate', () => {
  it('devolve quem está logado', async () => {
    // Arrange
    const { token } = await auth.login('dono@barbearia.com', 'segredo-123');

    // Act
    const actor = await auth.authenticate(token);

    // Assert
    expect(actor).toEqual({ userId: 'u1', role: 'admin', professionalId: null });
  });

  it('renova a validade quando a sessão é usada depois de um dia', async () => {
    // Arrange
    const { token } = await auth.login('dono@barbearia.com', 'segredo-123');
    clock.current = NOW + DAY_MS + 1;

    // Act
    await auth.authenticate(token);

    // Assert
    expect(store.sessions[0]?.expiresAt).toBe(NOW + DAY_MS + 1 + SESSION_TTL_MS);
  });

  it('não regrava a sessão a cada uso dentro do mesmo dia', async () => {
    // Arrange
    const { token } = await auth.login('dono@barbearia.com', 'segredo-123');
    clock.current = NOW + 60_000;

    // Act
    await auth.authenticate(token);

    // Assert
    expect(store.sessions[0]?.expiresAt).toBe(NOW + SESSION_TTL_MS);
  });

  it('recusa e apaga sessão expirada', async () => {
    // Arrange
    const { token } = await auth.login('dono@barbearia.com', 'segredo-123');
    clock.current = NOW + SESSION_TTL_MS;

    // Act + Assert
    await expect(auth.authenticate(token)).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(store.sessions).toHaveLength(0);
  });

  it('recusa token desconhecido, vazio e de usuário desativado', async () => {
    // Arrange
    const { token } = await auth.login('dono@barbearia.com', 'segredo-123');
    store.deactivate('u1');

    // Act + Assert
    await expect(auth.authenticate('outro')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    await expect(auth.authenticate(undefined)).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    await expect(auth.authenticate(token)).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
  });
});

describe('AuthService.logout', () => {
  it('encerra a sessão atual ou todas as do usuário', async () => {
    // Arrange
    const first = await auth.login('dono@barbearia.com', 'segredo-123');
    await auth.login('dono@barbearia.com', 'segredo-123');
    const third = await auth.login('dono@barbearia.com', 'segredo-123');

    // Act
    await auth.logout(first.token, false);

    // Assert
    expect(store.sessions).toHaveLength(2);

    // Act
    await auth.logout(third.token, true);

    // Assert
    expect(store.sessions).toHaveLength(0);
  });
});
