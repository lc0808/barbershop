import { describe, expect, it } from 'vitest';
import { buildBookingIcs } from '../../../src/infra/ics.js';

describe('buildBookingIcs', () => {
  it('escapa os caracteres especiais do iCalendar nos textos', () => {
    // Arrange
    const booking = {
      id: 'b1',
      startsAt: Date.parse('2026-12-15T12:00Z'),
      endsAt: Date.parse('2026-12-15T12:30Z'),
      professionalName: 'Ana; Bia',
      serviceNames: ['Corte, curto', 'Barba\\navalha'],
    };

    // Act
    const ics = buildBookingIcs(booking, 'Loja', Date.parse('2026-12-14T12:00Z'));

    // Assert
    expect(ics).toContain('SUMMARY:Corte\\, curto + Barba\\\\navalha — Loja');
    expect(ics).toContain('DESCRIPTION:Profissional: Ana\\; Bia');
    expect(ics).toContain('DTSTAMP:20261214T120000Z');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
});
