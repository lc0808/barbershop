import { describe, expect, it } from 'vitest';
import {
  bookingsInsideTimeOff,
  bookingsOutsideHours,
  timeOffBounds,
  weeklyHoursIssue,
  type WeeklyDay,
} from '../../src/staffSchedule.js';

const SP = 'America/Sao_Paulo';
const iso = (value: string) => Date.parse(value);

/** Semana com o mesmo turno de segunda a sábado e domingo de folga. */
function week(shifts: WeeklyDay['shifts'] = [{ start: '09:00', end: '18:00' }]): WeeklyDay[] {
  return [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, shifts: weekday === 0 ? [] : shifts }));
}

describe('timeOffBounds', () => {
  it('dias inteiros vão da meia-noite local do primeiro dia à meia-noite seguinte ao último', () => {
    // Act
    const bounds = timeOffBounds({ kind: 'days', from: '2026-12-24', to: '2026-12-25' }, SP);

    // Assert
    expect(bounds).toEqual({ startsAt: iso('2026-12-24T03:00Z'), endsAt: iso('2026-12-26T03:00Z') });
  });

  it('trecho de horas converte o horário local do dia', () => {
    // Act
    const bounds = timeOffBounds({ kind: 'hours', date: '2026-12-15', start: '14:00', end: '16:30' }, SP);

    // Assert
    expect(bounds).toEqual({ startsAt: iso('2026-12-15T17:00Z'), endsAt: iso('2026-12-15T19:30Z') });
  });

  it('respeita o horário de verão do fuso (Nova York muda em março)', () => {
    // Act
    const bounds = timeOffBounds({ kind: 'days', from: '2026-03-08', to: '2026-03-08' }, 'America/New_York');

    // Assert
    expect(bounds.endsAt - bounds.startsAt).toBe(23 * 60 * 60_000);
  });

  it('horário que não existe no salto do relógio avança para o primeiro que existe', () => {
    // Act
    const bounds = timeOffBounds(
      { kind: 'hours', date: '2026-03-08', start: '02:30', end: '04:00' },
      'America/New_York',
    );

    // Assert
    expect(bounds.startsAt).toBe(iso('2026-03-08T07:00Z'));
  });
});

describe('weeklyHoursIssue', () => {
  it('aceita a semana com almoço e domingo de folga', () => {
    // Act / Assert
    expect(
      weeklyHoursIssue(
        week([
          { start: '09:00', end: '12:00' },
          { start: '13:00', end: '18:00' },
        ]),
      ),
    ).toBeNull();
  });

  it.each([
    ['faltar um dia', week().slice(1), 'DAYS'],
    ['repetir um dia', [...week().slice(1), { weekday: 1, shifts: [] }], 'DAYS'],
    [
      'ter 4 turnos',
      week([
        { start: '08:00', end: '09:00' },
        { start: '10:00', end: '11:00' },
        { start: '12:00', end: '13:00' },
        { start: '14:00', end: '15:00' },
      ]),
      'TOO_MANY_SHIFTS',
    ],
    ['terminar antes de começar', week([{ start: '18:00', end: '09:00' }]), 'SHIFT_ORDER'],
    ['sair da grade de 5 minutos', week([{ start: '09:03', end: '12:00' }]), 'STEP'],
    [
      'ter turnos sobrepostos',
      week([
        { start: '09:00', end: '13:00' },
        { start: '12:00', end: '18:00' },
      ]),
      'OVERLAP',
    ],
  ])('recusa %s', (_label, days, issue) => {
    // Act / Assert
    expect(weeklyHoursIssue(days)).toBe(issue);
  });

  it('turnos fora de ordem na lista, mas sem sobreposição, são aceitos', () => {
    // Act / Assert
    expect(
      weeklyHoursIssue(
        week([
          { start: '13:00', end: '18:00' },
          { start: '09:00', end: '12:00' },
        ]),
      ),
    ).toBeNull();
  });
});

describe('bookingsInsideTimeOff', () => {
  it('lista os agendamentos que encostam no bloqueio, sem contar os que só tocam a borda', () => {
    // Arrange
    const bookings = [
      { id: 'antes', startsAt: iso('2026-12-15T16:20Z'), endsAt: iso('2026-12-15T17:00Z') },
      { id: 'dentro', startsAt: iso('2026-12-15T17:30Z'), endsAt: iso('2026-12-15T18:10Z') },
      { id: 'cruza', startsAt: iso('2026-12-15T19:00Z'), endsAt: iso('2026-12-15T19:40Z') },
    ];

    // Act
    const inside = bookingsInsideTimeOff(bookings, {
      startsAt: iso('2026-12-15T17:00Z'),
      endsAt: iso('2026-12-15T19:30Z'),
    });

    // Assert
    expect(inside.map((booking) => booking.id)).toEqual(['dentro', 'cruza']);
  });
});

describe('bookingsOutsideHours', () => {
  it('lista os que não cabem inteiros num turno do dia local', () => {
    // Arrange
    const days = week([
      { start: '09:00', end: '12:00' },
      { start: '13:00', end: '18:00' },
    ]);
    const bookings = [
      { id: 'cabe', startsAt: iso('2026-12-15T12:00Z'), endsAt: iso('2026-12-15T12:40Z') },
      { id: 'almoco', startsAt: iso('2026-12-15T14:40Z'), endsAt: iso('2026-12-15T15:20Z') },
      { id: 'domingo', startsAt: iso('2026-12-13T13:00Z'), endsAt: iso('2026-12-13T13:40Z') },
      { id: 'fim', startsAt: iso('2026-12-15T20:20Z'), endsAt: iso('2026-12-15T21:00Z') },
    ];

    // Act
    const outside = bookingsOutsideHours(bookings, days, SP);

    // Assert
    expect(outside.map((booking) => booking.id)).toEqual(['almoco', 'domingo']);
  });
});
