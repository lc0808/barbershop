import type { AdminBookingView } from '@barbershop/contracts';
import { localDateOf } from '@barbershop/core';
import { formatTime } from '../../lib/time';
import { shortDay } from '../../lib/timeOff';

/** Agendamentos afetados por uma mudança de agenda: dia, horário, cliente e (para o admin) o profissional. */
export function ConflictList({
  conflicts,
  timeZone,
  professionalName,
}: {
  conflicts: AdminBookingView[];
  timeZone: string;
  professionalName?: ((id: string) => string) | undefined;
}) {
  return (
    <ul className="m-0 grid list-none gap-2 p-0">
      {conflicts.map((item) => (
        <li key={item.id} className="rounded-[10px] border border-line px-4 py-3 text-[15px]">
          {shortDay(localDateOf(Date.parse(item.startsAt), timeZone))} · {formatTime(item.startsAt, timeZone)}
          –{formatTime(item.endsAt, timeZone)} · {item.customer.name}
          {professionalName && ` · ${professionalName(item.professionalId)}`}
        </li>
      ))}
    </ul>
  );
}
