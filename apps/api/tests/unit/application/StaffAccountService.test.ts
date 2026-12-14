import { describe, expect, it } from 'vitest';
import { StaffAccountService } from '../../../src/application/StaffAccountService.js';
import { FakeHasher, MemoryLogger } from '../../support/fakes.js';

/** Contas de admin em memória: e-mail → hash. */
class MemoryAdmins {
  readonly hashes = new Map<string, string>();

  /** Cria ou redefine a senha do admin. */
  async upsertAdmin(email: string, passwordHash: string): Promise<'created' | 'updated'> {
    const existed = this.hashes.has(email);
    this.hashes.set(email, passwordHash);
    return existed ? 'updated' : 'created';
  }
}

describe('StaffAccountService.ensureAdmin', () => {
  it('cria o admin com e-mail normalizado e só o hash da senha', async () => {
    // Arrange
    const admins = new MemoryAdmins();
    const logger = new MemoryLogger();
    const service = new StaffAccountService(admins, new FakeHasher(), logger);

    // Act
    const result = await service.ensureAdmin(' Dono@Barbearia.com ', 'senha-forte-1');

    // Assert
    expect(result).toBe('created');
    expect(admins.hashes.get('dono@barbearia.com')).toBe('hashed:senha-forte-1');
    expect(JSON.stringify(logger.entries)).not.toContain('senha-forte-1');
  });

  it('redefine a senha quando o admin já existe', async () => {
    // Arrange
    const admins = new MemoryAdmins();
    const service = new StaffAccountService(admins, new FakeHasher(), new MemoryLogger());
    await service.ensureAdmin('dono@barbearia.com', 'senha-forte-1');

    // Act
    const result = await service.ensureAdmin('dono@barbearia.com', 'senha-forte-2');

    // Assert
    expect(result).toBe('updated');
    expect(admins.hashes.get('dono@barbearia.com')).toBe('hashed:senha-forte-2');
  });

  it('recusa e-mail inválido e senha com menos de 8 caracteres', async () => {
    // Arrange
    const service = new StaffAccountService(new MemoryAdmins(), new FakeHasher(), new MemoryLogger());

    // Act + Assert
    await expect(service.ensureAdmin('dono', 'senha-forte-1')).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
    await expect(service.ensureAdmin('dono@barbearia.com', 'curta')).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
  });
});
