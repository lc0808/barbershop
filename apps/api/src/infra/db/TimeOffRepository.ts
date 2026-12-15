import { and, asc, eq, gt, isNull, or } from 'drizzle-orm';
import type { TimeOffRecord, TimeOffStore } from '../../application/ports.js';
import type { Database } from './client.js';
import { timeOff } from './schema.js';

const COLUMNS = {
  id: timeOff.id,
  professionalId: timeOff.professionalId,
  startsAt: timeOff.startsAt,
  endsAt: timeOff.endsAt,
  reason: timeOff.reason,
};

/** Bloqueios de agenda no Postgres. */
export class TimeOffRepository implements TimeOffStore {
  /** Recebe a conexão Drizzle. */
  constructor(private readonly db: Database) {}

  /** Bloqueios que terminam depois do instante, em ordem de início; com profissional, os dele e os gerais. */
  listEndingAfter(after: number, professionalId: string | null): Promise<TimeOffRecord[]> {
    return this.db
      .select(COLUMNS)
      .from(timeOff)
      .where(
        and(
          gt(timeOff.endsAt, after),
          professionalId
            ? or(eq(timeOff.professionalId, professionalId), isNull(timeOff.professionalId))
            : undefined,
        ),
      )
      .orderBy(asc(timeOff.startsAt));
  }

  /**
   * Grava um bloqueio.
   *
   * @throws Error se o banco não devolver a linha gravada
   */
  async insert(record: Omit<TimeOffRecord, 'id'>): Promise<TimeOffRecord> {
    const [row] = await this.db.insert(timeOff).values(record).returning(COLUMNS);
    if (!row) throw new Error('Bloqueio não gravado');
    return row;
  }

  /** Um bloqueio pelo id. */
  async find(id: string): Promise<TimeOffRecord | null> {
    const [row] = await this.db.select(COLUMNS).from(timeOff).where(eq(timeOff.id, id));
    return row ?? null;
  }

  /** Exclui o bloqueio; `false` se ele não existia. */
  async remove(id: string): Promise<boolean> {
    const rows = await this.db.delete(timeOff).where(eq(timeOff.id, id)).returning({ id: timeOff.id });
    return rows.length > 0;
  }
}
