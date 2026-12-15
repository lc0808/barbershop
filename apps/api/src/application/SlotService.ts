import { ANY_PROFESSIONAL } from '@barbershop/contracts';
import {
  computeAvailableSlots,
  localDateOf,
  localDayBounds,
  weekdayOf,
  type Instant,
} from '@barbershop/core';
import { DomainError } from './errors.js';
import type { BusinessSettings, Clock, ProfessionalRecord, ScheduleReader, ServiceRecord } from './ports.js';

const DAY_MS = 86_400_000;

export interface SlotRequest {
  date: string;
  serviceIds: readonly string[];
  professionalId: string;
}

export interface AvailableSlot {
  startsAt: Instant;
  professionalIds: string[];
}

export interface BookingContext {
  settings: BusinessSettings;
  services: ServiceRecord[];
  candidates: ProfessionalRecord[];
  durationMin: number;
}

/** Calcula horários livres a partir dos dados da agenda, delegando a regra ao `computeAvailableSlots` do core. */
export class SlotService {
  /** Recebe a leitura da agenda e o relógio. */
  constructor(
    private readonly schedule: ScheduleReader,
    private readonly clock: Clock,
  ) {}

  /**
   * Lista os horários livres do dia para os serviços pedidos, com os profissionais livres em cada um.
   * A equipe pode pedir sem antecedência mínima e sem contar um agendamento que está remarcando.
   *
   * @throws DomainError com SERVICE_NOT_FOUND, PROFESSIONAL_NOT_FOUND ou SERVICE_NOT_OFFERED
   */
  async list(
    request: SlotRequest,
    options: { leadTimeMin?: number; excludeBookingId?: string | undefined } = {},
  ): Promise<AvailableSlot[]> {
    const context = await this.resolveContext(request.serviceIds, request.professionalId);
    const byStart = new Map<Instant, string[]>();
    for (const professional of context.candidates) {
      const starts = await this.slotsFor(
        professional.id,
        request.date,
        context,
        options.leadTimeMin ?? context.settings.leadTimeMin,
        options.excludeBookingId,
      );
      for (const start of starts) byStart.set(start, [...(byStart.get(start) ?? []), professional.id]);
    }
    return [...byStart.entries()]
      .sort(([a], [b]) => a - b)
      .map(([startsAt, professionalIds]) => ({ startsAt, professionalIds }));
  }

  /**
   * Carrega configurações, serviços e profissionais candidatos, validando a combinação pedida.
   *
   * @throws DomainError com SERVICE_NOT_FOUND, PROFESSIONAL_NOT_FOUND ou SERVICE_NOT_OFFERED
   */
  async resolveContext(serviceIds: readonly string[], professionalId: string): Promise<BookingContext> {
    const [settings, found] = await Promise.all([
      this.schedule.getSettings(),
      this.schedule.findActiveServices(serviceIds),
    ]);
    if (found.length !== serviceIds.length) throw new DomainError('SERVICE_NOT_FOUND');
    const services = serviceIds.map((id) => found.find((service) => service.id === id) as ServiceRecord);
    return this.contextFor(settings, services, professionalId);
  }

  /**
   * Monta o contexto para serviços já conhecidos (ex.: os copiados num agendamento), validando o profissional.
   *
   * @throws DomainError com PROFESSIONAL_NOT_FOUND ou SERVICE_NOT_OFFERED
   */
  async contextFor(
    settings: BusinessSettings,
    services: ServiceRecord[],
    professionalId: string,
  ): Promise<BookingContext> {
    const offering = await this.schedule.listProfessionalsOffering(services.map((service) => service.id));
    const candidates =
      professionalId === ANY_PROFESSIONAL ? offering : await this.specific(professionalId, offering);
    const durationMin = services.reduce((total, service) => total + service.durationMin, 0);
    return { settings, services, candidates, durationMin };
  }

  /** Inícios livres de um profissional no dia local; `excludeBookingId` ignora a ocupação de um agendamento. */
  async slotsFor(
    professionalId: string,
    date: string,
    context: BookingContext,
    leadTimeMin: number,
    excludeBookingId?: string,
  ): Promise<Instant[]> {
    const { settings } = context;
    const bounds = localDayBounds(date, settings.timeZone);
    const [workingIntervals, busy] = await Promise.all([
      this.schedule.getWorkingIntervals(professionalId, weekdayOf(date)),
      this.schedule.getBusy(professionalId, bounds.start - DAY_MS, bounds.end + DAY_MS, excludeBookingId),
    ]);
    return computeAvailableSlots({
      date,
      timeZone: settings.timeZone,
      workingIntervals,
      busy,
      durationMin: context.durationMin,
      bufferMin: settings.bufferMin,
      stepMin: settings.slotStepMin,
      leadTimeMin,
      horizonDays: settings.horizonDays,
      now: this.clock.now(),
    });
  }

  /**
   * Candidatos do contexto que estão livres no horário pedido, na ordem de preferência: com "qualquer",
   * menos agendamentos no dia primeiro (empate pela ordem de cadastro); com profissional definido, só ele.
   * A antecedência mínima é a do estabelecimento, a menos que outra seja informada (a equipe usa zero).
   */
  async freeCandidatesAt(
    context: BookingContext,
    startsAt: Instant,
    byLoad: boolean,
    excludeBookingId?: string,
    leadTimeMin: number = context.settings.leadTimeMin,
  ): Promise<ProfessionalRecord[]> {
    const date = localDateOf(startsAt, context.settings.timeZone);
    const free: ProfessionalRecord[] = [];
    for (const professional of context.candidates) {
      const starts = await this.slotsFor(professional.id, date, context, leadTimeMin, excludeBookingId);
      if (starts.includes(startsAt)) free.push(professional);
    }
    if (!byLoad) return free;
    const bounds = localDayBounds(date, context.settings.timeZone);
    const loads = await Promise.all(
      free.map((professional) =>
        this.schedule.countActiveBookings(professional.id, bounds.start, bounds.end, excludeBookingId),
      ),
    );
    return free
      .map((professional, index) => ({ professional, load: loads[index] ?? 0 }))
      .sort((a, b) => a.load - b.load || a.professional.sortOrder - b.professional.sortOrder)
      .map(({ professional }) => professional);
  }

  /**
   * Valida o profissional escolhido e se ele faz todos os serviços.
   *
   * @throws DomainError com PROFESSIONAL_NOT_FOUND ou SERVICE_NOT_OFFERED
   */
  private async specific(
    professionalId: string,
    offering: ProfessionalRecord[],
  ): Promise<ProfessionalRecord[]> {
    const professional = await this.schedule.findActiveProfessional(professionalId);
    if (!professional) throw new DomainError('PROFESSIONAL_NOT_FOUND');
    if (!offering.some((candidate) => candidate.id === professional.id))
      throw new DomainError('SERVICE_NOT_OFFERED');
    return [professional];
  }
}
