import type { AdminBookingView, AdminDayResponse, AdminTimeOffView } from '@barbershop/contracts';
import { UI_MESSAGES } from '../../app/messages';
import { Avatar } from '../../components/ui/Avatar';
import {
  gridRange,
  minutesOf,
  minutesWithinDay,
  placeBlock,
  timeRange,
  type GridRange,
} from '../../lib/agenda';
import { BookingBlock } from './BookingBlock';

const PX_PER_MIN = 1.8;
const FULL_CARD_MIN = 40;
const HOUR = 60;
/** Respiro acima da primeira e abaixo da última hora, para os rótulos não encostarem na borda. */
const EDGE_PX = 16;

/** Converte minutos da grade em pixels. */
function px(minutes: number): string {
  return `${minutes * PX_PER_MIN}px`;
}

/** Posição vertical na grade: minutos desde o início mais o respiro do topo. */
function at(minutes: number): string {
  return `${minutes * PX_PER_MIN + EDGE_PX}px`;
}

/** Minutos do dia de um "HH:mm". */
function clock(time: string): number {
  const [hours, minutes] = time.split(':');
  return Number(hours) * HOUR + Number(minutes);
}

/** Desktop: uma coluna por profissional sobre a grade de horas, com expediente, bloqueios e agendamentos. */
export function DayColumns({
  day,
  bookings,
  onSelect,
  onSelectTimeOff,
}: {
  day: AdminDayResponse;
  bookings: AdminBookingView[];
  onSelect: (id: string) => void;
  onSelectTimeOff: (block: AdminTimeOffView, professionalName: string) => void;
}) {
  const range = gridRange(
    day.professionals.map((professional) => professional.shifts),
    bookings,
    day.timeZone,
  );
  const hours = Array.from(
    { length: (range.endMin - range.startMin) / HOUR + 1 },
    (_, index) => range.startMin + index * HOUR,
  );
  const height = `${(range.endMin - range.startMin) * PX_PER_MIN + EDGE_PX * 2}px`;
  return (
    <section
      aria-label={UI_MESSAGES.ADMIN.COLUMNS_LABEL}
      className="hidden rounded-2xl border border-line bg-paper lg:block"
    >
      <div
        className="grid"
        style={{
          gridTemplateColumns: `64px repeat(${Math.max(day.professionals.length, 1)}, minmax(180px, 1fr))`,
        }}
      >
        <div className="sticky top-0 z-10 border-b border-line bg-paper" />
        {day.professionals.map((professional) => (
          <div
            key={professional.id}
            className="sticky top-0 z-10 flex items-center gap-2 border-b border-l border-line bg-paper px-3 py-3"
          >
            <Avatar name={professional.name} photoUrl={professional.photoUrl} size={28} />
            <span className="truncate text-[15px] font-semibold">{professional.name}</span>
          </div>
        ))}
        <div className="relative" style={{ height }} aria-hidden="true">
          {hours.map((minute) => (
            <span
              key={minute}
              className="absolute right-2 -translate-y-1/2 text-[12px] leading-none text-muted tabular-nums"
              style={{ top: at(minute - range.startMin) }}
            >
              {`${String(minute / HOUR).padStart(2, '0')}:00`}
            </span>
          ))}
        </div>
        {day.professionals.map((professional) => (
          <div
            key={professional.id}
            role="group"
            aria-label={professional.name}
            className="relative border-l border-line bg-mist/60"
            style={{ height }}
          >
            {professional.shifts.map((shift) => (
              <Band
                key={shift.start}
                range={range}
                start={clock(shift.start)}
                end={clock(shift.end)}
                className="bg-paper"
              />
            ))}
            {hours.map((minute) => (
              <span
                key={minute}
                aria-hidden="true"
                className="absolute inset-x-0 border-t border-line/70"
                style={{ top: at(minute - range.startMin) }}
              />
            ))}
            {professional.timeOff.map((block) => (
              <Band
                key={block.startsAt}
                range={range}
                start={minutesWithinDay(block.startsAt, day.date, day.timeZone)}
                end={minutesWithinDay(block.endsAt, day.date, day.timeZone)}
                className="time-off"
              >
                <button
                  type="button"
                  onClick={() => onSelectTimeOff(block, professional.name)}
                  aria-label={UI_MESSAGES.ADMIN.TIME_OFF_PAGE.BLOCK_LABEL(
                    block.reason ?? UI_MESSAGES.ADMIN.TIME_OFF,
                    timeRange(block.startsAt, block.endsAt, day.timeZone),
                  )}
                  className="flex size-full cursor-pointer items-start px-3 py-2 text-left text-[13px] font-semibold text-muted hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
                >
                  {block.reason ?? UI_MESSAGES.ADMIN.TIME_OFF}
                </button>
              </Band>
            ))}
            {bookings
              .filter((booking) => booking.professionalId === professional.id)
              .map((booking) => {
                const place = placeBlock(
                  minutesOf(booking.startsAt, day.timeZone),
                  minutesOf(booking.endsAt, day.timeZone),
                  range,
                );
                return (
                  <div
                    key={booking.id}
                    className="absolute inset-x-1.5 z-[1]"
                    style={{ top: at(place.top), height: px(place.height) }}
                  >
                    <BookingBlock
                      booking={booking}
                      onSelect={() => onSelect(booking.id)}
                      timeZone={day.timeZone}
                      compact={place.height < FULL_CARD_MIN}
                      className="h-full"
                    />
                  </div>
                );
              })}
          </div>
        ))}
      </div>
    </section>
  );
}

/** Faixa horizontal posicionada na grade (expediente ou bloqueio). */
function Band({
  range,
  start,
  end,
  className,
  children,
}: {
  range: GridRange;
  start: number;
  end: number;
  className: string;
  children?: React.ReactNode;
}) {
  const place = placeBlock(start, end, range);
  if (place.height === 0) return null;
  return (
    <div
      className={`absolute inset-x-0 ${className}`}
      style={{ top: at(place.top), height: px(place.height) }}
    >
      {children}
    </div>
  );
}
