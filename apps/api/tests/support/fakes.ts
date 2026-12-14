import type { BusyInterval, Instant, WorkingInterval } from '@barbershop/core';
import { DomainError } from '../../src/application/errors.js';
import type {
  AppLogger,
  BookingDetails,
  BookingWriter,
  BusinessSettings,
  Clock,
  ManagedBooking,
  NewBooking,
  NewSchedule,
  ProfessionalRecord,
  ScheduleReader,
  PasswordHasher,
  ServiceRecord,
  StaffSessionRecord,
  StaffStore,
  StaffUserRecord,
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
  changeCutoffMin: 120,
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
  busy: (BusyInterval & { professionalId: string; bookingId?: string })[] = [];
  managed = new Map<string, ManagedBooking>();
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

  /** Ocupações do profissional que cruzam o período, ignorando o agendamento excluído. */
  async getBusy(
    professionalId: string,
    from: Instant,
    to: Instant,
    excludeBookingId?: string,
  ): Promise<BusyInterval[]> {
    return this.busy
      .filter(
        (busy) =>
          busy.professionalId === professionalId &&
          (excludeBookingId === undefined || busy.bookingId !== excludeBookingId) &&
          busy.start < to &&
          from < busy.end,
      )
      .map(({ start, end }) => ({ start, end }));
  }

  /** Quantidade de ocupações do profissional que começam no período, ignorando o agendamento excluído. */
  async countActiveBookings(
    professionalId: string,
    from: Instant,
    to: Instant,
    excludeBookingId?: string,
  ): Promise<number> {
    return this.busy.filter(
      (busy) =>
        busy.professionalId === professionalId &&
        (excludeBookingId === undefined || busy.bookingId !== excludeBookingId) &&
        busy.start >= from &&
        busy.start < to,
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

  /** Agendamento gerenciável pelo hash do token. */
  async findManaged(tokenHash: string): Promise<ManagedBooking | null> {
    return this.managed.get(tokenHash) ?? null;
  }

  /** Cancela se ainda estiver confirmado. */
  async cancel(bookingId: string): Promise<boolean> {
    const booking = [...this.managed.values()].find((item) => item.id === bookingId);
    if (!booking || booking.status !== 'confirmed') return false;
    booking.status = 'cancelled';
    return true;
  }

  /** Remarca se ainda estiver confirmado, simulando conflito para profissionais em `takenOnInsert`. */
  async reschedule(bookingId: string, schedule: NewSchedule): Promise<boolean> {
    if (this.takenOnInsert.has(schedule.professionalId)) throw new DomainError('SLOT_TAKEN');
    const booking = [...this.managed.values()].find((item) => item.id === bookingId);
    if (!booking || booking.status !== 'confirmed') return false;
    const professional = this.professionals.find((item) => item.id === schedule.professionalId);
    booking.professional = professional
      ? { id: professional.id, name: professional.name, sortOrder: professional.sortOrder }
      : booking.professional;
    booking.startsAt = schedule.startsAt;
    booking.endsAt = schedule.endsAt;
    return true;
  }
}

/** Hash de senha de teste: legível e contando as conferências. */
export class FakeHasher implements PasswordHasher {
  verifyCalls = 0;

  /** Prefixa a senha, para ser fácil de conferir. */
  async hash(plain: string): Promise<string> {
    return `hashed:${plain}`;
  }

  /** Compara com o prefixo e conta a chamada. */
  async verify(hash: string, plain: string): Promise<boolean> {
    this.verifyCalls += 1;
    return hash === `hashed:${plain}`;
  }
}

/** Equipe e sessões em memória. */
export class MemoryStaffStore implements StaffStore {
  readonly users: StaffUserRecord[] = [];
  sessions: StaffSessionRecord[] = [];
  private counter = 0;

  /** Cadastra um usuário com padrões de teste nos campos omitidos. */
  addUser(
    user: Pick<StaffUserRecord, 'id' | 'email' | 'passwordHash' | 'role'> & Partial<StaffUserRecord>,
  ): void {
    this.users.push({ professionalId: null, name: 'Dono', active: true, ...user });
  }

  /** Desativa o usuário, como faria o admin no painel. */
  deactivate(id: string): void {
    for (const user of this.users) if (user.id === id) user.active = false;
  }

  /** Busca pelo e-mail exato. */
  async findUserByEmail(email: string): Promise<StaffUserRecord | null> {
    return this.users.find((user) => user.email === email) ?? null;
  }

  /** Busca pelo id. */
  async findUserById(id: string): Promise<StaffUserRecord | null> {
    return this.users.find((user) => user.id === id) ?? null;
  }

  /** Grava a sessão com id sequencial. */
  async createSession(session: Omit<StaffSessionRecord, 'id'>): Promise<void> {
    this.counter += 1;
    this.sessions.push({ id: `s${this.counter}`, ...session });
  }

  /** Busca pelo hash do token. */
  async findSession(tokenHash: string): Promise<StaffSessionRecord | null> {
    return this.sessions.find((session) => session.tokenHash === tokenHash) ?? null;
  }

  /** Atualiza validade e último uso. */
  async touchSession(id: string, expiresAt: number, lastSeenAt: number): Promise<void> {
    this.sessions = this.sessions.map((session) =>
      session.id === id ? { ...session, expiresAt, lastSeenAt } : session,
    );
  }

  /** Remove uma sessão. */
  async deleteSession(id: string): Promise<void> {
    this.sessions = this.sessions.filter((session) => session.id !== id);
  }

  /** Remove todas as sessões do usuário. */
  async deleteUserSessions(userId: string): Promise<void> {
    this.sessions = this.sessions.filter((session) => session.userId !== userId);
  }
}
