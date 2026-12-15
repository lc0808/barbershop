import { asc, eq, inArray, max } from 'drizzle-orm';
import type { AdminServiceRecord, CatalogAdminStore, ServiceInput } from '../../application/ports.js';
import type { Database } from './client.js';
import { professionals, professionalServices, services } from './schema.js';

/** Colunas da tabela de serviços a partir do que o admin informa. */
function serviceColumns(service: ServiceInput) {
  return {
    name: service.name,
    description: service.description,
    durationMin: service.durationMin,
    priceCents: service.priceCents,
    active: service.active,
    category: service.category,
    includes: service.includes,
    popular: service.popular,
    comboOf: service.comboOf,
  };
}

/** Catálogo do admin no Postgres. */
export class AdminCatalogRepository implements CatalogAdminStore {
  /** Recebe a conexão Drizzle. */
  constructor(private readonly db: Database) {}

  /** Todos os serviços, na ordem do site, com os profissionais que fazem cada um (na ordem da equipe). */
  async listServices(): Promise<AdminServiceRecord[]> {
    const [rows, links] = await Promise.all([
      this.db.select().from(services).orderBy(asc(services.sortOrder), asc(services.name)),
      this.db
        .select({
          serviceId: professionalServices.serviceId,
          professionalId: professionalServices.professionalId,
        })
        .from(professionalServices)
        .innerJoin(professionals, eq(professionals.id, professionalServices.professionalId))
        .orderBy(asc(professionals.sortOrder), asc(professionals.name)),
    ]);
    return rows.map((row) => ({
      ...row,
      professionalIds: links.filter((link) => link.serviceId === row.id).map((link) => link.professionalId),
    }));
  }

  /**
   * Grava o serviço no fim da ordem, com quem faz, numa transação.
   *
   * @throws Error se o banco não devolver o id
   */
  async insertService(service: ServiceInput): Promise<string> {
    return this.db.transaction(async (tx) => {
      const [last] = await tx.select({ value: max(services.sortOrder) }).from(services);
      const [row] = await tx
        .insert(services)
        .values({ ...serviceColumns(service), sortOrder: (last?.value ?? 0) + 1 })
        .returning({ id: services.id });
      if (!row) throw new Error('Serviço não gravado');
      if (service.professionalIds.length > 0)
        await tx
          .insert(professionalServices)
          .values(service.professionalIds.map((professionalId) => ({ professionalId, serviceId: row.id })));
      return row.id;
    });
  }

  /** Altera o serviço e troca quem faz, numa transação; `false` se ele não existe. */
  async updateService(id: string, service: ServiceInput): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const updated = await tx
        .update(services)
        .set(serviceColumns(service))
        .where(eq(services.id, id))
        .returning({ id: services.id });
      if (updated.length === 0) return false;
      await tx.delete(professionalServices).where(eq(professionalServices.serviceId, id));
      if (service.professionalIds.length > 0)
        await tx
          .insert(professionalServices)
          .values(service.professionalIds.map((professionalId) => ({ professionalId, serviceId: id })));
      return true;
    });
  }

  /** Grava a posição de cada serviço conforme a lista. */
  async orderServices(ids: readonly string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const [index, id] of ids.entries())
        await tx
          .update(services)
          .set({ sortOrder: index + 1 })
          .where(eq(services.id, id));
    });
  }

  /** Diz se todos os ids são de profissionais cadastrados. */
  async professionalsExist(ids: readonly string[]): Promise<boolean> {
    if (ids.length === 0) return true;
    const found = await this.db
      .select({ id: professionals.id })
      .from(professionals)
      .where(inArray(professionals.id, [...ids]));
    return found.length === new Set(ids).size;
  }
}
