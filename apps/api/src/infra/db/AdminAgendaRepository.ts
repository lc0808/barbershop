import { and, asc, eq, gt, gte, inArray, isNull, lt, or, type SQL } from 'drizzle-orm';
import type { AdminAgendaReader, AgendaBooking, AgendaProfessional } from '../../application/ports.js';
import type { Database } from './client.js';
import { bookingServices, bookings, customers, professionals, timeOff, workingHours } from './schema.js';

/** Consulta da agenda de um dia para o painel. */
export class AdminAgendaRepository implements AdminAgendaReader {
  /** Recebe a conexão Drizzle. */
  constructor(private readonly db: Database) {}

  /** Profissionais ativos (ou só o pedido) com expediente, bloqueios e agendamentos do intervalo. */
  async day(query: {
    from: number;
    to: number;
    weekday: number;
    professionalId: string | null;
  }): Promise<{ professionals: AgendaProfessional[]; bookings: AgendaBooking[] }> {
    const people = await this.db
      .select({ id: professionals.id, name: professionals.name, photoUrl: professionals.photoUrl })
      .from(professionals)
      .where(
        and(
          eq(professionals.active, true),
          query.professionalId ? eq(professionals.id, query.professionalId) : undefined,
        ),
      )
      .orderBy(asc(professionals.sortOrder), asc(professionals.name));
    const ids = people.map((person) => person.id);
    if (ids.length === 0) return { professionals: [], bookings: [] };
    const [shifts, blocks, booked] = await Promise.all([
      this.shifts(ids, query.weekday),
      this.blocks(ids, query.from, query.to),
      this.bookings(ids, query.from, query.to),
    ]);
    return {
      professionals: people.map((person) => ({
        ...person,
        shifts: shifts
          .filter((shift) => shift.professionalId === person.id)
          .map(({ start, end }) => ({ start, end })),
        timeOff: blocks.filter(
          (block) => block.professionalId === null || block.professionalId === person.id,
        ),
      })),
      bookings: booked,
    };
  }

  /** Faixas de expediente do dia da semana, em ordem. */
  private shifts(ids: string[], weekday: number) {
    return this.db
      .select({
        professionalId: workingHours.professionalId,
        start: workingHours.startTime,
        end: workingHours.endTime,
      })
      .from(workingHours)
      .where(and(inArray(workingHours.professionalId, ids), eq(workingHours.weekday, weekday)))
      .orderBy(asc(workingHours.startTime));
  }

  /** Bloqueios que tocam o intervalo: dos profissionais pedidos e os gerais do estabelecimento. */
  private blocks(ids: string[], from: number, to: number) {
    return this.db
      .select({
        id: timeOff.id,
        professionalId: timeOff.professionalId,
        startsAt: timeOff.startsAt,
        endsAt: timeOff.endsAt,
        reason: timeOff.reason,
      })
      .from(timeOff)
      .where(
        and(
          or(inArray(timeOff.professionalId, ids), isNull(timeOff.professionalId)),
          lt(timeOff.startsAt, to),
          gt(timeOff.endsAt, from),
        ),
      )
      .orderBy(asc(timeOff.startsAt));
  }

  /** Um agendamento pelo id, no mesmo formato da agenda. */
  async booking(id: string): Promise<AgendaBooking | null> {
    const [row] = await this.load(eq(bookings.id, id));
    return row ?? null;
  }

  /** Nome do cliente com esse telefone (E.164), se já agendou alguma vez. */
  async customerNameByPhone(phone: string): Promise<string | null> {
    const [row] = await this.db
      .select({ name: customers.name })
      .from(customers)
      .where(eq(customers.phone, phone));
    return row?.name ?? null;
  }

  /** Agendamentos confirmados que se sobrepõem ao intervalo; com profissional, só os dele. */
  confirmedOverlapping(query: {
    from: number;
    to: number;
    professionalId: string | null;
  }): Promise<AgendaBooking[]> {
    return this.load(
      and(
        eq(bookings.status, 'confirmed'),
        lt(bookings.startsAt, query.to),
        gt(bookings.endsAt, query.from),
        query.professionalId ? eq(bookings.professionalId, query.professionalId) : undefined,
      ),
    );
  }

  /** Agendamentos (de qualquer status) que começam no intervalo, com cliente e serviços. */
  private bookings(ids: string[], from: number, to: number): Promise<AgendaBooking[]> {
    return this.load(
      and(inArray(bookings.professionalId, ids), gte(bookings.startsAt, from), lt(bookings.startsAt, to)),
    );
  }

  /** Carrega agendamentos pelo filtro, com cliente e serviços na ordem gravada. */
  private async load(where: SQL | undefined): Promise<AgendaBooking[]> {
    const rows = await this.db
      .select({
        id: bookings.id,
        professionalId: bookings.professionalId,
        startsAt: bookings.startsAt,
        endsAt: bookings.endsAt,
        status: bookings.status,
        source: bookings.source,
        notes: bookings.notes,
        cancelledBy: bookings.cancelledBy,
        customerName: customers.name,
        customerPhone: customers.phone,
      })
      .from(bookings)
      .innerJoin(customers, eq(customers.id, bookings.customerId))
      .where(where)
      .orderBy(asc(bookings.startsAt));
    if (rows.length === 0) return [];
    const items = await this.db
      .select({
        bookingId: bookingServices.bookingId,
        id: bookingServices.serviceId,
        name: bookingServices.name,
        priceCents: bookingServices.priceCents,
      })
      .from(bookingServices)
      .where(
        inArray(
          bookingServices.bookingId,
          rows.map((row) => row.id),
        ),
      )
      .orderBy(asc(bookingServices.position));
    return rows.map(({ customerName, customerPhone, ...row }) => ({
      ...row,
      customer: { name: customerName, phone: customerPhone },
      services: items
        .filter((item) => item.bookingId === row.id)
        .map(({ id, name, priceCents }) => ({ id, name, priceCents })),
    }));
  }
}
