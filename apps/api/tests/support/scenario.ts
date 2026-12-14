import { FakeClock, FakeSchedule, FakeTokens, MemoryLogger } from './fakes.js';

export const CUT = 'c0000000-0000-4000-8000-000000000001';
export const BEARD = 'c0000000-0000-4000-8000-000000000002';
export const ANA = 'a0000000-0000-4000-8000-000000000001';
export const BRUNO = 'a0000000-0000-4000-8000-000000000002';

/** Converte ISO UTC em Instant. */
export function at(iso: string): number {
  return Date.parse(iso);
}

/**
 * Cenário padrão: terça 15/12/2026, São Paulo; Ana faz corte (30 min) e barba (15 min),
 * Bruno só corte; os dois trabalham 09:00–10:00 às terças; "agora" é 14/12 09:00 local.
 */
export function scenario() {
  const schedule = new FakeSchedule();
  schedule.services = [
    { id: CUT, name: 'Corte', durationMin: 30, priceCents: 4000 },
    { id: BEARD, name: 'Barba', durationMin: 15, priceCents: 2500 },
  ];
  const tuesday = { 2: [{ start: '09:00', end: '10:00' }] };
  schedule.professionals = [
    { id: ANA, name: 'Ana', sortOrder: 1, serviceIds: [CUT, BEARD], hours: tuesday },
    { id: BRUNO, name: 'Bruno', sortOrder: 2, serviceIds: [CUT], hours: tuesday },
  ];
  return {
    schedule,
    clock: new FakeClock(at('2026-12-14T12:00Z')),
    tokens: new FakeTokens(),
    logger: new MemoryLogger(),
  };
}
