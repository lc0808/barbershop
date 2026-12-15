import { comboIssue } from './catalogRules.js';
import { DomainError } from './errors.js';
import type { Actor, AdminServiceRecord, AppLogger, CatalogAdminStore, ServiceInput } from './ports.js';

/** Catálogo pelo admin: listar, criar, alterar e ordenar serviços. */
export class AdminCatalogService {
  /** Recebe o armazenamento do catálogo e o logger. */
  constructor(
    private readonly store: CatalogAdminStore,
    private readonly logger: AppLogger,
  ) {}

  /**
   * Todos os serviços (ativos e inativos), na ordem do site.
   *
   * @throws DomainError com FORBIDDEN
   */
  async listServices(actor: Actor): Promise<AdminServiceRecord[]> {
    this.assertAdmin(actor);
    return this.store.listServices();
  }

  /**
   * Cria um serviço no fim da ordem.
   *
   * @throws DomainError com FORBIDDEN, INVALID_COMBO ou PROFESSIONAL_NOT_FOUND
   */
  async createService(actor: Actor, input: Omit<ServiceInput, 'active'>): Promise<AdminServiceRecord> {
    this.assertAdmin(actor);
    const service = { ...input, active: true };
    await this.validate(service);
    const id = await this.store.insertService(service);
    this.logger.info({ serviceId: id }, 'Serviço criado');
    return this.read(id);
  }

  /**
   * Altera um serviço; desativar parte de um combo ativo é recusado.
   *
   * @throws DomainError com FORBIDDEN, NOT_FOUND, INVALID_COMBO ou PROFESSIONAL_NOT_FOUND
   */
  async updateService(actor: Actor, id: string, input: ServiceInput): Promise<AdminServiceRecord> {
    this.assertAdmin(actor);
    const catalog = await this.store.listServices();
    if (!catalog.some((service) => service.id === id)) throw new DomainError('NOT_FOUND');
    const usedByActiveCombo = catalog.some((service) => service.active && service.comboOf.includes(id));
    if (!input.active && usedByActiveCombo) throw new DomainError('INVALID_COMBO');
    await this.validate(input, id, catalog);
    await this.store.updateService(id, input);
    this.logger.info({ serviceId: id, active: input.active }, 'Serviço alterado');
    return this.read(id);
  }

  /**
   * Grava a nova ordem; a lista precisa ter exatamente os serviços existentes.
   *
   * @throws DomainError com FORBIDDEN ou VALIDATION_ERROR
   */
  async orderServices(actor: Actor, ids: readonly string[]): Promise<void> {
    this.assertAdmin(actor);
    const current = (await this.store.listServices()).map((service) => service.id);
    const same =
      ids.length === current.length &&
      new Set(ids).size === ids.length &&
      ids.every((id) => current.includes(id));
    if (!same) throw new DomainError('VALIDATION_ERROR');
    await this.store.orderServices(ids);
    this.logger.info({ count: ids.length }, 'Ordem dos serviços alterada');
  }

  /**
   * Confere combo e profissionais.
   *
   * @throws DomainError com INVALID_COMBO ou PROFESSIONAL_NOT_FOUND
   */
  private async validate(
    service: ServiceInput,
    selfId?: string,
    catalog?: AdminServiceRecord[],
  ): Promise<void> {
    const services = catalog ?? (await this.store.listServices());
    if (comboIssue(service.comboOf, services, selfId)) throw new DomainError('INVALID_COMBO');
    if (!(await this.store.professionalsExist(service.professionalIds)))
      throw new DomainError('PROFESSIONAL_NOT_FOUND');
  }

  /**
   * Relê um serviço pelo id.
   *
   * @throws DomainError com NOT_FOUND
   */
  private async read(id: string): Promise<AdminServiceRecord> {
    const found = (await this.store.listServices()).find((service) => service.id === id);
    if (!found) throw new DomainError('NOT_FOUND');
    return found;
  }

  /**
   * Só o admin mantém o catálogo (as rotas chamam antes de validar o corpo, para responder 403 e não 400).
   *
   * @throws DomainError com FORBIDDEN
   */
  assertAdmin(actor: Actor): void {
    if (actor.role === 'admin') return;
    this.logger.warn({ userId: actor.userId, reason: 'FORBIDDEN' }, 'Ação no painel recusada');
    throw new DomainError('FORBIDDEN');
  }
}
