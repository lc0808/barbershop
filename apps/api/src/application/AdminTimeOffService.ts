import { bookingsInsideTimeOff, timeOffBounds, type TimeOffPeriod } from '@barbershop/core';
import { DomainError } from './errors.js';
import type {
  Actor,
  AdminAgendaReader,
  AgendaBooking,
  AppLogger,
  Clock,
  ScheduleReader,
  TimeOffRecord,
  TimeOffStore,
} from './ports.js';

export interface TimeOffInput {
  professionalId: string | null;
  period: TimeOffPeriod;
  reason?: string | undefined;
}

/** Bloqueios da agenda pela equipe: listar, prever conflitos, criar e excluir. */
export class AdminTimeOffService {
  /** Recebe o armazenamento dos bloqueios, a leitura da agenda, o catálogo de horários, o relógio e o logger. */
  constructor(
    private readonly store: TimeOffStore,
    private readonly agenda: AdminAgendaReader,
    private readonly schedule: ScheduleReader,
    private readonly clock: Clock,
    private readonly logger: AppLogger,
  ) {}

  /** Bloqueios que ainda não terminaram; com profissional (sempre, para quem não é admin), só os dele e os da barbearia. */
  list(actor: Actor, professionalId?: string): Promise<TimeOffRecord[]> {
    const scope = actor.role === 'admin' ? (professionalId ?? null) : actor.professionalId;
    return this.store.listEndingAfter(this.clock.now(), scope);
  }

  /**
   * Calcula os instantes do bloqueio e os agendamentos confirmados que ficariam dentro, sem gravar.
   *
   * @throws DomainError com FORBIDDEN, PROFESSIONAL_NOT_FOUND ou VALIDATION_ERROR
   */
  async preview(
    actor: Actor,
    input: TimeOffInput,
  ): Promise<{ startsAt: number; endsAt: number; conflicts: AgendaBooking[] }> {
    this.assertCanManage(actor, input.professionalId);
    if (input.professionalId && !(await this.schedule.findActiveProfessional(input.professionalId)))
      throw new DomainError('PROFESSIONAL_NOT_FOUND');
    const settings = await this.schedule.getSettings();
    const range = timeOffBounds(input.period, settings.timeZone);
    if (range.endsAt <= this.clock.now()) throw new DomainError('VALIDATION_ERROR');
    const candidates = await this.agenda.confirmedOverlapping({
      from: range.startsAt,
      to: range.endsAt,
      professionalId: input.professionalId,
    });
    return { ...range, conflicts: bookingsInsideTimeOff(candidates, range) };
  }

  /**
   * Grava o bloqueio e devolve os agendamentos que ficaram dentro (nenhum é cancelado).
   *
   * @throws DomainError com FORBIDDEN, PROFESSIONAL_NOT_FOUND ou VALIDATION_ERROR
   */
  async create(
    actor: Actor,
    input: TimeOffInput,
  ): Promise<{ timeOff: TimeOffRecord; conflicts: AgendaBooking[] }> {
    const { startsAt, endsAt, conflicts } = await this.preview(actor, input);
    const timeOff = await this.store.insert({
      professionalId: input.professionalId,
      startsAt,
      endsAt,
      reason: input.reason ?? null,
    });
    this.logger.info(
      { timeOffId: timeOff.id, professionalId: timeOff.professionalId, conflicts: conflicts.length },
      'Bloqueio criado',
    );
    return { timeOff, conflicts };
  }

  /**
   * Exclui o bloqueio e libera os horários.
   *
   * @throws DomainError com NOT_FOUND ou FORBIDDEN
   */
  async remove(actor: Actor, id: string): Promise<void> {
    const timeOff = await this.store.find(id);
    if (!timeOff) throw new DomainError('NOT_FOUND');
    this.assertCanManage(actor, timeOff.professionalId);
    await this.store.remove(id);
    this.logger.info({ timeOffId: id, professionalId: timeOff.professionalId }, 'Bloqueio excluído');
  }

  /**
   * Admin mexe em qualquer bloqueio; profissional só nos próprios (nunca no da barbearia).
   *
   * @throws DomainError com FORBIDDEN
   */
  private assertCanManage(actor: Actor, professionalId: string | null): void {
    if (actor.role === 'admin' || (professionalId !== null && actor.professionalId === professionalId))
      return;
    this.logger.warn({ userId: actor.userId, reason: 'FORBIDDEN' }, 'Ação no painel recusada');
    throw new DomainError('FORBIDDEN');
  }
}
