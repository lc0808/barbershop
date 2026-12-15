import { asc, eq } from 'drizzle-orm';
import type { WeeklyShiftRecord, WorkingHoursStore } from '../../application/ports.js';
import type { Database } from './client.js';
import { workingHours } from './schema.js';

/** Expediente semanal no Postgres. */
export class WorkingHoursRepository implements WorkingHoursStore {
  /** Recebe a conexão Drizzle. */
  constructor(private readonly db: Database) {}

  /** Turnos da semana do profissional, por dia e horário. */
  weekly(professionalId: string): Promise<WeeklyShiftRecord[]> {
    return this.db
      .select({ weekday: workingHours.weekday, start: workingHours.startTime, end: workingHours.endTime })
      .from(workingHours)
      .where(eq(workingHours.professionalId, professionalId))
      .orderBy(asc(workingHours.weekday), asc(workingHours.startTime));
  }

  /** Apaga a semana do profissional e grava a nova na mesma transação. */
  async replace(professionalId: string, shifts: readonly WeeklyShiftRecord[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.delete(workingHours).where(eq(workingHours.professionalId, professionalId));
      if (shifts.length === 0) return;
      await tx.insert(workingHours).values(
        shifts.map((shift) => ({
          professionalId,
          weekday: shift.weekday,
          startTime: shift.start,
          endTime: shift.end,
        })),
      );
    });
  }
}
