import type { AdminDayResponse, StaffUserView } from '@barbershop/contracts';
import { DIEGO, RAFAEL } from './server';

export const ADMIN: StaffUserView = {
  id: 'u1',
  email: 'dono@barbearia.com',
  role: 'admin',
  professionalId: null,
  name: 'Dono',
};
export const RAFAEL_USER: StaffUserView = {
  id: 'u2',
  email: 'r@b.co',
  role: 'professional',
  professionalId: RAFAEL,
  name: 'Rafael',
};

/** Agendamento de teste com os campos obrigatórios. */
export function booking(
  id: string,
  professionalId: string,
  start: string,
  end: string,
  extra: Partial<AdminDayResponse['bookings'][number]> = {},
) {
  return {
    id,
    professionalId,
    startsAt: start,
    endsAt: end,
    status: 'confirmed' as const,
    source: 'public' as const,
    services: [{ id: 's1', name: 'Corte' }],
    priceCents: 4500,
    customer: { name: 'Carlos Lima', phone: '+5511987654321' },
    notes: null,
    cancelledBy: null,
    ...extra,
  };
}

/** Dia de teste: Rafael e Diego 09–12, um bloqueio do Diego, dois agendamentos ativos e um cancelado. */
export function day(date: string): AdminDayResponse {
  return {
    date,
    timeZone: 'America/Sao_Paulo',
    professionals: [
      { id: RAFAEL, name: 'Rafael', photoUrl: null, shifts: [{ start: '09:00', end: '12:00' }], timeOff: [] },
      {
        id: DIEGO,
        name: 'Diego',
        photoUrl: null,
        shifts: [{ start: '09:00', end: '12:00' }],
        timeOff: [
          {
            id: 't-almoco',
            professionalId: DIEGO,
            startsAt: `${date}T14:00:00.000Z`,
            endsAt: `${date}T15:00:00.000Z`,
            reason: 'Almoço',
          },
        ],
      },
    ],
    bookings: [
      booking('b1', RAFAEL, `${date}T12:30:00.000Z`, `${date}T13:10:00.000Z`),
      booking('b2', DIEGO, `${date}T13:00:00.000Z`, `${date}T13:30:00.000Z`, {
        customer: { name: 'Bruno Alves', phone: '+5511912345678' },
        services: [{ id: 's2', name: 'Barba' }],
      }),
      booking('b3', RAFAEL, `${date}T12:00:00.000Z`, `${date}T12:30:00.000Z`, {
        status: 'cancelled',
        cancelledBy: 'customer',
        customer: { name: 'Pedro Cancelado', phone: '+5511900000000' },
      }),
    ],
  };
}
