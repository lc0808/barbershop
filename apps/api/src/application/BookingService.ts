import { ANY_PROFESSIONAL } from '@barbershop/contracts';
import { localDateOf, localDayBounds, normalizeBrazilianMobile, type Instant } from '@barbershop/core';
import { DomainError } from './errors.js';
import type {
  AppLogger,
  BookingWriter,
  Clock,
  ProfessionalRecord,
  ScheduleReader,
  ServiceRecord,
  TokenService,
} from './ports.js';
import type { BookingContext, SlotService } from './SlotService.js';

const MINUTE_MS = 60_000;

export interface CreateBookingInput {
  serviceIds: readonly string[];
  professionalId: string;
  startsAt: Instant;
  customer: { name: string; phone: string; notes?: string | undefined };
}

export interface CreatedBooking {
  booking: {
    id: string;
    startsAt: Instant;
    endsAt: Instant;
    professional: { id: string; name: string };
    services: ServiceRecord[];
    totalPriceCents: number;
  };
  manageToken: string;
}

/** Caso de uso de agendamento feito pelo cliente no site público. */
export class BookingService {
  /** Recebe as portas de leitura e escrita da agenda e os serviços de apoio. */
  constructor(
    private readonly schedule: ScheduleReader,
    private readonly writer: BookingWriter,
    private readonly slots: SlotService,
    private readonly clock: Clock,
    private readonly tokens: TokenService,
    private readonly logger: AppLogger,
  ) {}

  /**
   * Confirma um agendamento: revalida o horário, escolhe o profissional e grava com garantia contra conflito.
   *
   * @throws DomainError com INVALID_PHONE, SERVICE_NOT_FOUND, PROFESSIONAL_NOT_FOUND, SERVICE_NOT_OFFERED,
   *   SLOT_UNAVAILABLE, SLOT_TAKEN ou BOOKING_LIMIT_REACHED
   */
  async create(input: CreateBookingInput): Promise<CreatedBooking> {
    try {
      return await this.tryCreate(input);
    } catch (error) {
      if (error instanceof DomainError) this.logger.warn({ reason: error.code }, 'Agendamento recusado');
      throw error;
    }
  }

  /** Executa o fluxo de criação; erros de regra sobem para `create` registrar. */
  private async tryCreate(input: CreateBookingInput): Promise<CreatedBooking> {
    const phone = normalizeBrazilianMobile(input.customer.phone);
    if (!phone) throw new DomainError('INVALID_PHONE');

    const context = await this.slots.resolveContext(input.serviceIds, input.professionalId);
    const date = localDateOf(input.startsAt, context.settings.timeZone);
    const free = await this.freeCandidates(context, date, input.startsAt);
    if (free.length === 0) throw new DomainError('SLOT_UNAVAILABLE');
    const ordered = input.professionalId === ANY_PROFESSIONAL ? await this.byLoad(free, date, context) : free;

    const manageToken = this.tokens.generate();
    const endsAt = input.startsAt + context.durationMin * MINUTE_MS;
    for (const professional of ordered) {
      const saved = await this.tryInsert(professional, context, {
        phone,
        name: input.customer.name,
        notes: input.customer.notes ?? null,
        startsAt: input.startsAt,
        endsAt,
        tokenHash: this.tokens.hash(manageToken),
      });
      if (!saved) continue;
      this.logger.info(
        {
          bookingId: saved.id,
          professionalId: professional.id,
          startsAt: input.startsAt,
          serviceCount: context.services.length,
        },
        'Agendamento criado',
      );
      return {
        manageToken,
        booking: {
          id: saved.id,
          startsAt: input.startsAt,
          endsAt,
          professional: { id: professional.id, name: professional.name },
          services: context.services,
          totalPriceCents: context.services.reduce((total, service) => total + service.priceCents, 0),
        },
      };
    }
    throw new DomainError('SLOT_TAKEN');
  }

  /** Profissionais candidatos que têm o horário pedido entre os livres. */
  private async freeCandidates(
    context: BookingContext,
    date: string,
    startsAt: Instant,
  ): Promise<ProfessionalRecord[]> {
    const free: ProfessionalRecord[] = [];
    for (const professional of context.candidates) {
      const starts = await this.slots.slotsFor(professional.id, date, context, context.settings.leadTimeMin);
      if (starts.includes(startsAt)) free.push(professional);
    }
    return free;
  }

  /** Ordena por menos agendamentos no dia; empates mantêm a ordem de cadastro. */
  private async byLoad(
    free: ProfessionalRecord[],
    date: string,
    context: BookingContext,
  ): Promise<ProfessionalRecord[]> {
    const bounds = localDayBounds(date, context.settings.timeZone);
    const loads = await Promise.all(
      free.map((professional) =>
        this.schedule.countActiveBookings(professional.id, bounds.start, bounds.end),
      ),
    );
    return free
      .map((professional, index) => ({ professional, load: loads[index] ?? 0 }))
      .sort((a, b) => a.load - b.load || a.professional.sortOrder - b.professional.sortOrder)
      .map(({ professional }) => professional);
  }

  /**
   * Tenta gravar com um profissional; devolve `null` se o horário foi ocupado no instante da gravação.
   *
   * @throws DomainError com BOOKING_LIMIT_REACHED
   */
  private async tryInsert(
    professional: ProfessionalRecord,
    context: BookingContext,
    data: {
      phone: string;
      name: string;
      notes: string | null;
      startsAt: Instant;
      endsAt: Instant;
      tokenHash: string;
    },
  ): Promise<{ id: string } | null> {
    try {
      return await this.writer.insert({
        professionalId: professional.id,
        customer: { phone: data.phone, name: data.name },
        services: context.services,
        startsAt: data.startsAt,
        endsAt: data.endsAt,
        occupiedUntil: data.endsAt + context.settings.bufferMin * MINUTE_MS,
        source: 'public',
        notes: data.notes,
        manageTokenHash: data.tokenHash,
        createdAt: this.clock.now(),
        phoneLimit: context.settings.maxActiveBookingsPerPhone,
      });
    } catch (error) {
      if (error instanceof DomainError && error.code === 'SLOT_TAKEN') return null;
      throw error;
    }
  }
}
