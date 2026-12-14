import type { BusyInterval, Instant, WorkingInterval } from '@barbershop/core';
import { DomainError } from '../../src/application/errors.js';
import type {
  AppLogger,
  BookingDetails,
  BookingWriter,
  BusinessSettings,
  Clock,
  NewBooking,
  ProfessionalRecord,
  ScheduleReader,
  ServiceRecord,
  TokenService,
} from '../../src/application/ports.js';

export const SETTINGS: BusinessSettings = {
  name: 'Barbearia Teste',
  timeZone: 'America/Sao_Paulo',
  slotStepMin: 15,
  leadTimeMin: 60,
  horizonDays: 30,
  bufferMin: 0,
  maxActiveBookingsPerPhone: 2,
};

/** Relógio de teste parado num instante controlado. */
export class FakeClock implements Clock {
  /** Cria o relógio parado em `current`. */
  constructor(public current: Instant) {}

  /** Devolve o instante atual do relógio de teste. */
  now(): Instant {
    return this.current;
  }
}

/** Tokens previsíveis ("token-1", "token-2"…) com hash legível. */
export class FakeTokens implements TokenService {
  private counter = 0;

  /** Gera o próximo token da sequência. */
  generate(): string {
    this.counter += 1;
    return `token-${this.counter}`;
  }

  /** Hash de teste: prefixa o token, para ser fácil de conferir. */
  hash(token: string): string {
    return `hash:${token}`;
  }
}

/** Logger que guarda as mensagens para os testes inspecionarem. */
export class MemoryLogger implements AppLogger {
  readonly entries: { level: string; context: object; message: string }[] = [];

  /** Guarda uma mensagem de nível info. */
  info(context: object, message: string): void {
    this.entries.push({ level: 'info', context, message });
  }

  /** Guarda uma mensagem de nível warn. */
  warn(context: object, message: string): void {
    this.entries.push({ level: 'warn', context, message });
  }
}

export interface FakeProfessional extends ProfessionalRecord {
  serviceIds: string[];
  hours: Record<number, WorkingInterval[]>;
}

/** Agenda em memória: profissionais, serviços, ocupações e agendamentos gravados. */
export class FakeSchedule implements ScheduleReader, BookingWriter {
  settings: BusinessSettings = { ...SETTINGS };
  services: ServiceRecord[] = [];
  professionals: FakeProfessional[] = [];
  busy: (BusyInterval & { professionalId: string })[] = [];
  inserted: NewBooking[] = [];
  takenOnInsert = new Set<string>();

  /** Devolve as configurações do estabelecimento. */
  async getSettings(): Promise<BusinessSettings> {
    return this.settings;
  }

  /** Serviços ativos com os ids pedidos. */
  async findActiveServices(ids: readonly string[]): Promise<ServiceRecord[]> {
    return this.services.filter((service) => ids.includes(service.id));
  }

  /** Profissional ativo pelo id. */
  async findActiveProfessional(id: string): Promise<ProfessionalRecord | null> {
    return this.professionals.find((professional) => professional.id === id) ?? null;
  }

  /** Profissionais que fazem todos os serviços, em ordem de cadastro. */
  async listProfessionalsOffering(serviceIds: readonly string[]): Promise<ProfessionalRecord[]> {
    return this.professionals
      .filter((professional) => serviceIds.every((id) => professional.serviceIds.includes(id)))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  /** Expediente do profissional no dia da semana. */
  async getWorkingIntervals(professionalId: string, weekday: number): Promise<WorkingInterval[]> {
    return (
      this.professionals.find((professional) => professional.id === professionalId)?.hours[weekday] ?? []
    );
  }

  /** Ocupações do profissional que cruzam o período. */
  async getBusy(professionalId: string, from: Instant, to: Instant): Promise<BusyInterval[]> {
    return this.busy
      .filter((busy) => busy.professionalId === professionalId && busy.start < to && from < busy.end)
      .map(({ start, end }) => ({ start, end }));
  }

  /** Quantidade de ocupações do profissional que começam no período. */
  async countActiveBookings(professionalId: string, from: Instant, to: Instant): Promise<number> {
    return this.busy.filter(
      (busy) => busy.professionalId === professionalId && busy.start >= from && busy.start < to,
    ).length;
  }

  /** Grava o agendamento, simulando conflito para os profissionais marcados em `takenOnInsert`. */
  async insert(booking: NewBooking): Promise<{ id: string }> {
    if (this.takenOnInsert.has(booking.professionalId)) throw new DomainError('SLOT_TAKEN');
    this.inserted.push(booking);
    return { id: `booking-${this.inserted.length}` };
  }

  /** Não usado nos testes de unidade. */
  async findByTokenHash(): Promise<BookingDetails | null> {
    return null;
  }
}
