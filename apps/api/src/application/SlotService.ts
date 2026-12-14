import { ANY_PROFESSIONAL } from '@barbershop/contracts';
import { computeAvailableSlots, localDayBounds, weekdayOf, type Instant } from '@barbershop/core';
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
   *
   * @throws DomainError com SERVICE_NOT_FOUND, PROFESSIONAL_NOT_FOUND ou SERVICE_NOT_OFFERED
   */
  async list(request: SlotRequest): Promise<AvailableSlot[]> {
    const context = await this.resolveContext(request.serviceIds, request.professionalId);
    const byStart = new Map<Instant, string[]>();
    for (const professional of context.candidates) {
      const starts = await this.slotsFor(
        professional.id,
        request.date,
        context,
        context.settings.leadTimeMin,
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
    const offering = await this.schedule.listProfessionalsOffering(serviceIds);
    const candidates =
      professionalId === ANY_PROFESSIONAL ? offering : await this.specific(professionalId, offering);
    const durationMin = services.reduce((total, service) => total + service.durationMin, 0);
    return { settings, services, candidates, durationMin };
  }

  /** Inícios livres de um profissional no dia local, com a antecedência informada. */
  async slotsFor(
    professionalId: string,
    date: string,
    context: BookingContext,
    leadTimeMin: number,
  ): Promise<Instant[]> {
    const { settings } = context;
    const bounds = localDayBounds(date, settings.timeZone);
    const [workingIntervals, busy] = await Promise.all([
      this.schedule.getWorkingIntervals(professionalId, weekdayOf(date)),
      this.schedule.getBusy(professionalId, bounds.start - DAY_MS, bounds.end + DAY_MS),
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
