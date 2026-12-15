import type {
  AdminBookingView,
  AdminDayResponse,
  AdminTimeOffView,
  StaffUserView,
} from '@barbershop/contracts';
import { useState } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { ChipScroller } from '../../components/ui/ChipScroller';
import { timeRange } from '../../lib/agenda';
import { BookingBlock } from './BookingBlock';

const CHIP =
  'press inline-flex min-h-10 shrink-0 snap-start items-center rounded-full border border-line bg-paper px-4 text-[14px] font-semibold text-ink aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-white';

type Entry =
  | { kind: 'booking'; key: string; startsAt: string; booking: AdminBookingView }
  | {
      kind: 'timeOff';
      key: string;
      startsAt: string;
      endsAt: string;
      label: string;
      block: AdminTimeOffView;
      professionalName: string;
    };

/** Celular: lista do dia por horário, com filtro de profissional para o admin. */
export function DayList({
  day,
  bookings,
  user,
  onSelect,
  onSelectTimeOff,
}: {
  day: AdminDayResponse;
  bookings: AdminBookingView[];
  user: StaffUserView;
  onSelect: (id: string) => void;
  onSelectTimeOff: (block: AdminTimeOffView, professionalName: string) => void;
}) {
  const [professionalId, setProfessionalId] = useState<string | null>(null);
  const names = new Map(day.professionals.map((professional) => [professional.id, professional.name]));
  const showFilter = user.role === 'admin' && day.professionals.length > 1;
  const entries: Entry[] = [
    ...bookings
      .filter((booking) => !professionalId || booking.professionalId === professionalId)
      .map((booking) => ({ kind: 'booking' as const, key: booking.id, startsAt: booking.startsAt, booking })),
    ...day.professionals
      .filter((professional) => !professionalId || professional.id === professionalId)
      .flatMap((professional) =>
        professional.timeOff.map((block) => ({
          kind: 'timeOff' as const,
          key: `${professional.id}-${block.startsAt}`,
          startsAt: block.startsAt,
          endsAt: block.endsAt,
          label: block.reason ?? UI_MESSAGES.ADMIN.TIME_OFF,
          block,
          professionalName: professional.name,
        })),
      ),
  ].sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  return (
    <section aria-label={UI_MESSAGES.ADMIN.LIST_LABEL} className="grid gap-4 lg:hidden">
      {showFilter && (
        <ChipScroller
          role="group"
          aria-label={UI_MESSAGES.ADMIN.PROFESSIONAL_FILTER}
          activeKey={professionalId ?? 'all'}
        >
          <button
            type="button"
            aria-pressed={professionalId === null}
            onClick={() => setProfessionalId(null)}
            className={CHIP}
          >
            {UI_MESSAGES.ADMIN.ALL_PROFESSIONALS}
          </button>
          {day.professionals.map((professional) => (
            <button
              key={professional.id}
              type="button"
              aria-pressed={professionalId === professional.id}
              onClick={() => setProfessionalId(professional.id)}
              className={CHIP}
            >
              {professional.name}
            </button>
          ))}
        </ChipScroller>
      )}
      <ul className="m-0 grid list-none gap-2 p-0">
        {entries.map((entry) => (
          <li key={entry.key}>
            {entry.kind === 'booking' ? (
              <BookingBlock
                booking={entry.booking}
                onSelect={() => onSelect(entry.booking.id)}
                timeZone={day.timeZone}
                professionalName={showFilter ? names.get(entry.booking.professionalId) : undefined}
              />
            ) : (
              <button
                type="button"
                onClick={() => onSelectTimeOff(entry.block, entry.professionalName)}
                aria-label={UI_MESSAGES.ADMIN.TIME_OFF_PAGE.BLOCK_LABEL(
                  entry.label,
                  timeRange(entry.startsAt, entry.endsAt, day.timeZone),
                )}
                className="press time-off block w-full cursor-pointer rounded-lg border border-line px-3 py-2 text-left text-[13px] text-muted"
              >
                <p className="m-0 font-semibold tabular-nums">
                  {timeRange(entry.startsAt, entry.endsAt, day.timeZone)}
                </p>
                <p className="m-0 text-[15px] font-semibold text-ink">{entry.label}</p>
                {showFilter && <p className="m-0">{entry.professionalName}</p>}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
