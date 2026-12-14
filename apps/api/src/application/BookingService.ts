import { ANY_PROFESSIONAL } from '@barbershop/contracts';
import { normalizeBrazilianMobile, type Instant } from '@barbershop/core';
import { DomainError } from './errors.js';
import type {
  AppLogger,
  BookingWriter,
  Clock,
  ProfessionalRecord,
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

export interface CreateOptions {
  source: 'public' | 'staff';
}

const PUBLIC: CreateOptions = { source: 'public' };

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
  /** Recebe a escrita da agenda, o cálculo de horários e os serviços de apoio. */
  constructor(
    private readonly writer: BookingWriter,
    private readonly slots: SlotService,
    private readonly clock: Clock,
    private readonly tokens: TokenService,
    private readonly logger: AppLogger,
  ) {}

  /**
   * Confirma um agendamento: revalida o horário, escolhe o profissional e grava com garantia contra conflito.
   * Feito pela equipe (`source: 'staff'`), ignora a antecedência mínima e o limite por telefone.
   *
   * @throws DomainError com INVALID_PHONE, SERVICE_NOT_FOUND, PROFESSIONAL_NOT_FOUND, SERVICE_NOT_OFFERED,
   *   SLOT_UNAVAILABLE, SLOT_TAKEN ou BOOKING_LIMIT_REACHED
   */
  async create(input: CreateBookingInput, options: CreateOptions = PUBLIC): Promise<CreatedBooking> {
    try {
      return await this.tryCreate(input, options);
    } catch (error) {
      if (error instanceof DomainError) this.logger.warn({ reason: error.code }, 'Agendamento recusado');
      throw error;
    }
  }

  /** Executa o fluxo de criação; erros de regra sobem para `create` registrar. */
  private async tryCreate(input: CreateBookingInput, options: CreateOptions): Promise<CreatedBooking> {
    const staff = options.source === 'staff';
    const phone = normalizeBrazilianMobile(input.customer.phone);
    if (!phone) throw new DomainError('INVALID_PHONE');

    const context = await this.slots.resolveContext(input.serviceIds, input.professionalId);
    const ordered = await this.slots.freeCandidatesAt(
      context,
      input.startsAt,
      input.professionalId === ANY_PROFESSIONAL,
      undefined,
      staff ? 0 : context.settings.leadTimeMin,
    );
    if (ordered.length === 0) throw new DomainError('SLOT_UNAVAILABLE');

    const manageToken = this.tokens.generate();
    const endsAt = input.startsAt + context.durationMin * MINUTE_MS;
    for (const professional of ordered) {
      const saved = await this.tryInsert(professional, context, options.source, {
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
          source: options.source,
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

  /**
   * Tenta gravar com um profissional; devolve `null` se o horário foi ocupado no instante da gravação.
   *
   * @throws DomainError com BOOKING_LIMIT_REACHED
   */
  private async tryInsert(
    professional: ProfessionalRecord,
    context: BookingContext,
    source: CreateOptions['source'],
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
        source,
        notes: data.notes,
        manageTokenHash: data.tokenHash,
        createdAt: this.clock.now(),
        phoneLimit: source === 'staff' ? null : context.settings.maxActiveBookingsPerPhone,
      });
    } catch (error) {
      if (error instanceof DomainError && error.code === 'SLOT_TAKEN') return null;
      throw error;
    }
  }
}
