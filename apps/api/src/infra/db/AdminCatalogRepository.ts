import { asc, eq, inArray, max } from 'drizzle-orm';
import type {
  AdminProfessionalRecord,
  AdminServiceRecord,
  CatalogAdminStore,
  ProfessionalInput,
  ServiceInput,
} from '../../application/ports.js';
import type { Database } from './client.js';
import {
  professionals,
  professionalServices,
  services,
  staffSessions,
  staffUsers,
  workingHours,
} from './schema.js';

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

/** Colunas da tabela de profissionais a partir do que o admin informa. */
function professionalColumns(professional: ProfessionalInput) {
  return {
    name: professional.name,
    specialty: professional.specialty,
    careerStartYear: professional.careerStartYear,
    instagram: professional.instagram,
    active: professional.active,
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

  /** Diz se todos os ids são de serviços cadastrados. */
  async servicesExist(ids: readonly string[]): Promise<boolean> {
    if (ids.length === 0) return true;
    const found = await this.db
      .select({ id: services.id })
      .from(services)
      .where(inArray(services.id, [...ids]));
    return found.length === new Set(ids).size;
  }

  /** Todos os profissionais, na ordem do site, com serviços (na ordem do catálogo), horários e acesso. */
  async listProfessionals(): Promise<AdminProfessionalRecord[]> {
    const [rows, links, hours, access] = await Promise.all([
      this.db.select().from(professionals).orderBy(asc(professionals.sortOrder), asc(professionals.name)),
      this.db
        .select({
          professionalId: professionalServices.professionalId,
          serviceId: professionalServices.serviceId,
        })
        .from(professionalServices)
        .innerJoin(services, eq(services.id, professionalServices.serviceId))
        .orderBy(asc(services.sortOrder), asc(services.name)),
      this.db.selectDistinct({ professionalId: workingHours.professionalId }).from(workingHours),
      this.db
        .select({
          professionalId: staffUsers.professionalId,
          userId: staffUsers.id,
          email: staffUsers.email,
          active: staffUsers.active,
        })
        .from(staffUsers),
    ]);
    return rows.map((row) => {
      const login = access.find((item) => item.professionalId === row.id);
      return {
        id: row.id,
        name: row.name,
        photoUrl: row.photoUrl,
        specialty: row.specialty,
        careerStartYear: row.careerStartYear,
        instagram: row.instagram,
        active: row.active,
        sortOrder: row.sortOrder,
        serviceIds: links.filter((link) => link.professionalId === row.id).map((link) => link.serviceId),
        hasHours: hours.some((item) => item.professionalId === row.id),
        access: login ? { userId: login.userId, email: login.email, active: login.active } : null,
      };
    });
  }

  /**
   * Grava o profissional no fim da ordem, com os serviços que faz, numa transação.
   *
   * @throws Error se o banco não devolver o id
   */
  async insertProfessional(professional: ProfessionalInput): Promise<string> {
    return this.db.transaction(async (tx) => {
      const [last] = await tx.select({ value: max(professionals.sortOrder) }).from(professionals);
      const [row] = await tx
        .insert(professionals)
        .values({ ...professionalColumns(professional), sortOrder: (last?.value ?? 0) + 1 })
        .returning({ id: professionals.id });
      if (!row) throw new Error('Profissional não gravado');
      if (professional.serviceIds.length > 0)
        await tx
          .insert(professionalServices)
          .values(professional.serviceIds.map((serviceId) => ({ professionalId: row.id, serviceId })));
      return row.id;
    });
  }

  /**
   * Altera o profissional e troca os serviços numa transação; ao desativar, desativa o acesso dele e encerra as
   * sessões. `false` se ele não existe.
   */
  async updateProfessional(id: string, professional: ProfessionalInput): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const updated = await tx
        .update(professionals)
        .set(professionalColumns(professional))
        .where(eq(professionals.id, id))
        .returning({ id: professionals.id });
      if (updated.length === 0) return false;
      await tx.delete(professionalServices).where(eq(professionalServices.professionalId, id));
      if (professional.serviceIds.length > 0)
        await tx
          .insert(professionalServices)
          .values(professional.serviceIds.map((serviceId) => ({ professionalId: id, serviceId })));
      if (!professional.active) {
        const users = await tx
          .update(staffUsers)
          .set({ active: false })
          .where(eq(staffUsers.professionalId, id))
          .returning({ id: staffUsers.id });
        if (users.length > 0)
          await tx.delete(staffSessions).where(
            inArray(
              staffSessions.userId,
              users.map((user) => user.id),
            ),
          );
      }
      return true;
    });
  }

  /** Grava a posição de cada profissional conforme a lista. */
  async orderProfessionals(ids: readonly string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const [index, id] of ids.entries())
        await tx
          .update(professionals)
          .set({ sortOrder: index + 1 })
          .where(eq(professionals.id, id));
    });
  }
}
