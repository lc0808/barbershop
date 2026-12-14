import { z } from 'zod';
import { DomainError } from './errors.js';
import type { AppLogger, PasswordHasher } from './ports.js';

export const MIN_PASSWORD_LENGTH = 8;

const adminInput = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(MIN_PASSWORD_LENGTH).max(200),
});

/** Onde ficam as contas de admin. */
export interface AdminAccounts {
  upsertAdmin(email: string, passwordHash: string): Promise<'created' | 'updated'>;
}

/** Gestão das contas da equipe fora do painel (comando de terminal e seed). */
export class StaffAccountService {
  /** Recebe as contas, o hash de senha e o logger. */
  constructor(
    private readonly accounts: AdminAccounts,
    private readonly hasher: PasswordHasher,
    private readonly logger: AppLogger,
  ) {}

  /**
   * Cria o admin ou, se o e-mail já existe, redefine a senha dele e reativa o acesso.
   *
   * @throws DomainError com VALIDATION_ERROR quando o e-mail é inválido ou a senha tem menos de 8 caracteres
   */
  async ensureAdmin(email: string, password: string): Promise<'created' | 'updated'> {
    const parsed = adminInput.safeParse({ email, password });
    if (!parsed.success) throw new DomainError('VALIDATION_ERROR');
    const result = await this.accounts.upsertAdmin(
      parsed.data.email,
      await this.hasher.hash(parsed.data.password),
    );
    this.logger.info({ result }, 'Conta de admin configurada');
    return result;
  }
}
