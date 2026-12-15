import { DomainError } from './errors.js';
import type {
  Actor,
  AppLogger,
  PasswordHasher,
  RandomSource,
  StaffAdminStore,
  StaffMemberRecord,
  StaffRole,
} from './ports.js';
import { deactivationIssue, temporaryPassword } from './staffRules.js';

/** Acessos da equipe pelo admin: criar login, redefinir senha, ativar e desativar. */
export class AdminStaffService {
  /** Recebe os acessos, o hash de senha, o sorteio e o logger. */
  constructor(
    private readonly store: StaffAdminStore,
    private readonly hasher: PasswordHasher,
    private readonly random: RandomSource,
    private readonly logger: AppLogger,
  ) {}

  /**
   * Só o admin mantém acessos (as rotas chamam antes de validar o corpo).
   *
   * @throws DomainError com FORBIDDEN
   */
  assertAdmin(actor: Actor): void {
    if (actor.role === 'admin') return;
    this.logger.warn({ userId: actor.userId, reason: 'FORBIDDEN' }, 'Ação no painel recusada');
    throw new DomainError('FORBIDDEN');
  }

  /**
   * Todos os acessos.
   *
   * @throws DomainError com FORBIDDEN
   */
  async list(actor: Actor): Promise<StaffMemberRecord[]> {
    this.assertAdmin(actor);
    return this.store.listStaff();
  }

  /**
   * Cria um login com senha provisória (devolvida só aqui, nunca logada).
   *
   * @throws DomainError com FORBIDDEN, EMAIL_TAKEN, PROFESSIONAL_NOT_FOUND ou ACCESS_EXISTS
   */
  async create(
    actor: Actor,
    input: { email: string; role: StaffRole; professionalId: string | null },
  ): Promise<{ user: StaffMemberRecord; temporaryPassword: string }> {
    this.assertAdmin(actor);
    if (await this.store.emailTaken(input.email)) throw new DomainError('EMAIL_TAKEN');
    if (input.professionalId) await this.assertProfessionalWithoutAccess(input.professionalId);
    const password = temporaryPassword((max) => this.random.pick(max));
    const id = await this.store.insertUser({ ...input, passwordHash: await this.hasher.hash(password) });
    this.logger.info({ userId: id, role: input.role }, 'Acesso criado');
    return { user: await this.read(id), temporaryPassword: password };
  }

  /**
   * Gera nova senha provisória e encerra as sessões do usuário.
   *
   * @throws DomainError com FORBIDDEN ou NOT_FOUND
   */
  async resetPassword(actor: Actor, id: string): Promise<string> {
    this.assertAdmin(actor);
    await this.read(id);
    const password = temporaryPassword((max) => this.random.pick(max));
    await this.store.setPassword(id, await this.hasher.hash(password));
    this.logger.info({ userId: id }, 'Senha redefinida');
    return password;
  }

  /**
   * Ativa ou desativa o acesso; desativar encerra as sessões.
   *
   * @throws DomainError com FORBIDDEN, NOT_FOUND, LAST_ADMIN ou PROFESSIONAL_NOT_FOUND
   */
  async setActive(actor: Actor, id: string, active: boolean): Promise<StaffMemberRecord> {
    this.assertAdmin(actor);
    const target = await this.read(id);
    if (!active && deactivationIssue(await this.store.listStaff(), actor.userId, id))
      throw new DomainError('LAST_ADMIN');
    if (
      active &&
      target.professionalId &&
      (await this.store.professionalActive(target.professionalId)) !== true
    )
      throw new DomainError('PROFESSIONAL_NOT_FOUND');
    await this.store.setActive(id, active);
    this.logger.info({ userId: id, active }, active ? 'Acesso reativado' : 'Acesso desativado');
    return this.read(id);
  }

  /**
   * O profissional precisa existir, estar ativo e ainda não ter login.
   *
   * @throws DomainError com PROFESSIONAL_NOT_FOUND ou ACCESS_EXISTS
   */
  private async assertProfessionalWithoutAccess(professionalId: string): Promise<void> {
    if ((await this.store.professionalActive(professionalId)) !== true)
      throw new DomainError('PROFESSIONAL_NOT_FOUND');
    const staff = await this.store.listStaff();
    if (staff.some((user) => user.professionalId === professionalId)) throw new DomainError('ACCESS_EXISTS');
  }

  /**
   * Relê um acesso pelo id.
   *
   * @throws DomainError com NOT_FOUND
   */
  private async read(id: string): Promise<StaffMemberRecord> {
    const found = (await this.store.listStaff()).find((user) => user.id === id);
    if (!found) throw new DomainError('NOT_FOUND');
    return found;
  }
}
