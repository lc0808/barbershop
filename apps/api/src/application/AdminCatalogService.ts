import { comboIssue } from './catalogRules.js';
import { DomainError } from './errors.js';
import type {
  Actor,
  AdminAgendaReader,
  AdminProfessionalRecord,
  AdminServiceRecord,
  AgendaBooking,
  AppLogger,
  CatalogAdminStore,
  Clock,
  ProfessionalInput,
  ServiceInput,
} from './ports.js';

const FAR_FUTURE_MS = 400 * 86_400_000;

/** Diz se a lista nova tem exatamente os mesmos ids, sem repetir. */
function sameIds(ids: readonly string[], current: readonly string[]): boolean {
  return (
    ids.length === current.length &&
    new Set(ids).size === ids.length &&
    ids.every((id) => current.includes(id))
  );
}

/** Catálogo pelo admin: serviços e profissionais (listar, criar, alterar, ordenar e desativar). */
export class AdminCatalogService {
  /** Recebe o armazenamento do catálogo, a leitura da agenda (afetados), o relógio e o logger. */
  constructor(
    private readonly store: CatalogAdminStore,
    private readonly agenda: AdminAgendaReader,
    private readonly clock: Clock,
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
   * Todos os profissionais (ativos e inativos), na ordem do site, com serviços, horários e acesso.
   *
   * @throws DomainError com FORBIDDEN
   */
  async listProfessionals(actor: Actor): Promise<AdminProfessionalRecord[]> {
    this.assertAdmin(actor);
    return this.store.listProfessionals();
  }

  /**
   * Cria um profissional ativo, sem horários (só aparece para agendamento depois do expediente).
   *
   * @throws DomainError com FORBIDDEN, VALIDATION_ERROR ou SERVICE_NOT_FOUND
   */
  async createProfessional(
    actor: Actor,
    input: Omit<ProfessionalInput, 'active'>,
  ): Promise<AdminProfessionalRecord> {
    this.assertAdmin(actor);
    const professional = { ...input, active: true };
    await this.validateProfessional(professional);
    const id = await this.store.insertProfessional(professional);
    this.logger.info({ professionalId: id }, 'Profissional criado');
    return this.readProfessional(id);
  }

  /**
   * Agendamentos confirmados futuros do profissional (o que fica sem atendimento ao desativar).
   *
   * @throws DomainError com FORBIDDEN ou NOT_FOUND
   */
  async deactivationPreview(actor: Actor, id: string): Promise<AgendaBooking[]> {
    this.assertAdmin(actor);
    await this.readProfessional(id);
    const now = this.clock.now();
    const upcoming = await this.agenda.confirmedOverlapping({
      from: now,
      to: now + FAR_FUTURE_MS,
      professionalId: id,
    });
    return upcoming.filter((booking) => booking.startsAt >= now);
  }

  /**
   * Altera o profissional; ao desativar, devolve os agendamentos futuros (nenhum é cancelado) e o acesso dele cai junto.
   *
   * @throws DomainError com FORBIDDEN, NOT_FOUND, VALIDATION_ERROR ou SERVICE_NOT_FOUND
   */
  async updateProfessional(
    actor: Actor,
    id: string,
    input: ProfessionalInput,
  ): Promise<{ professional: AdminProfessionalRecord; conflicts: AgendaBooking[] }> {
    this.assertAdmin(actor);
    const current = await this.readProfessional(id);
    await this.validateProfessional(input);
    const conflicts = current.active && !input.active ? await this.deactivationPreview(actor, id) : [];
    await this.store.updateProfessional(id, input);
    this.logger.info(
      { professionalId: id, active: input.active, conflicts: conflicts.length },
      'Profissional alterado',
    );
    return { professional: await this.readProfessional(id), conflicts };
  }

  /**
   * Grava a nova ordem da equipe; a lista precisa ter exatamente os profissionais existentes.
   *
   * @throws DomainError com FORBIDDEN ou VALIDATION_ERROR
   */
  async orderProfessionals(actor: Actor, ids: readonly string[]): Promise<void> {
    this.assertAdmin(actor);
    const current = (await this.store.listProfessionals()).map((person) => person.id);
    if (!sameIds(ids, current)) throw new DomainError('VALIDATION_ERROR');
    await this.store.orderProfessionals(ids);
    this.logger.info({ count: ids.length }, 'Ordem da equipe alterada');
  }

  /**
   * Confere o ano de início (não no futuro) e os serviços.
   *
   * @throws DomainError com VALIDATION_ERROR ou SERVICE_NOT_FOUND
   */
  private async validateProfessional(input: ProfessionalInput): Promise<void> {
    const year = new Date(this.clock.now()).getUTCFullYear();
    if (input.careerStartYear !== null && input.careerStartYear > year)
      throw new DomainError('VALIDATION_ERROR');
    if (!(await this.store.servicesExist(input.serviceIds))) throw new DomainError('SERVICE_NOT_FOUND');
  }

  /**
   * Relê um profissional pelo id.
   *
   * @throws DomainError com NOT_FOUND
   */
  private async readProfessional(id: string): Promise<AdminProfessionalRecord> {
    const found = (await this.store.listProfessionals()).find((person) => person.id === id);
    if (!found) throw new DomainError('NOT_FOUND');
    return found;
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
