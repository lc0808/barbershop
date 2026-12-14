import { describe, expect, it } from 'vitest';
import { openPglite } from '../../src/infra/db/client.js';
import { seedDemo } from '../../src/infra/db/seed.js';
import { professionals, services, staffUsers } from '../../src/infra/db/schema.js';
import { FakeHasher } from '../support/fakes.js';

describe('seedDemo', () => {
  it('cria a barbearia de demonstração uma única vez', async () => {
    // Arrange
    const { db, close } = await openPglite();

    // Act
    const first = await seedDemo(db, { hasher: new FakeHasher(), devAdmin: true });
    const second = await seedDemo(db, { hasher: new FakeHasher(), devAdmin: true });

    // Assert
    expect([first, second]).toEqual([true, false]);
    expect(await db.select().from(professionals)).toHaveLength(3);
    expect(await db.select().from(services)).toHaveLength(7);
    await close();
  });

  it('cria o admin de teste só quando pedido (fora de produção)', async () => {
    // Arrange
    const dev = await openPglite();
    const prod = await openPglite();

    // Act
    await seedDemo(dev.db, { hasher: new FakeHasher(), devAdmin: true });
    await seedDemo(prod.db, { hasher: new FakeHasher(), devAdmin: false });

    // Assert
    expect(await dev.db.select().from(staffUsers)).toEqual([
      expect.objectContaining({
        email: 'admin@demo.local',
        passwordHash: 'hashed:demo-admin-123',
        role: 'admin',
      }),
    ]);
    expect(await prod.db.select().from(staffUsers)).toHaveLength(0);
    await dev.close();
    await prod.close();
  });
});
