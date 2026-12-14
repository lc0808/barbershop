import type { BookingDetails } from '../application/ports.js';

/** Formata um instante no padrão UTC do iCalendar (YYYYMMDDTHHMMSSZ). */
function icsInstant(instant: number): string {
  return new Date(instant)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

/** Escapa texto conforme o iCalendar (barra, ponto e vírgula, vírgula e quebra de linha). */
function icsText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

/** Monta o arquivo .ics de um agendamento, com horários em UTC para qualquer agenda converter ao fuso local. */
export function buildBookingIcs(booking: BookingDetails, businessName: string, now: number): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//barbershop//agendamento//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${booking.id}@barbershop`,
    `DTSTAMP:${icsInstant(now)}`,
    `DTSTART:${icsInstant(booking.startsAt)}`,
    `DTEND:${icsInstant(booking.endsAt)}`,
    `SUMMARY:${icsText(`${booking.serviceNames.join(' + ')} — ${businessName}`)}`,
    `DESCRIPTION:${icsText(`Profissional: ${booking.professionalName}`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.join('\r\n')}\r\n`;
}
