import { ANY_PROFESSIONAL } from '@barbershop/contracts';
import { UI_MESSAGES } from '../../app/messages';
import type { SummaryData } from '../../components/layout/StepShell';
import type { FlowState } from '../../lib/flow';
import { useBusiness, useProfessionals, useServices } from '../../lib/queries';
import { formatTime, longDateOf } from '../../lib/time';

const MINUTE_MS = 60_000;

/** Monta o resumo do fluxo a partir da URL e do catálogo: serviços, profissional, data e intervalo de horário. */
export function useFlowSummary(
  state: FlowState,
): Omit<SummaryData, 'action'> & { timeZone: string | undefined; businessName: string | undefined } {
  const business = useBusiness();
  const services = useServices();
  const professionals = useProfessionals();
  const timeZone = business.data?.timeZone;
  const chosen = services.data?.services.filter((service) => state.serviceIds.includes(service.id)) ?? [];
  const minutes = chosen.reduce((sum, service) => sum + service.durationMin, 0);
  const professional =
    state.professionalId === ANY_PROFESSIONAL
      ? UI_MESSAGES.FLOW.ANY_TITLE
      : professionals.data?.professionals.find((item) => item.id === state.professionalId)?.name;
  const startsAt = state.startsAt && timeZone ? state.startsAt : undefined;
  return {
    services: chosen,
    professional,
    when: startsAt && timeZone ? longDateOf(startsAt, timeZone) : undefined,
    time:
      startsAt && timeZone
        ? `${formatTime(startsAt, timeZone)}–${formatTime(Date.parse(startsAt) + minutes * MINUTE_MS, timeZone)}`
        : undefined,
    timeZone,
    businessName: business.data?.name,
  };
}
