import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { addDays, todayIn } from './time';

const CATALOG_STALE_MS = 5 * 60_000;
const SEARCH_DAYS = 7;

/** Dados do estabelecimento (nome, fuso, horários, contatos). */
export function useBusiness() {
  return useQuery({ queryKey: ['business'], queryFn: api.business, staleTime: CATALOG_STALE_MS });
}

/** Serviços ativos com quem os faz. */
export function useServices() {
  return useQuery({ queryKey: ['services'], queryFn: api.services, staleTime: CATALOG_STALE_MS });
}

/** Profissionais ativos com o que fazem. */
export function useProfessionals() {
  return useQuery({ queryKey: ['professionals'], queryFn: api.professionals, staleTime: CATALOG_STALE_MS });
}

/**
 * Próximos horários livres de um serviço com qualquer profissional: hoje, ou o primeiro dia
 * com horário nos próximos 7, limitado a `limit` horários.
 */
export function useNextSlots(serviceId: string | undefined, timeZone: string | undefined, limit: number) {
  return useQuery({
    queryKey: ['next-slots', serviceId, timeZone, limit],
    enabled: Boolean(serviceId && timeZone),
    queryFn: async () => {
      const today = todayIn(timeZone as string, Date.now());
      for (let offset = 0; offset < SEARCH_DAYS; offset += 1) {
        const date = addDays(today, offset);
        const { slots } = await api.slots({ date, serviceIds: [serviceId as string], professionalId: 'any' });
        if (slots.length > 0) return { date, slots: slots.slice(0, limit) };
      }
      return null;
    },
  });
}
