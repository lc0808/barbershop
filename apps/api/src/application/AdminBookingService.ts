import { normalizeBrazilianMobile } from '@barbershop/core';
import type { BookingService } from './BookingService.js';
import { DomainError } from './errors.js';
import type {
  Actor,
  AdminAgendaReader,
  AgendaBooking,
  AppLogger,
  BookingWriter,
  Clock,
  ScheduleReader,
  StaffBookingRecord,
  StaffBookingWriter,
} from './ports.js';
import type { SlotService } from './SlotService.js';

const MINUTE_MS = 60_000;

export interface StaffCreateInput {
  serviceIds: readonly string[];
  professionalId: string;
  startsAt: number;
  customer: { name: string; phone: string };
  notes?: string | undefined;
}

/** Ações da equipe sobre agendamentos: criar, cancelar, remarcar e registrar o atendimento. */
export class AdminBookingService {
  /** Recebe o agendamento público, as escritas da agenda, a leitura do painel e os serviços de apoio. */
  constructor(
    private readonly bookings: BookingService,
    private readonly writer: BookingWriter,
    private readonly staffWriter: StaffBookingWriter,
    private readonly agenda: AdminAgendaReader,
    private readonly schedule: ScheduleReader,
    private readonly slotService: SlotService,
    private readonly clock: Clock,
    private readonly logger: AppLogger,
  ) {}

  /**
   * Cria um agendamento pela equipe (sem antecedência mínima nem limite por telefone).
   *
   * @throws DomainError com FORBIDDEN, INVALID_PHONE, SERVICE_NOT_FOUND, PROFESSIONAL_NOT_FOUND,
   *   SERVICE_NOT_OFFERED, SLOT_UNAVAILABLE ou SLOT_TAKEN
   */
  async create(actor: Actor, input: StaffCreateInput): Promise<AgendaBooking> {
    this.assertCanUse(actor, input.professionalId);
    const created = await this.bookings.create(
      {
        serviceIds: input.serviceIds,
        professionalId: input.professionalId,
        startsAt: input.startsAt,
        customer: { ...input.customer, notes: input.notes },
      },
      { source: 'staff' },
    );
    return this.read(created.booking.id);
  }

  /**
   * Nome já cadastrado para um WhatsApp (formato livre), para a equipe conferir antes de agendar.
   *
   * @throws DomainError com INVALID_PHONE
   */
  async customerName(phone: string): Promise<string | null> {
    const normalized = normalizeBrazilianMobile(phone);
    if (!normalized) throw new DomainError('INVALID_PHONE');
    return this.agenda.customerNameByPhone(normalized);
  }

  /**
   * Horários livres para a equipe: sem antecedência mínima e, ao remarcar, sem contar o próprio agendamento.
   *
   * @throws DomainError com FORBIDDEN, SERVICE_NOT_FOUND, PROFESSIONAL_NOT_FOUND ou SERVICE_NOT_OFFERED
   */
  async slots(
    actor: Actor,
    request: {
      date: string;
      serviceIds: readonly string[];
      professionalId: string;
      excludeBookingId?: string | undefined;
    },
  ): Promise<{ startsAt: number; professionalIds: string[] }[]> {
    this.assertCanUse(actor, request.professionalId);
    return this.slotService.list(request, { leadTimeMin: 0, excludeBookingId: request.excludeBookingId });
  }

  /**
   * Cancela pela equipe e libera o horário.
   *
   * @throws DomainError com NOT_FOUND, FORBIDDEN ou BOOKING_NOT_ACTIVE
   */
  async cancel(actor: Actor, id: string): Promise<AgendaBooking> {
    const booking = await this.find(actor, id);
    await this.refusing(id, async () => {
      if (!(await this.staffWriter.cancelByStaff(booking.id))) throw new DomainError('BOOKING_NOT_ACTIVE');
    });
    this.logger.info({ bookingId: id, by: 'staff' }, 'Agendamento cancelado');
    return this.read(id);
  }

  /**
   * Remarca pela equipe, com as mesmas regras de criar; o horário antigo só é liberado junto com a gravação do novo.
   *
   * @throws DomainError com NOT_FOUND, FORBIDDEN, BOOKING_NOT_ACTIVE, PROFESSIONAL_NOT_FOUND,
   *   SERVICE_NOT_OFFERED, SLOT_UNAVAILABLE ou SLOT_TAKEN
   */
  async reschedule(
    actor: Actor,
    id: string,
    input: { startsAt: number; professionalId?: string | undefined },
  ): Promise<AgendaBooking> {
    const booking = await this.find(actor, id);
    const professionalId = input.professionalId ?? booking.professionalId;
    this.assertCanUse(actor, professionalId);
    await this.refusing(id, () => this.move(booking, professionalId, input.startsAt));
    this.logger.info(
      { bookingId: id, professionalId, startsAt: input.startsAt, by: 'staff' },
      'Agendamento remarcado',
    );
    return this.read(id);
  }

  /**
   * Registra o atendimento como concluído ou falta; só depois do horário de início.
   *
   * @throws DomainError com NOT_FOUND, FORBIDDEN, BOOKING_NOT_ACTIVE ou NOT_STARTED
   */
  async setStatus(actor: Actor, id: string, status: 'completed' | 'no_show'): Promise<AgendaBooking> {
    const booking = await this.find(actor, id);
    await this.refusing(id, async () => {
      if (booking.status !== 'confirmed') throw new DomainError('BOOKING_NOT_ACTIVE');
      if (this.clock.now() < booking.startsAt) throw new DomainError('NOT_STARTED');
      if (!(await this.staffWriter.markStatus(id, status))) throw new DomainError('BOOKING_NOT_ACTIVE');
    });
    this.logger.info({ bookingId: id, status }, 'Atendimento registrado');
    return this.read(id);
  }

  /**
   * Busca o agendamento e confere se o usuário pode mexer nele.
   *
   * @throws DomainError com NOT_FOUND ou FORBIDDEN
   */
  private async find(actor: Actor, id: string): Promise<StaffBookingRecord> {
    const booking = await this.staffWriter.findForStaff(id);
    if (!booking) throw new DomainError('NOT_FOUND');
    this.assertCanUse(actor, booking.professionalId);
    return booking;
  }

  /**
   * Profissional só age na própria agenda; admin em todas.
   *
   * @throws DomainError com FORBIDDEN
   */
  private assertCanUse(actor: Actor, professionalId: string): void {
    if (actor.role === 'admin' || actor.professionalId === professionalId) return;
    this.logger.warn({ userId: actor.userId, reason: 'FORBIDDEN' }, 'Ação no painel recusada');
    throw new DomainError('FORBIDDEN');
  }

  /**
   * Valida o novo horário sem contar o próprio agendamento e grava.
   *
   * @throws DomainError com BOOKING_NOT_ACTIVE, PROFESSIONAL_NOT_FOUND, SERVICE_NOT_OFFERED, SLOT_UNAVAILABLE ou SLOT_TAKEN
   */
  private async move(booking: StaffBookingRecord, professionalId: string, startsAt: number): Promise<void> {
    if (booking.status !== 'confirmed') throw new DomainError('BOOKING_NOT_ACTIVE');
    const settings = await this.schedule.getSettings();
    const context = await this.slotService.contextFor(settings, booking.services, professionalId);
    const free = await this.slotService.freeCandidatesAt(context, startsAt, false, booking.id, 0);
    if (free.length === 0) throw new DomainError('SLOT_UNAVAILABLE');
    const endsAt = startsAt + context.durationMin * MINUTE_MS;
    const moved = await this.writer.reschedule(booking.id, {
      professionalId,
      startsAt,
      endsAt,
      occupiedUntil: endsAt + settings.bufferMin * MINUTE_MS,
    });
    if (!moved) throw new DomainError('BOOKING_NOT_ACTIVE');
  }

  /**
   * Executa a ação registrando a recusa (sem dados do cliente) quando a regra barra.
   *
   * @throws o DomainError da própria ação
   */
  private async refusing(id: string, action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch (error) {
      if (error instanceof DomainError)
        this.logger.warn({ bookingId: id, reason: error.code }, 'Ação no painel recusada');
      throw error;
    }
  }

  /**
   * Relê o agendamento no formato do painel.
   *
   * @throws DomainError com NOT_FOUND
   */
  private async read(id: string): Promise<AgendaBooking> {
    const booking = await this.agenda.booking(id);
    if (!booking) throw new DomainError('NOT_FOUND');
    return booking;
  }
}
