import { and, asc, count, eq, gt, sql } from 'drizzle-orm';
import { DomainError } from '../../application/errors.js';
import type {
  BookingDetails,
  BookingWriter,
  ManagedBooking,
  NewBooking,
  NewSchedule,
  StaffBookingRecord,
  StaffBookingWriter,
} from '../../application/ports.js';
import type { Database } from './client.js';
import { bookingServices, bookings, customers, professionals } from './schema.js';

const EXCLUSION_VIOLATION = '23P01';

/** Código SQLSTATE de um erro do driver, mesmo quando o Drizzle o embrulha em outro erro. */
function sqlState(error: unknown): string | undefined {
  let current: unknown = error;
  while (current && typeof current === 'object') {
    if ('code' in current && typeof current.code === 'string') return current.code;
    current = 'cause' in current ? current.cause : undefined;
  }
  return undefined;
}

/** Gravação e consulta de agendamentos no Postgres. */
export class BookingRepository implements BookingWriter, StaffBookingWriter {
  /** Recebe a conexão Drizzle. */
  constructor(private readonly db: Database) {}

  /**
   * Grava cliente, agendamento e serviços numa transação. O limite por telefone é checado sob um lock
   * por telefone, e a sobreposição é barrada pela restrição `bookings_no_overlap` do banco. Gravações do
   * mesmo profissional entram em fila por um segundo lock, sempre tomado depois do de telefone: sem ele,
   * inserções simultâneas que conflitam na restrição esperam uma pela outra e o Postgres aborta por deadlock.
   *
   * @throws DomainError com BOOKING_LIMIT_REACHED ou SLOT_TAKEN
   */
  async insert(booking: NewBooking): Promise<{ id: string }> {
    try {
      return await this.db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`phone:${booking.customer.phone}`}))`);
        if (booking.phoneLimit !== null) {
          const [row] = await tx
            .select({ total: count() })
            .from(bookings)
            .innerJoin(customers, eq(customers.id, bookings.customerId))
            .where(
              and(
                eq(customers.phone, booking.customer.phone),
                eq(bookings.status, 'confirmed'),
                eq(bookings.source, 'public'),
                gt(bookings.startsAt, booking.createdAt),
              ),
            );
          if ((row?.total ?? 0) >= booking.phoneLimit) throw new DomainError('BOOKING_LIMIT_REACHED');
        }

        const [customer] = await tx
          .insert(customers)
          .values(booking.customer)
          .onConflictDoUpdate({ target: customers.phone, set: { name: booking.customer.name } })
          .returning({ id: customers.id });
        if (!customer) throw new Error('Cliente não gravado');

        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtext(${`professional:${booking.professionalId}`}))`,
        );

        const [created] = await tx
          .insert(bookings)
          .values({
            professionalId: booking.professionalId,
            customerId: customer.id,
            startsAt: booking.startsAt,
            endsAt: booking.endsAt,
            occupiedUntil: booking.occupiedUntil,
            source: booking.source,
            notes: booking.notes,
            manageTokenHash: booking.manageTokenHash,
            createdAt: booking.createdAt,
          })
          .returning({ id: bookings.id });
        if (!created) throw new Error('Agendamento não gravado');

        await tx.insert(bookingServices).values(
          booking.services.map((service, position) => ({
            bookingId: created.id,
            serviceId: service.id,
            position,
            name: service.name,
            durationMin: service.durationMin,
            priceCents: service.priceCents,
          })),
        );
        return created;
      });
    } catch (error) {
      if (sqlState(error) === EXCLUSION_VIOLATION) throw new DomainError('SLOT_TAKEN');
      throw error;
    }
  }

  /** Agendamento pelo hash do token de gerenciamento, com nomes para exibição, ou `null`. */
  async findByTokenHash(tokenHash: string): Promise<BookingDetails | null> {
    const [row] = await this.db
      .select({
        id: bookings.id,
        startsAt: bookings.startsAt,
        endsAt: bookings.endsAt,
        professionalName: professionals.name,
      })
      .from(bookings)
      .innerJoin(professionals, eq(professionals.id, bookings.professionalId))
      .where(eq(bookings.manageTokenHash, tokenHash));
    if (!row) return null;
    const items = await this.db
      .select({ name: bookingServices.name })
      .from(bookingServices)
      .where(eq(bookingServices.bookingId, row.id))
      .orderBy(asc(bookingServices.position));
    return { ...row, serviceNames: items.map((item) => item.name) };
  }

  /** Agendamento completo (status, profissional, serviços copiados e cliente) pelo hash do token, ou `null`. */
  async findManaged(tokenHash: string): Promise<ManagedBooking | null> {
    const [row] = await this.db
      .select({
        id: bookings.id,
        status: bookings.status,
        startsAt: bookings.startsAt,
        endsAt: bookings.endsAt,
        notes: bookings.notes,
        professional: { id: professionals.id, name: professionals.name, sortOrder: professionals.sortOrder },
        customer: { name: customers.name, phone: customers.phone },
      })
      .from(bookings)
      .innerJoin(professionals, eq(professionals.id, bookings.professionalId))
      .innerJoin(customers, eq(customers.id, bookings.customerId))
      .where(eq(bookings.manageTokenHash, tokenHash));
    if (!row) return null;
    const services = await this.db
      .select({
        id: bookingServices.serviceId,
        name: bookingServices.name,
        durationMin: bookingServices.durationMin,
        priceCents: bookingServices.priceCents,
      })
      .from(bookingServices)
      .where(eq(bookingServices.bookingId, row.id))
      .orderBy(asc(bookingServices.position));
    return { ...row, services };
  }

  /** Cancela pelo cliente se o agendamento ainda estiver confirmado; `false` se já não estava. */
  async cancel(bookingId: string): Promise<boolean> {
    const updated = await this.db
      .update(bookings)
      .set({ status: 'cancelled', cancelledBy: 'customer' })
      .where(and(eq(bookings.id, bookingId), eq(bookings.status, 'confirmed')))
      .returning({ id: bookings.id });
    return updated.length > 0;
  }

  /**
   * Troca horário (e profissional) num único UPDATE, condicionado a ainda estar confirmado. O horário antigo
   * só some junto com a gravação do novo; conflito com outro agendamento é barrado pela restrição do banco.
   *
   * @returns `false` se o agendamento já não estava confirmado
   * @throws DomainError com SLOT_TAKEN
   */
  async reschedule(bookingId: string, schedule: NewSchedule): Promise<boolean> {
    try {
      return await this.db.transaction(async (tx) => {
        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtext(${`professional:${schedule.professionalId}`}))`,
        );
        const updated = await tx
          .update(bookings)
          .set(schedule)
          .where(and(eq(bookings.id, bookingId), eq(bookings.status, 'confirmed')))
          .returning({ id: bookings.id });
        return updated.length > 0;
      });
    } catch (error) {
      if (sqlState(error) === EXCLUSION_VIOLATION) throw new DomainError('SLOT_TAKEN');
      throw error;
    }
  }

  /** Agendamento pelo id, com o necessário para as ações da equipe. */
  async findForStaff(id: string): Promise<StaffBookingRecord | null> {
    const [row] = await this.db
      .select({
        id: bookings.id,
        professionalId: bookings.professionalId,
        status: bookings.status,
        startsAt: bookings.startsAt,
      })
      .from(bookings)
      .where(eq(bookings.id, id));
    if (!row) return null;
    const items = await this.db
      .select({
        id: bookingServices.serviceId,
        name: bookingServices.name,
        durationMin: bookingServices.durationMin,
        priceCents: bookingServices.priceCents,
      })
      .from(bookingServices)
      .where(eq(bookingServices.bookingId, id))
      .orderBy(asc(bookingServices.position));
    return { ...row, services: items };
  }

  /** Cancela pela equipe; `false` se já não estava confirmado. */
  async cancelByStaff(id: string): Promise<boolean> {
    const updated = await this.db
      .update(bookings)
      .set({ status: 'cancelled', cancelledBy: 'staff' })
      .where(and(eq(bookings.id, id), eq(bookings.status, 'confirmed')))
      .returning({ id: bookings.id });
    return updated.length > 0;
  }

  /** Marca concluído ou falta; `false` se já não estava confirmado. */
  async markStatus(id: string, status: 'completed' | 'no_show'): Promise<boolean> {
    const updated = await this.db
      .update(bookings)
      .set({ status })
      .where(and(eq(bookings.id, id), eq(bookings.status, 'confirmed')))
      .returning({ id: bookings.id });
    return updated.length > 0;
  }
}
