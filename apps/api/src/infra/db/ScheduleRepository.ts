import type { BusyInterval, Instant, WorkingInterval } from '@barbershop/core';
import { and, asc, count, eq, gt, gte, inArray, isNull, lt, ne, or, sql } from 'drizzle-orm';
import type {
  BusinessSettings,
  ProfessionalRecord,
  ScheduleReader,
  ServiceRecord,
} from '../../application/ports.js';
import type { Database } from './client.js';
import {
  bookings,
  businessSettings,
  professionalServices,
  professionals,
  services,
  timeOff,
  workingHours,
} from './schema.js';

/** Leitura da agenda no Postgres (configurações, catálogo, expedientes e ocupações). */
export class ScheduleRepository implements ScheduleReader {
  /** Recebe a conexão Drizzle. */
  constructor(private readonly db: Database) {}

  /**
   * Configurações do estabelecimento (linha única).
   *
   * @throws Error se o estabelecimento ainda não foi configurado (seed não rodou)
   */
  async getSettings(): Promise<BusinessSettings> {
    const [row] = await this.db.select().from(businessSettings).where(eq(businessSettings.id, 1));
    if (!row) throw new Error('Estabelecimento não configurado');
    return row;
  }

  /** Serviços ativos entre os ids pedidos. */
  async findActiveServices(ids: readonly string[]): Promise<ServiceRecord[]> {
    return this.db
      .select({
        id: services.id,
        name: services.name,
        durationMin: services.durationMin,
        priceCents: services.priceCents,
      })
      .from(services)
      .where(and(inArray(services.id, [...ids]), eq(services.active, true)));
  }

  /** Profissional ativo pelo id, ou `null`. */
  async findActiveProfessional(id: string): Promise<ProfessionalRecord | null> {
    const [row] = await this.db
      .select({ id: professionals.id, name: professionals.name, sortOrder: professionals.sortOrder })
      .from(professionals)
      .where(and(eq(professionals.id, id), eq(professionals.active, true)));
    return row ?? null;
  }

  /** Profissionais ativos que fazem todos os serviços pedidos, em ordem de cadastro. */
  async listProfessionalsOffering(serviceIds: readonly string[]): Promise<ProfessionalRecord[]> {
    return this.db
      .select({ id: professionals.id, name: professionals.name, sortOrder: professionals.sortOrder })
      .from(professionals)
      .innerJoin(professionalServices, eq(professionalServices.professionalId, professionals.id))
      .where(and(eq(professionals.active, true), inArray(professionalServices.serviceId, [...serviceIds])))
      .groupBy(professionals.id)
      .having(sql`count(distinct ${professionalServices.serviceId}) = ${serviceIds.length}`)
      .orderBy(asc(professionals.sortOrder), asc(professionals.name));
  }

  /** Intervalos de trabalho do profissional no dia da semana, em ordem. */
  async getWorkingIntervals(professionalId: string, weekday: number): Promise<WorkingInterval[]> {
    return this.db
      .select({ start: workingHours.startTime, end: workingHours.endTime })
      .from(workingHours)
      .where(and(eq(workingHours.professionalId, professionalId), eq(workingHours.weekday, weekday)))
      .orderBy(asc(workingHours.startTime));
  }

  /** Agendamentos ativos (com o intervalo pós-atendimento) e bloqueios que cruzam o período, exceto o agendamento excluído. */
  async getBusy(
    professionalId: string,
    from: Instant,
    to: Instant,
    excludeBookingId?: string,
  ): Promise<BusyInterval[]> {
    const [booked, blocked] = await Promise.all([
      this.db
        .select({ start: bookings.startsAt, end: bookings.occupiedUntil })
        .from(bookings)
        .where(
          and(
            eq(bookings.professionalId, professionalId),
            ne(bookings.status, 'cancelled'),
            excludeBookingId ? ne(bookings.id, excludeBookingId) : undefined,
            lt(bookings.startsAt, to),
            gt(bookings.occupiedUntil, from),
          ),
        ),
      this.db
        .select({ start: timeOff.startsAt, end: timeOff.endsAt })
        .from(timeOff)
        .where(
          and(
            or(eq(timeOff.professionalId, professionalId), isNull(timeOff.professionalId)),
            lt(timeOff.startsAt, to),
            gt(timeOff.endsAt, from),
          ),
        ),
    ]);
    return [...booked, ...blocked];
  }

  /** Quantidade de agendamentos ativos do profissional que começam no período, exceto o agendamento excluído. */
  async countActiveBookings(
    professionalId: string,
    from: Instant,
    to: Instant,
    excludeBookingId?: string,
  ): Promise<number> {
    const [row] = await this.db
      .select({ total: count() })
      .from(bookings)
      .where(
        and(
          eq(bookings.professionalId, professionalId),
          ne(bookings.status, 'cancelled'),
          excludeBookingId ? ne(bookings.id, excludeBookingId) : undefined,
          gte(bookings.startsAt, from),
          lt(bookings.startsAt, to),
        ),
      );
    return row?.total ?? 0;
  }
}
