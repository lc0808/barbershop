import { describe, expect, it } from 'vitest';
import { Argon2Hasher } from '../../../src/infra/argon2.js';

describe('Argon2Hasher', () => {
  it('confere a senha certa, recusa a errada e não guarda a senha no hash', async () => {
    // Arrange
    const hasher = new Argon2Hasher();

    // Act
    const hash = await hasher.hash('segredo-123');

    // Assert
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(hash).not.toContain('segredo-123');
    expect(await hasher.verify(hash, 'segredo-123')).toBe(true);
    expect(await hasher.verify(hash, 'segredo-124')).toBe(false);
  });

  it('recusa hash malformado sem lançar erro', async () => {
    // Act + Assert
    expect(await new Argon2Hasher().verify('nao-e-hash', 'x')).toBe(false);
  });
});
