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

/** Perguntas frequentes do estabelecimento. */
export function useFaq() {
  return useQuery({ queryKey: ['faq'], queryFn: api.faq, staleTime: CATALOG_STALE_MS });
}

/** Fotos da galeria de trabalhos. */
export function useGallery() {
  return useQuery({ queryKey: ['gallery'], queryFn: api.gallery, staleTime: CATALOG_STALE_MS });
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

/** Horários livres de um dia; sempre revalidados ao abrir a tela (a agenda muda o tempo todo). */
export function useSlots(
  date: string | undefined,
  serviceIds: readonly string[],
  professionalId: string | undefined,
) {
  return useQuery({
    queryKey: ['slots', date, serviceIds.join(','), professionalId],
    enabled: Boolean(date && professionalId && serviceIds.length > 0),
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: () => api.slots({ date: date as string, serviceIds, professionalId: professionalId as string }),
  });
}

/** Primeiro dia com horário livre depois de `after`, procurando até 7 dias à frente sem passar de `lastDate`. */
export function useNextDayWithSlots(
  after: string | undefined,
  lastDate: string | undefined,
  serviceIds: readonly string[],
  professionalId: string | undefined,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ['next-day', after, lastDate, serviceIds.join(','), professionalId],
    enabled: enabled && Boolean(after && lastDate && professionalId),
    queryFn: async () => {
      for (let offset = 1; offset <= SEARCH_DAYS; offset += 1) {
        const date = addDays(after as string, offset);
        if (date > (lastDate as string)) return null;
        const { slots } = await api.slots({ date, serviceIds, professionalId: professionalId as string });
        if (slots.length > 0) return date;
      }
      return null;
    },
  });
}

/** Agendamento pelo token do link de gerenciamento (nunca guardado fora da URL). */
export function useManagedBooking(token: string) {
  return useQuery({ queryKey: ['booking', token], queryFn: () => api.booking(token), retry: false });
}
