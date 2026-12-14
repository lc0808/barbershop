import type {
  FaqResponse,
  GalleryResponse,
  BusinessResponse,
  CreateBookingResponse,
  ListSlotsResponse,
  ManageBookingResponse,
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
  images: { hero: null, services: null, place: null },
  location: { reference: null, parking: null, latitude: null, longitude: null },
  paymentMethods: [],
  amenities: [],
  reviews: { rating: null, count: null, url: null },
  openingHours: [
    { weekday: 2, open: '09:00', close: '19:00' },
    { weekday: 6, open: '09:00', close: '14:00' },
  ],
  booking: {
    slotStepMin: 15,
    leadTimeMin: 60,
    horizonDays: 30,
    changeCutoffMin: 120,
    lateToleranceMin: null,
  },
};

export const services: ServicesResponse = {
  services: [
    {
      id: CUT,
      name: 'Corte',
      description: 'Tesoura e máquina',
      durationMin: 40,
      priceCents: 4500,
      category: 'Cabelo',
      includes: ['Lavagem', 'Finalização'],
      popular: true,
      comboOf: [],
      professionalIds: [RAFAEL, DIEGO],
    },
    {
      id: BEARD,
      name: 'Barba',
      description: null,
      durationMin: 30,
      priceCents: 3500,
      category: 'Barba',
      includes: [],
      popular: false,
      comboOf: [],
      professionalIds: [RAFAEL],
    },
  ],
};

export const COMBO = 'c0000000-0000-4000-8000-000000000009';

export const COMBO_SERVICE = {
  id: COMBO,
  name: 'Corte + barba',
  description: null,
  durationMin: 65,
  priceCents: 7000,
  category: 'Combos',
  includes: [],
  popular: false,
  comboOf: [CUT, BEARD],
  professionalIds: [RAFAEL],
};

export const professionals: ProfessionalsResponse = {
  professionals: [
    {
      id: RAFAEL,
      name: 'Rafael',
      photoUrl: null,
      specialty: 'Degradê e navalhado',
      careerStartYear: 2014,
      instagram: 'rafael.barber',
      serviceIds: [CUT, BEARD],
    },
    {
      id: DIEGO,
      name: 'Diego',
      photoUrl: null,
      specialty: null,
      careerStartYear: null,
      instagram: null,
      serviceIds: [CUT],
    },
  ],
};

export const gallery: GalleryResponse = {
  photos: [
    { id: 'g1', imageUrl: '/g/1.jpg', alt: 'Degradê alto', style: 'Degradê', professionalId: RAFAEL },
    { id: 'g2', imageUrl: '/g/2.jpg', alt: 'Barba alinhada', style: 'Barba', professionalId: DIEGO },
    { id: 'g3', imageUrl: '/g/3.jpg', alt: 'Degradê baixo', style: 'Degradê', professionalId: RAFAEL },
    { id: 'g4', imageUrl: '/g/4.jpg', alt: 'Corte social', style: 'Social', professionalId: null },
  ],
};

export const faq: FaqResponse = {
  items: [
    { id: 'f1', question: 'Preciso chegar antes?', answer: 'Cinco minutos antes.' },
    { id: 'f2', question: 'Atende criança?', answer: 'Sim, a partir de 4 anos.' },
  ],
};

export const TOKEN = 'tok_secret-123';

export const bookingView = {
  id: '5bb7da50-de9d-43db-8b59-65999739cf6c',
  startsAt: '2026-12-15T16:15:00.000Z',
  endsAt: '2026-12-15T17:25:00.000Z',
  professional: { id: RAFAEL, name: 'Rafael' },
  services: [
    { id: CUT, name: 'Corte', durationMin: 40, priceCents: 4500 },
    { id: BEARD, name: 'Barba', durationMin: 30, priceCents: 3500 },
  ],
  totalPriceCents: 8000,
};

export const created: CreateBookingResponse = {
  booking: bookingView,
  manageToken: TOKEN,
  icsUrl: `/public/bookings/${TOKEN}/ics`,
};

export const managed: ManageBookingResponse = {
  booking: {
    ...bookingView,
    status: 'confirmed',
    customer: { name: 'Ana Souza', phoneMasked: '(11) 9 ****-4321' },
    notes: null,
  },
  canChange: true,
  changeDeadline: '2026-12-15T14:15:00.000Z',
  business: { name: 'Barbearia Teste', timeZone: 'America/Sao_Paulo' },
};

export const slotsByDate = new Map<string, ListSlotsResponse>();

export const handlers = [
  http.get(`${API_URL}/public/business`, () => HttpResponse.json(business)),
  http.get(`${API_URL}/public/services`, () => HttpResponse.json(services)),
  http.get(`${API_URL}/public/professionals`, () => HttpResponse.json(professionals)),
  http.get(`${API_URL}/public/gallery`, () => HttpResponse.json(gallery)),
  http.get(`${API_URL}/public/faq`, () => HttpResponse.json(faq)),
  http.get(`${API_URL}/public/slots`, ({ request }) => {
    const date = new URL(request.url).searchParams.get('date') ?? '';
    return HttpResponse.json(slotsByDate.get(date) ?? { slots: [] });
  }),
  http.post(`${API_URL}/public/bookings`, () => HttpResponse.json(created, { status: 201 })),
  http.get(`${API_URL}/public/bookings/:token`, () => HttpResponse.json(managed)),
];

export const server = setupServer(...handlers);
