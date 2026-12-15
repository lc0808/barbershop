import { normalizeBrazilianMobile } from '@barbershop/core';
import { DomainError } from './errors.js';
import type { Actor, AdminSettingsRecord, AppLogger, FaqRecord, SettingsAdminStore } from './ports.js';

/** Configurações da barbearia e perguntas frequentes pelo admin. */
export class AdminSettingsService {
  /** Recebe o armazenamento e o logger. */
  constructor(
    private readonly store: SettingsAdminStore,
    private readonly logger: AppLogger,
  ) {}

  /**
   * Só o admin mexe nas configurações (as rotas chamam antes de validar o corpo).
   *
   * @throws DomainError com FORBIDDEN
   */
  assertAdmin(actor: Actor): void {
    if (actor.role === 'admin') return;
    this.logger.warn({ userId: actor.userId, reason: 'FORBIDDEN' }, 'Ação no painel recusada');
    throw new DomainError('FORBIDDEN');
  }

  /**
   * Dados e regras atuais, com o fuso (só leitura).
   *
   * @throws DomainError com FORBIDDEN
   */
  async read(actor: Actor): Promise<AdminSettingsRecord> {
    this.assertAdmin(actor);
    return this.store.readSettings();
  }

  /**
   * Grava dados e regras (menos o fuso); o WhatsApp é normalizado para E.164.
   *
   * @throws DomainError com FORBIDDEN ou INVALID_PHONE
   */
  async update(actor: Actor, input: Omit<AdminSettingsRecord, 'timeZone'>): Promise<AdminSettingsRecord> {
    this.assertAdmin(actor);
    const whatsapp = input.whatsapp ? normalizeBrazilianMobile(input.whatsapp) : null;
    if (input.whatsapp && !whatsapp) throw new DomainError('INVALID_PHONE');
    await this.store.updateSettings({ ...input, whatsapp });
    this.logger.info({ userId: actor.userId }, 'Configurações alteradas');
    return this.store.readSettings();
  }

  /**
   * Perguntas frequentes em ordem.
   *
   * @throws DomainError com FORBIDDEN
   */
  async listFaq(actor: Actor): Promise<FaqRecord[]> {
    this.assertAdmin(actor);
    return this.store.listFaq();
  }

  /**
   * Cria uma pergunta no fim da lista.
   *
   * @throws DomainError com FORBIDDEN
   */
  async createFaq(actor: Actor, item: Omit<FaqRecord, 'id'>): Promise<FaqRecord> {
    this.assertAdmin(actor);
    const id = await this.store.insertFaq(item);
    this.logger.info({ faqId: id }, 'Pergunta alterada');
    return { id, ...item };
  }

  /**
   * Altera uma pergunta.
   *
   * @throws DomainError com FORBIDDEN ou NOT_FOUND
   */
  async updateFaq(actor: Actor, id: string, item: Omit<FaqRecord, 'id'>): Promise<FaqRecord> {
    this.assertAdmin(actor);
    if (!(await this.store.updateFaq(id, item))) throw new DomainError('NOT_FOUND');
    this.logger.info({ faqId: id }, 'Pergunta alterada');
    return { id, ...item };
  }

  /**
   * Exclui uma pergunta.
   *
   * @throws DomainError com FORBIDDEN ou NOT_FOUND
   */
  async deleteFaq(actor: Actor, id: string): Promise<void> {
    this.assertAdmin(actor);
    if (!(await this.store.deleteFaq(id))) throw new DomainError('NOT_FOUND');
    this.logger.info({ faqId: id }, 'Pergunta excluída');
  }

  /**
   * Grava a nova ordem; a lista precisa ter exatamente as perguntas existentes.
   *
   * @throws DomainError com FORBIDDEN ou VALIDATION_ERROR
   */
  async orderFaq(actor: Actor, ids: readonly string[]): Promise<void> {
    this.assertAdmin(actor);
    const current = (await this.store.listFaq()).map((item) => item.id);
    const same =
      ids.length === current.length &&
      new Set(ids).size === ids.length &&
      ids.every((id) => current.includes(id));
    if (!same) throw new DomainError('VALIDATION_ERROR');
    await this.store.orderFaq(ids);
  }
}
