import { localDayBounds, weekdayOf } from '@barbershop/core';
import { DomainError } from './errors.js';
import type { Actor, AdminAgendaReader, AgendaBooking, AgendaProfessional, ScheduleReader } from './ports.js';

export interface AgendaDay {
  date: string;
  timeZone: string;
  professionals: AgendaProfessional[];
  bookings: AgendaBooking[];
}

/** Agenda do dia no painel, com o recorte que cada papel pode ver. */
export class AdminAgendaService {
  /** Recebe a leitura da agenda e a leitura das configurações do estabelecimento. */
  constructor(
    private readonly agenda: AdminAgendaReader,
    private readonly schedule: ScheduleReader,
  ) {}

  /**
   * Monta o dia (data local no fuso do estabelecimento): colunas, expedientes, bloqueios e agendamentos.
   * Cancelados vão para o fim. Profissional só vê a própria coluna.
   *
   * @throws DomainError com FORBIDDEN quando um profissional pede a coluna de outro
   */
  async day(actor: Actor, date: string, professionalId?: string): Promise<AgendaDay> {
    const scope = this.scopeFor(actor, professionalId);
    const settings = await this.schedule.getSettings();
    const bounds = localDayBounds(date, settings.timeZone);
    const raw = await this.agenda.day({
      from: bounds.start,
      to: bounds.end,
      weekday: weekdayOf(date),
      professionalId: scope,
    });
    const bookings = [...raw.bookings].sort(
      (a, b) =>
        rank(a) - rank(b) || a.startsAt - b.startsAt || a.professionalId.localeCompare(b.professionalId),
    );
    return { date, timeZone: settings.timeZone, professionals: raw.professionals, bookings };
  }

  /**
   * Decide qual coluna consultar: a pedida (admin), a própria (profissional) ou todas.
   *
   * @throws DomainError com FORBIDDEN
   */
  private scopeFor(actor: Actor, requested: string | undefined): string | null {
    if (actor.role === 'admin') return requested ?? null;
    if (requested && requested !== actor.professionalId) throw new DomainError('FORBIDDEN');
    return actor.professionalId;
  }
}

/** Ordem de exibição: ativos antes dos cancelados. */
function rank(booking: AgendaBooking): number {
  return booking.status === 'cancelled' ? 1 : 0;
}
