import { bookingsOutsideHours, weeklyHoursIssue, type WeeklyDay } from '@barbershop/core';
import { DomainError } from './errors.js';
import type {
  Actor,
  AdminAgendaReader,
  AgendaBooking,
  AppLogger,
  Clock,
  ScheduleReader,
  WorkingHoursStore,
} from './ports.js';

const DAY_MS = 86_400_000;
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

export interface WeeklyHours {
  professionalId: string;
  days: { weekday: number; shifts: { start: string; end: string }[] }[];
}

/** Expediente semanal pela equipe: ler (o próprio ou, se admin, qualquer um), prever conflitos e trocar. */
export class AdminHoursService {
  /** Recebe o armazenamento do expediente, a leitura da agenda, o catálogo, o relógio e o logger. */
  constructor(
    private readonly store: WorkingHoursStore,
    private readonly agenda: AdminAgendaReader,
    private readonly schedule: ScheduleReader,
    private readonly clock: Clock,
    private readonly logger: AppLogger,
  ) {}

  /**
   * Semana do profissional com os 7 dias, em ordem; folga = sem turnos.
   *
   * @throws DomainError com FORBIDDEN ou NOT_FOUND
   */
  async read(actor: Actor, professionalId: string): Promise<WeeklyHours> {
    if (actor.role !== 'admin' && actor.professionalId !== professionalId) this.refuse(actor);
    await this.assertExists(professionalId);
    const shifts = await this.store.weekly(professionalId);
    return {
      professionalId,
      days: WEEKDAYS.map((weekday) => ({
        weekday,
        shifts: shifts.filter((shift) => shift.weekday === weekday).map(({ start, end }) => ({ start, end })),
      })),
    };
  }

  /**
   * Agendamentos confirmados futuros, dentro da janela de agendamento, que ficariam fora da semana informada.
   *
   * @throws DomainError com FORBIDDEN, NOT_FOUND ou VALIDATION_ERROR
   */
  async preview(actor: Actor, professionalId: string, days: readonly WeeklyDay[]): Promise<AgendaBooking[]> {
    if (actor.role !== 'admin') this.refuse(actor);
    if (weeklyHoursIssue(days)) throw new DomainError('VALIDATION_ERROR');
    await this.assertExists(professionalId);
    const settings = await this.schedule.getSettings();
    const now = this.clock.now();
    const upcoming = await this.agenda.confirmedOverlapping({
      from: now,
      to: now + (settings.horizonDays + 1) * DAY_MS,
      professionalId,
    });
    return bookingsOutsideHours(
      upcoming.filter((booking) => booking.startsAt >= now),
      days,
      settings.timeZone,
    );
  }

  /**
   * Troca a semana inteira numa transação e devolve os agendamentos que ficaram fora (nenhum é cancelado).
   *
   * @throws DomainError com FORBIDDEN, NOT_FOUND ou VALIDATION_ERROR
   */
  async replace(
    actor: Actor,
    professionalId: string,
    days: readonly WeeklyDay[],
  ): Promise<WeeklyHours & { conflicts: AgendaBooking[] }> {
    const conflicts = await this.preview(actor, professionalId, days);
    await this.store.replace(
      professionalId,
      days.flatMap((day) => day.shifts.map((shift) => ({ weekday: day.weekday, ...shift }))),
    );
    this.logger.info({ professionalId, conflicts: conflicts.length }, 'Expediente alterado');
    return { ...(await this.read(actor, professionalId)), conflicts };
  }

  /**
   * Confere se o profissional existe e está ativo.
   *
   * @throws DomainError com NOT_FOUND
   */
  private async assertExists(professionalId: string): Promise<void> {
    if (!(await this.schedule.findActiveProfessional(professionalId))) throw new DomainError('NOT_FOUND');
  }

  /**
   * Registra e recusa a ação por falta de permissão.
   *
   * @throws DomainError com FORBIDDEN
   */
  private refuse(actor: Actor): never {
    this.logger.warn({ userId: actor.userId, reason: 'FORBIDDEN' }, 'Ação no painel recusada');
    throw new DomainError('FORBIDDEN');
  }
}
