import { describe, expect, it } from 'vitest';
import { openPglite } from '../../src/infra/db/client.js';
import { seedDemo } from '../../src/infra/db/seed.js';
import { professionals, services } from '../../src/infra/db/schema.js';

describe('seedDemo', () => {
  it('cria a barbearia de demonstração uma única vez', async () => {
    // Arrange
    const { db, close } = await openPglite();

    // Act
    const first = await seedDemo(db);
    const second = await seedDemo(db);

    // Assert
    expect([first, second]).toEqual([true, false]);
    expect(await db.select().from(professionals)).toHaveLength(3);
    expect(await db.select().from(services)).toHaveLength(7);
    await close();
  });
});
