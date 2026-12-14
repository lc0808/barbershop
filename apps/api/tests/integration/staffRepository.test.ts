import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openPglite, type DatabaseHandle } from '../../src/infra/db/client.js';
import { professionals } from '../../src/infra/db/schema.js';
import { StaffRepository } from '../../src/infra/db/StaffRepository.js';
import { ANA } from '../support/scenario.js';

const T0 = Date.parse('2026-12-14T12:00:00Z');

let handle: DatabaseHandle;
let repo: StaffRepository;

beforeEach(async () => {
  handle = await openPglite();
  repo = new StaffRepository(handle.db);
  await handle.db.insert(professionals).values({ id: ANA, name: 'Ana' });
});

afterEach(async () => {
  await handle.close();
});

describe('StaffRepository', () => {
  it('cria o admin e depois redefine a senha do mesmo e-mail', async () => {
    // Act
    const created = await repo.upsertAdmin('dono@barbearia.com', 'hash-1');
    const updated = await repo.upsertAdmin('dono@barbearia.com', 'hash-2');

    // Assert
    expect(created).toBe('created');
    expect(updated).toBe('updated');
    expect(await repo.findUserByEmail('dono@barbearia.com')).toMatchObject({
      email: 'dono@barbearia.com',
      passwordHash: 'hash-2',
      role: 'admin',
      professionalId: null,
      name: 'dono@barbearia.com',
      active: true,
    });
  });

  it('usa o nome do profissional vinculado e acha o usuário pelo id', async () => {
    // Arrange
    const id = await repo.insertUser({
      email: 'ana@barbearia.com',
      passwordHash: 'h',
      role: 'professional',
      professionalId: ANA,
    });

    // Act
    const user = await repo.findUserById(id);

    // Assert
    expect(user).toMatchObject({ id, role: 'professional', professionalId: ANA, name: 'Ana' });
    expect(await repo.findUserById('00000000-0000-4000-8000-000000000000')).toBeNull();
  });

  it('recusa profissional sem vínculo e e-mail repetido', async () => {
    // Arrange
    await repo.upsertAdmin('dono@barbearia.com', 'h');

    // Act + Assert
    await expect(
      repo.insertUser({
        email: 'x@barbearia.com',
        passwordHash: 'h',
        role: 'professional',
        professionalId: null,
      }),
    ).rejects.toThrow();
    await expect(
      repo.insertUser({
        email: 'dono@barbearia.com',
        passwordHash: 'h',
        role: 'admin',
        professionalId: null,
      }),
    ).rejects.toThrow();
  });

  it('grava, renova e apaga sessões pelo hash do token', async () => {
    // Arrange
    await repo.upsertAdmin('dono@barbearia.com', 'h');
    const user = await repo.findUserByEmail('dono@barbearia.com');
    const userId = user?.id ?? '';
    await repo.createSession({ userId, tokenHash: 'th-1', expiresAt: T0 + 1000, lastSeenAt: T0 });
    await repo.createSession({ userId, tokenHash: 'th-2', expiresAt: T0 + 1000, lastSeenAt: T0 });

    // Act
    const found = await repo.findSession('th-1');
    await repo.touchSession(found?.id ?? '', T0 + 5000, T0 + 10);

    // Assert
    expect(await repo.findSession('th-1')).toMatchObject({
      userId,
      expiresAt: T0 + 5000,
      lastSeenAt: T0 + 10,
    });

    // Act
    await repo.deleteSession(found?.id ?? '');

    // Assert
    expect(await repo.findSession('th-1')).toBeNull();
    expect(await repo.findSession('th-2')).not.toBeNull();

    // Act
    await repo.deleteUserSessions(userId);

    // Assert
    expect(await repo.findSession('th-2')).toBeNull();
  });
});
