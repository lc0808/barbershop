import type {
  BusinessResponse,
  ListSlotsResponse,
  ProfessionalsResponse,
  ServicesResponse,
} from '@barbershop/contracts';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { API_URL } from '../lib/api';

export const CUT = 'c0000000-0000-4000-8000-000000000001';
export const BEARD = 'c0000000-0000-4000-8000-000000000002';
export const RAFAEL = 'a0000000-0000-4000-8000-000000000001';
export const DIEGO = 'a0000000-0000-4000-8000-000000000002';

export const business: BusinessResponse = {
  name: 'Barbearia Teste',
  timeZone: 'America/Sao_Paulo',
  address: { line: 'Rua A, 10', city: 'São Paulo' },
  contacts: { whatsapp: '+5511987654321', instagram: 'barbeariateste' },
  openingHours: [
    { weekday: 2, open: '09:00', close: '19:00' },
    { weekday: 6, open: '09:00', close: '14:00' },
  ],
  booking: { slotStepMin: 15, leadTimeMin: 60, horizonDays: 30, changeCutoffMin: 120 },
};

export const services: ServicesResponse = {
  services: [
    {
      id: CUT,
      name: 'Corte',
      description: 'Tesoura e máquina',
      durationMin: 40,
      priceCents: 4500,
      professionalIds: [RAFAEL, DIEGO],
    },
    {
      id: BEARD,
      name: 'Barba',
      description: null,
      durationMin: 30,
      priceCents: 3500,
      professionalIds: [RAFAEL],
    },
  ],
};

export const professionals: ProfessionalsResponse = {
  professionals: [
    { id: RAFAEL, name: 'Rafael', serviceIds: [CUT, BEARD] },
    { id: DIEGO, name: 'Diego', serviceIds: [CUT] },
  ],
};

export const slotsByDate = new Map<string, ListSlotsResponse>();

export const handlers = [
  http.get(`${API_URL}/public/business`, () => HttpResponse.json(business)),
  http.get(`${API_URL}/public/services`, () => HttpResponse.json(services)),
  http.get(`${API_URL}/public/professionals`, () => HttpResponse.json(professionals)),
  http.get(`${API_URL}/public/slots`, ({ request }) => {
    const date = new URL(request.url).searchParams.get('date') ?? '';
    return HttpResponse.json(slotsByDate.get(date) ?? { slots: [] });
  }),
];

export const server = setupServer(...handlers);
