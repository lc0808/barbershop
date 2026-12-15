import type { AdminBookingView } from '@barbershop/contracts';
import type { AgendaBooking } from '../application/ports.js';

/** Converte Instant em ISO 8601 UTC para a resposta. */
export function iso(instant: number): string {
  return new Date(instant).toISOString();
}

/** Formato do contrato para um agendamento no painel: serviços sem preço unitário e valor total. */
export function toBookingView(booking: AgendaBooking): AdminBookingView {
  return {
    ...booking,
    startsAt: iso(booking.startsAt),
    endsAt: iso(booking.endsAt),
    services: booking.services.map(({ id, name }) => ({ id, name })),
    priceCents: booking.services.reduce((total, service) => total + service.priceCents, 0),
  };
}
