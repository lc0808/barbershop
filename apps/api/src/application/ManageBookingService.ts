import { ANY_PROFESSIONAL } from '@barbershop/contracts';
import type { Instant } from '@barbershop/core';
import { DomainError } from './errors.js';
import type {
  AppLogger,
  BookingStatus,
  BookingWriter,
  BusinessSettings,
  Clock,
  ManagedBooking,
  ProfessionalRecord,
  ScheduleReader,
  ServiceRecord,
  TokenService,
} from './ports.js';
import type { SlotService } from './SlotService.js';

const MINUTE_MS = 60_000;

export interface ManagedBookingResult {
  booking: {
    id: string;
    status: BookingStatus;
    startsAt: Instant;
    endsAt: Instant;
    professional: { id: string; name: string };
    services: ServiceRecord[];
    totalPriceCents: number;
    customer: { name: string; phoneMasked: string };
    notes: string | null;
  };
  canChange: boolean;
  changeDeadline: Instant;
  business: { name: string; timeZone: string };
}

export interface RescheduleInput {
  startsAt: Instant;
  professionalId?: string | undefined;
}

/** Mascara um telefone E.164 brasileiro para exibição: `(11) 9****-4321`. */
export function maskPhone(phone: string): string {
  const national = phone.replace(/^\+55/, '');
  return `(${national.slice(0, 2)}) ${national.slice(2, 3)}****-${national.slice(-4)}`;
}

/** Casos de uso do link de gerenciamento: consultar, cancelar e remarcar sem conta. */
export class ManageBookingService {
  /** Recebe as portas da agenda e os serviços de apoio. */
  constructor(
    private readonly schedule: ScheduleReader,
    private readonly writer: BookingWriter,
    private readonly slots: SlotService,
    private readonly clock: Clock,
    private readonly tokens: TokenService,
    private readonly logger: AppLogger,
  ) {}

  /**
   * Consulta o agendamento do link, com o prazo para alterações.
   *
   * @throws DomainError com NOT_FOUND
   */
  async view(token: string): Promise<ManagedBookingResult> {
    const [booking, settings] = await Promise.all([this.find(token), this.schedule.getSettings()]);
    return this.present(booking, settings);
  }

  /**
   * Cancela o agendamento do link e libera o horário.
   *
   * @throws DomainError com NOT_FOUND, BOOKING_NOT_ACTIVE ou CHANGE_WINDOW_CLOSED
   */
  async cancel(token: string): Promise<ManagedBookingResult> {
    const [booking, settings] = await Promise.all([this.find(token), this.schedule.getSettings()]);
    await this.guard(booking, settings, async () => {
      if (!(await this.writer.cancel(booking.id))) throw new DomainError('BOOKING_NOT_ACTIVE');
    });
    this.logger.info({ bookingId: booking.id, by: 'customer' }, 'Agendamento cancelado');
    return this.view(token);
  }

  /**
   * Remarca o agendamento do link para outro horário (e opcionalmente outro profissional), mantendo serviços e token.
   *
   * @throws DomainError com NOT_FOUND, BOOKING_NOT_ACTIVE, CHANGE_WINDOW_CLOSED, PROFESSIONAL_NOT_FOUND,
   *   SERVICE_NOT_OFFERED, SLOT_UNAVAILABLE ou SLOT_TAKEN
   */
  async reschedule(token: string, input: RescheduleInput): Promise<ManagedBookingResult> {
    const [booking, settings] = await Promise.all([this.find(token), this.schedule.getSettings()]);
    const chosen = await this.guard(booking, settings, () => this.moveBooking(booking, settings, input));
    this.logger.info(
      { bookingId: booking.id, professionalId: chosen.id, startsAt: input.startsAt },
      'Agendamento remarcado',
    );
    return this.view(token);
  }

  /** Busca o agendamento pelo token, sem nunca usar o token em texto além do hash. */
  private async find(token: string): Promise<ManagedBooking> {
    const booking = await this.writer.findManaged(this.tokens.hash(token));
    if (!booking) throw new DomainError('NOT_FOUND');
    return booking;
  }

  /**
   * Executa uma alteração só se o agendamento estiver confirmado e dentro do prazo, registrando recusas.
   *
   * @throws DomainError com BOOKING_NOT_ACTIVE, CHANGE_WINDOW_CLOSED ou o erro da própria alteração
   */
  private async guard<T>(
    booking: ManagedBooking,
    settings: BusinessSettings,
    change: () => Promise<T>,
  ): Promise<T> {
    try {
      if (booking.status !== 'confirmed') throw new DomainError('BOOKING_NOT_ACTIVE');
      if (this.clock.now() >= this.deadline(booking, settings)) throw new DomainError('CHANGE_WINDOW_CLOSED');
      return await change();
    } catch (error) {
      if (error instanceof DomainError) {
        this.logger.warn({ bookingId: booking.id, reason: error.code }, 'Alteração recusada');
      }
      throw error;
    }
  }

  /**
   * Valida o novo horário (sem contar o próprio agendamento) e grava com o primeiro candidato livre.
   *
   * @throws DomainError com PROFESSIONAL_NOT_FOUND, SERVICE_NOT_OFFERED, SLOT_UNAVAILABLE, SLOT_TAKEN ou BOOKING_NOT_ACTIVE
   */
  private async moveBooking(
    booking: ManagedBooking,
    settings: BusinessSettings,
    input: RescheduleInput,
  ): Promise<ProfessionalRecord> {
    const professionalId = input.professionalId ?? booking.professional.id;
    const context = await this.slots.contextFor(settings, booking.services, professionalId);
    const ordered = await this.slots.freeCandidatesAt(
      context,
      input.startsAt,
      professionalId === ANY_PROFESSIONAL,
      booking.id,
    );
    if (ordered.length === 0) throw new DomainError('SLOT_UNAVAILABLE');

    const endsAt = input.startsAt + context.durationMin * MINUTE_MS;
    for (const professional of ordered) {
      try {
        const moved = await this.writer.reschedule(booking.id, {
          professionalId: professional.id,
          startsAt: input.startsAt,
          endsAt,
          occupiedUntil: endsAt + settings.bufferMin * MINUTE_MS,
        });
        if (!moved) throw new DomainError('BOOKING_NOT_ACTIVE');
        return professional;
      } catch (error) {
        if (!(error instanceof DomainError && error.code === 'SLOT_TAKEN')) throw error;
      }
    }
    throw new DomainError('SLOT_TAKEN');
  }

  /** Último instante (exclusivo) em que o cliente ainda pode alterar o agendamento. */
  private deadline(booking: ManagedBooking, settings: BusinessSettings): Instant {
    return booking.startsAt - settings.changeCutoffMin * MINUTE_MS;
  }

  /** Monta a resposta da consulta, com telefone mascarado e prazo calculado. */
  private present(booking: ManagedBooking, settings: BusinessSettings): ManagedBookingResult {
    const changeDeadline = this.deadline(booking, settings);
    return {
      booking: {
        id: booking.id,
        status: booking.status,
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
        professional: { id: booking.professional.id, name: booking.professional.name },
        services: booking.services,
        totalPriceCents: booking.services.reduce((total, service) => total + service.priceCents, 0),
        customer: { name: booking.customer.name, phoneMasked: maskPhone(booking.customer.phone) },
        notes: booking.notes,
      },
      canChange: booking.status === 'confirmed' && this.clock.now() < changeDeadline,
      changeDeadline,
      business: { name: settings.name, timeZone: settings.timeZone },
    };
  }
}
