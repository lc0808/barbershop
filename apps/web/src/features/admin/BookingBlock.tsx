import type { AdminBookingView } from '@barbershop/contracts';
import { UI_MESSAGES } from '../../app/messages';
import { timeRange } from '../../lib/agenda';

const TONE: Record<AdminBookingView['status'], string> = {
  confirmed: 'border-l-action bg-paper',
  completed: 'border-l-open bg-mist',
  no_show: 'border-l-muted bg-mist',
  cancelled: 'border-l-line bg-mist text-muted line-through',
};

/** Cartão de um agendamento na agenda (horário, cliente, serviços e status); abre os detalhes ao tocar. */
export function BookingBlock({
  booking,
  timeZone,
  professionalName,
  compact = false,
  className = '',
  onSelect,
}: {
  booking: AdminBookingView;
  timeZone: string;
  professionalName?: string | undefined;
  compact?: boolean;
  className?: string;
  onSelect: () => void;
}) {
  const details = [booking.services.map((service) => service.name).join(' + '), professionalName]
    .filter(Boolean)
    .join(' · ');
  if (compact)
    return (
      <button
        type="button"
        onClick={onSelect}
        className={`press flex w-full cursor-pointer items-center text-left text-ink gap-2 overflow-hidden rounded-lg border border-line border-l-4 px-2.5 text-[13px] ${TONE[booking.status]} ${className}`}
      >
        <span className="shrink-0 font-semibold tabular-nums">
          {timeRange(booking.startsAt, booking.endsAt, timeZone)}
        </span>
        <span className="truncate font-semibold">{booking.customer.name}</span>
        <span className="truncate text-muted">{details}</span>
        {booking.status !== 'confirmed' && (
          <span className="sr-only">{UI_MESSAGES.ADMIN.STATUS[booking.status]}</span>
        )}
      </button>
    );
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`press block w-full cursor-pointer overflow-hidden rounded-lg text-left text-ink border border-line border-l-4 px-3 py-2 ${TONE[booking.status]} ${className}`}
    >
      <p className="m-0 flex items-baseline justify-between gap-2 text-[13px] font-semibold tabular-nums">
        <span>{timeRange(booking.startsAt, booking.endsAt, timeZone)}</span>
        {booking.status !== 'confirmed' && (
          <span className="text-[12px] font-medium text-muted no-underline">
            {UI_MESSAGES.ADMIN.STATUS[booking.status]}
          </span>
        )}
      </p>
      <p className="m-0 truncate text-[15px] font-semibold">{booking.customer.name}</p>
      <p className="m-0 truncate text-[13px] text-muted">{details}</p>
    </button>
  );
}
