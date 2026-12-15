import { asc, eq, max } from 'drizzle-orm';
import type { AdminSettingsRecord, FaqRecord, SettingsAdminStore } from '../../application/ports.js';
import type { Database } from './client.js';
import { businessSettings, faqItems } from './schema.js';

/** Configurações e perguntas frequentes no Postgres. */
export class AdminSettingsRepository implements SettingsAdminStore {
  /** Recebe a conexão Drizzle. */
  constructor(private readonly db: Database) {}

  /**
   * Linha única de configurações.
   *
   * @throws Error se o estabelecimento ainda não foi configurado
   */
  async readSettings(): Promise<AdminSettingsRecord> {
    const [row] = await this.db.select().from(businessSettings).where(eq(businessSettings.id, 1));
    if (!row) throw new Error('Estabelecimento não configurado');
    return {
      name: row.name,
      timeZone: row.timeZone,
      whatsapp: row.whatsapp,
      instagram: row.instagram,
      addressLine: row.addressLine,
      city: row.city,
      addressReference: row.addressReference,
      parking: row.parking,
      latitude: row.latitude,
      longitude: row.longitude,
      paymentMethods: row.paymentMethods,
      amenities: row.amenities,
      lateToleranceMin: row.lateToleranceMin,
      googleRating: row.googleRating,
      googleReviewCount: row.googleReviewCount,
      googleReviewsUrl: row.googleReviewsUrl,
      slotStepMin: row.slotStepMin,
      leadTimeMin: row.leadTimeMin,
      horizonDays: row.horizonDays,
      bufferMin: row.bufferMin,
      maxActiveBookingsPerPhone: row.maxActiveBookingsPerPhone,
      changeCutoffMin: row.changeCutoffMin,
    };
  }

  /** Grava dados e regras (o fuso não muda por aqui). */
  async updateSettings(settings: Omit<AdminSettingsRecord, 'timeZone'>): Promise<void> {
    await this.db.update(businessSettings).set(settings).where(eq(businessSettings.id, 1));
  }

  /** Perguntas em ordem. */
  async listFaq(): Promise<FaqRecord[]> {
    return this.db
      .select({ id: faqItems.id, question: faqItems.question, answer: faqItems.answer })
      .from(faqItems)
      .orderBy(asc(faqItems.sortOrder), asc(faqItems.question));
  }

  /**
   * Grava a pergunta no fim da lista.
   *
   * @throws Error se o banco não devolver o id
   */
  async insertFaq(item: Omit<FaqRecord, 'id'>): Promise<string> {
    return this.db.transaction(async (tx) => {
      const [last] = await tx.select({ value: max(faqItems.sortOrder) }).from(faqItems);
      const [row] = await tx
        .insert(faqItems)
        .values({ ...item, sortOrder: (last?.value ?? 0) + 1 })
        .returning({ id: faqItems.id });
      if (!row) throw new Error('Pergunta não gravada');
      return row.id;
    });
  }

  /** Altera a pergunta; `false` se ela não existe. */
  async updateFaq(id: string, item: Omit<FaqRecord, 'id'>): Promise<boolean> {
    const rows = await this.db
      .update(faqItems)
      .set(item)
      .where(eq(faqItems.id, id))
      .returning({ id: faqItems.id });
    return rows.length > 0;
  }

  /** Exclui a pergunta; `false` se ela não existe. */
  async deleteFaq(id: string): Promise<boolean> {
    const rows = await this.db.delete(faqItems).where(eq(faqItems.id, id)).returning({ id: faqItems.id });
    return rows.length > 0;
  }

  /** Grava a posição de cada pergunta conforme a lista. */
  async orderFaq(ids: readonly string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const [index, id] of ids.entries())
        await tx
          .update(faqItems)
          .set({ sortOrder: index + 1 })
          .where(eq(faqItems.id, id));
    });
  }
}
